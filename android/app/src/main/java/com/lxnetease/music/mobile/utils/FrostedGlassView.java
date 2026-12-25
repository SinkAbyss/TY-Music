package com.lxnetease.music.mobile.utils;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RecordingCanvas;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.RenderEffect;
import android.graphics.RenderNode;
import android.graphics.Shader;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.DrawableWrapper;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.ViewTreeObserver;
import android.widget.ImageView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;

import com.facebook.react.uimanager.PointerEvents;
import com.facebook.react.views.view.ReactViewGroup;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.WeakHashMap;

/**
 * Android 12+ (API 31+) GPU 实时背景毛玻璃胶囊视图（窗口级共享双缓冲快照 + GPU RenderNode/RenderEffect）。
 *
 * 架构与安全保证：
 * 1. 继承 ReactViewGroup 完整保留 Yoga Flex 布局；绝不调用 ReactViewGroup.setBackground(Drawable)。
 * 2. 按 ViewTreeObserver 分桶管理 WindowBlurCoordinator，多 Window/Modal 互不干扰。
 * 3. 同窗口每帧最多仅执行 1 次共享降采样快照，按活跃胶囊联合包围盒剪枝，并采用双缓冲 ping-pong Bitmap[2]
 *    且绝不手动调用 Bitmap.recycle()，杜绝与 RenderThread 的竞态崩溃。
 * 4. 安全递归遍历（drawViewSafe）绕开 ReactViewGroup.dispatchDraw 的 NPE 捕获链路，并对 Glide/ImageView 的
 *    Hardware Bitmap 做零异常预检跳过；无论成功或失败均更新节流时间戳并带连续失败退避。
 */
public class FrostedGlassView extends ReactViewGroup {
  private static final float WINDOW_SNAPSHOT_SCALE = 0.35f;
  private static final int MAX_SNAPSHOT_DIM = 760;
  private static final long MIN_CAPTURE_INTERVAL_MS = 32L;
  private static final int MAX_TRAVERSE_DEPTH = 48;

  private static boolean sIsCapturingBackdrop = false;
  private static final WeakHashMap<ViewTreeObserver, WindowBlurCoordinator> sCoordinators =
    new WeakHashMap<>();
  private static final WeakHashMap<Bitmap, Bitmap> sHardwareThumbCache =
    new WeakHashMap<>();
  private static final Paint sHardwareThumbPaint = new Paint(Paint.FILTER_BITMAP_FLAG);
  private static final Rect sHardwareSrcRect = new Rect();
  private static final RectF sHardwareDstRect = new RectF();

  private static final class WindowBlurCoordinator implements ViewTreeObserver.OnPreDrawListener {
    private final WeakReference<ViewTreeObserver> vtoRef;
    private final Set<WeakReference<FrostedGlassView>> views = new LinkedHashSet<>();
    private final List<FrostedGlassView> activeBatch = new ArrayList<>();
    private final Bitmap[] buffers = new Bitmap[2];
    private final Canvas[] canvases = new Canvas[2];
    private int bufferW = 0;
    private int bufferH = 0;
    private int nextBufferIdx = 0;
    private boolean inRedrawPass = false;
    private long lastAttemptMs = 0L;
    private int consecutiveFailures = 0;

    private final RectF unionRect = new RectF();
    private final RectF clipRectScaled = new RectF();
    private final Rect srcRect = new Rect();
    private final RectF dstRect = new RectF();
    private final int[] rootLoc = new int[2];
    private final int[] viewLoc = new int[2];

    WindowBlurCoordinator(ViewTreeObserver vto) {
      this.vtoRef = new WeakReference<>(vto);
      vto.addOnPreDrawListener(this);
    }

    void addView(FrostedGlassView view) {
      if (view.coordinatorRef == null) {
        view.coordinatorRef = new WeakReference<>(view);
      }
      views.add(view.coordinatorRef);
    }

    void removeView(FrostedGlassView view) {
      if (view.coordinatorRef != null) {
        views.remove(view.coordinatorRef);
      }
      if (views.isEmpty()) {
        detach();
      }
    }

    void resetThrottle() {
      lastAttemptMs = 0L;
      inRedrawPass = false;
    }

    void detach() {
      ViewTreeObserver vto = vtoRef.get();
      if (vto != null && vto.isAlive()) {
        vto.removeOnPreDrawListener(this);
      }
      sCoordinators.remove(vto);
      // 不手动调用 Bitmap.recycle()，避免 RenderThread 异步读取竞态；仅置空交由 GC 安全回收。
      buffers[0] = null;
      buffers[1] = null;
      canvases[0] = null;
      canvases[1] = null;
      bufferW = 0;
      bufferH = 0;
      inRedrawPass = false;
    }

    private boolean ensureBuffers(int targetW, int targetH) {
      if (targetW <= 0 || targetH <= 0) return false;
      if (
        buffers[0] != null &&
        buffers[1] != null &&
        bufferW == targetW &&
        bufferH == targetH
      ) {
        return true;
      }
      try {
        Bitmap b0 = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888);
        Bitmap b1 = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888);
        buffers[0] = b0;
        buffers[1] = b1;
        canvases[0] = new Canvas(b0);
        canvases[1] = new Canvas(b1);
        bufferW = targetW;
        bufferH = targetH;
        nextBufferIdx = 0;
        return true;
      } catch (Throwable ignored) {
        buffers[0] = null;
        buffers[1] = null;
        canvases[0] = null;
        canvases[1] = null;
        bufferW = 0;
        bufferH = 0;
        return false;
      }
    }

    @Override
    public boolean onPreDraw() {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
      if (sIsCapturingBackdrop) return true;
      if (inRedrawPass) {
        inRedrawPass = false;
        return true;
      }

      activeBatch.clear();
      boolean anyNeedsInitial = false;
      Iterator<WeakReference<FrostedGlassView>> it = views.iterator();
      while (it.hasNext()) {
        FrostedGlassView v = it.next().get();
        if (v == null || !v.isAttachedToWindow()) {
          it.remove();
          continue;
        }
        if (!v.paused && v.isShown() && v.getWidth() > 0 && v.getHeight() > 0 && v.blurRadiusDp > 0.25f) {
          activeBatch.add(v);
          if (!v.hasSnapshot) anyNeedsInitial = true;
        }
      }

      if (views.isEmpty()) {
        detach();
        return true;
      }
      if (activeBatch.isEmpty()) {
        return true;
      }

      long now = SystemClock.uptimeMillis();
      long backoffMs = consecutiveFailures > 0
        ? Math.min(1000L, 120L * consecutiveFailures)
        : MIN_CAPTURE_INTERVAL_MS;
      if (!anyNeedsInitial && now - lastAttemptMs < backoffMs) {
        return true;
      }
      if (anyNeedsInitial && consecutiveFailures > 0 && now - lastAttemptMs < backoffMs) {
        return true;
      }

      // 无论本次捕获成功或失败，都先记录尝试时间，杜绝失败时绕过节流造成每帧异常风暴。
      lastAttemptMs = now;

      View rootView = activeBatch.get(0).getRootView();
      if (rootView == null || rootView.getWidth() <= 0 || rootView.getHeight() <= 0) {
        return true;
      }

      int rootW = rootView.getWidth();
      int rootH = rootView.getHeight();
      float scale = WINDOW_SNAPSHOT_SCALE;
      int targetW = Math.max(4, Math.round(rootW * scale));
      int targetH = Math.max(4, Math.round(rootH * scale));
      if (targetW > MAX_SNAPSHOT_DIM || targetH > MAX_SNAPSHOT_DIM) {
        float clampRatio = Math.min(MAX_SNAPSHOT_DIM / (float) targetW, MAX_SNAPSHOT_DIM / (float) targetH);
        targetW = Math.max(4, Math.round(targetW * clampRatio));
        targetH = Math.max(4, Math.round(targetH * clampRatio));
      }
      float scaleX = targetW / (float) rootW;
      float scaleY = targetH / (float) rootH;

      if (!ensureBuffers(targetW, targetH)) {
        consecutiveFailures++;
        return true;
      }

      rootView.getLocationInWindow(rootLoc);
      unionRect.set(Float.MAX_VALUE, Float.MAX_VALUE, -Float.MAX_VALUE, -Float.MAX_VALUE);
      for (int i = 0; i < activeBatch.size(); i++) {
        FrostedGlassView v = activeBatch.get(i);
        v.getLocationInWindow(viewLoc);
        float left = viewLoc[0] - rootLoc[0];
        float top = viewLoc[1] - rootLoc[1];
        float right = left + v.getWidth();
        float bottom = top + v.getHeight();
        v.cachedRelLeft = left;
        v.cachedRelTop = top;
        if (left < unionRect.left) unionRect.left = left;
        if (top < unionRect.top) unionRect.top = top;
        if (right > unionRect.right) unionRect.right = right;
        if (bottom > unionRect.bottom) unionRect.bottom = bottom;
      }

      // 外扩少量边距让边缘高斯核有连续颜色，避免边缘黑晕
      float pad = 28f;
      unionRect.left = Math.max(0f, unionRect.left - pad);
      unionRect.top = Math.max(0f, unionRect.top - pad);
      unionRect.right = Math.min((float) rootW, unionRect.right + pad);
      unionRect.bottom = Math.min((float) rootH, unionRect.bottom + pad);
      if (unionRect.isEmpty()) return true;

      int bufIdx = nextBufferIdx;
      nextBufferIdx = 1 - nextBufferIdx;
      Bitmap snapshot = buffers[bufIdx];
      Canvas canvas = canvases[bufIdx];
      if (snapshot == null || canvas == null) {
        consecutiveFailures++;
        return true;
      }

      snapshot.eraseColor(Color.TRANSPARENT);
      sIsCapturingBackdrop = true;
      boolean captured = false;
      try {
        int saveCount = canvas.save();
        try {
          clipRectScaled.set(
            unionRect.left * scaleX,
            unionRect.top * scaleY,
            unionRect.right * scaleX,
            unionRect.bottom * scaleY
          );
          canvas.clipRect(clipRectScaled);
          canvas.scale(scaleX, scaleY);
          drawViewSafe(rootView, canvas, unionRect, 0f, 0f, 0);
          captured = true;
        } finally {
          canvas.restoreToCount(saveCount);
        }
      } catch (Throwable ignored) {
        captured = false;
      } finally {
        sIsCapturingBackdrop = false;
      }

      if (!captured) {
        consecutiveFailures++;
        return true;
      }

      consecutiveFailures = 0;
      boolean anyInvalidated = false;
      for (int i = 0; i < activeBatch.size(); i++) {
        FrostedGlassView v = activeBatch.get(i);
        int vw = v.getWidth();
        int vh = v.getHeight();
        float rawLeft = v.cachedRelLeft * scaleX;
        float rawTop = v.cachedRelTop * scaleY;
        int fullNodeW = Math.max(1, Math.round(vw * scaleX));
        int fullNodeH = Math.max(1, Math.round(vh * scaleY));
        int sl = Math.max(0, (int) Math.floor(rawLeft));
        int st = Math.max(0, (int) Math.floor(rawTop));
        int sr = Math.min(targetW, (int) Math.ceil((v.cachedRelLeft + vw) * scaleX));
        int sb = Math.min(targetH, (int) Math.ceil((v.cachedRelTop + vh) * scaleY));
        if (sr <= sl || sb <= st) continue;
        srcRect.set(sl, st, sr, sb);
        // 保持与胶囊原始宽高成正比的目标偏移，避免右侧按钮半出屏时背景横向拉伸
        float dstLeft = sl - rawLeft;
        float dstTop = st - rawTop;
        dstRect.set(dstLeft, dstTop, dstLeft + (sr - sl), dstTop + (sb - st));
        float avgScale = (scaleX + scaleY) * 0.5f;
        if (v.applySharedSnapshot(snapshot, srcRect, dstRect, fullNodeW, fullNodeH, avgScale)) {
          v.invalidate();
          anyInvalidated = true;
        }
      }

      if (anyInvalidated) {
        inRedrawPass = true;
      }
      return true;
    }
  }

  private static void drawViewSafe(
    View view,
    Canvas canvas,
    RectF unionRect,
    float curX,
    float curY,
    int depth
  ) {
    if (view == null || depth > MAX_TRAVERSE_DEPTH) return;
    if (view instanceof FrostedGlassView || view instanceof MorphClipView) return;
    if (view.getVisibility() != View.VISIBLE || view.getAlpha() <= 0.01f) return;

    int vw = view.getWidth();
    int vh = view.getHeight();
    if (vw <= 0 || vh <= 0) return;

    boolean isGroup = view instanceof ViewGroup;
    boolean clipSelf =
      !isGroup ||
      ((ViewGroup) view).getClipChildren() ||
      (view instanceof ReactViewGroup && "hidden".equals(((ReactViewGroup) view).getOverflow()));
    if (
      clipSelf &&
      (curX + vw < unionRect.left || curX > unionRect.right || curY + vh < unionRect.top || curY > unionRect.bottom)
    ) {
      return;
    }

    if (isGroup) {
      int groupSave = canvas.save();
      try {
        if (clipSelf) {
          canvas.clipRect(0, 0, vw, vh);
        }
        // 仅放行纯矢量叶子 ViewGroup（react-native-svg 的 SvgView），避免命中 DecorView / ReactScrollView 绕开安全遍历
        if ("com.horcrux.svg.SvgView".equals(view.getClass().getName())) {
          try {
            view.draw(canvas);
          } catch (Throwable ignored) {}
          return;
        }
        Drawable bg = view.getBackground();
        if (bg != null && !hasHardwareBitmap(bg)) {
          try {
            bg.draw(canvas);
          } catch (Throwable ignored) {}
        }
        ViewGroup group = (ViewGroup) view;
        ReactViewGroup reactGroup = view instanceof ReactViewGroup ? (ReactViewGroup) view : null;
        int scrollX = group.getScrollX();
        int scrollY = group.getScrollY();
        int count = group.getChildCount();
        for (int i = 0; i < count; i++) {
          int childIdx = i;
          if (reactGroup != null) {
            int mapped = reactGroup.getZIndexMappedChildIndex(i);
            if (mapped >= 0 && mapped < count) {
              childIdx = mapped;
            }
          }
          View child = group.getChildAt(childIdx);
          if (
            child == null ||
            child instanceof FrostedGlassView ||
            child instanceof MorphClipView ||
            child.getVisibility() != View.VISIBLE
          ) {
            continue;
          }
          float alpha = child.getAlpha();
          if (alpha <= 0.01f) continue;

          float tx = child.getLeft() + child.getTranslationX() - scrollX;
          float ty = child.getTop() + child.getTranslationY() - scrollY;
          float childRootX = curX + tx;
          float childRootY = curY + ty;

          int sc = canvas.save();
          try {
            canvas.translate(tx, ty);
            float sx = child.getScaleX();
            float sy = child.getScaleY();
            if (sx != 1f || sy != 1f) {
              canvas.scale(sx, sy, child.getPivotX(), child.getPivotY());
            }
            drawViewSafe(child, canvas, unionRect, childRootX, childRootY, depth + 1);
          } catch (Throwable ignored) {
            // 隔离单节点异常，绝不影响其他子 View，也不触发 ReactViewGroup.dispatchDraw 红屏
          } finally {
            canvas.restoreToCount(sc);
          }
        }
      } finally {
        canvas.restoreToCount(groupSave);
      }
      return;
    }

    // 叶子 View：对 Glide/FastImage 的 Hardware Bitmap 自动回退为轻量软件缩略图，避免列表封面在毛玻璃背后消失
    if (view instanceof ImageView) {
      Drawable d = ((ImageView) view).getDrawable();
      if (hasHardwareBitmap(d)) {
        Bitmap hwBmp = extractHardwareBitmap(d);
        Bitmap thumb = getSoftwareThumb(hwBmp);
        if (thumb != null && !thumb.isRecycled()) {
          drawCenterCropBitmap(canvas, thumb, vw, vh);
        }
        return;
      }
    }
    Drawable bg = view.getBackground();
    if (hasHardwareBitmap(bg)) {
      Bitmap hwBmp = extractHardwareBitmap(bg);
      Bitmap thumb = getSoftwareThumb(hwBmp);
      if (thumb != null && !thumb.isRecycled()) {
        drawCenterCropBitmap(canvas, thumb, vw, vh);
      }
      return;
    }

    try {
      view.draw(canvas);
    } catch (Throwable ignored) {
      // 静默跳过不兼容软件 Canvas 的特殊叶子 View
    }
  }

  private static void drawCenterCropBitmap(Canvas canvas, Bitmap bmp, int vw, int vh) {
    int bw = bmp.getWidth();
    int bh = bmp.getHeight();
    if (bw <= 0 || bh <= 0 || vw <= 0 || vh <= 0) return;
    float viewRatio = vw / (float) vh;
    float bmpRatio = bw / (float) bh;
    if (bmpRatio > viewRatio) {
      int cropW = Math.max(1, Math.round(bh * viewRatio));
      int left = Math.max(0, (bw - cropW) / 2);
      sHardwareSrcRect.set(left, 0, Math.min(bw, left + cropW), bh);
    } else {
      int cropH = Math.max(1, Math.round(bw / viewRatio));
      int top = Math.max(0, (bh - cropH) / 2);
      sHardwareSrcRect.set(0, top, bw, Math.min(bh, top + cropH));
    }
    sHardwareDstRect.set(0f, 0f, (float) vw, (float) vh);
    try {
      canvas.drawBitmap(bmp, sHardwareSrcRect, sHardwareDstRect, sHardwareThumbPaint);
    } catch (Throwable ignored) {}
  }

  @Nullable
  private static Bitmap extractHardwareBitmap(@Nullable Drawable drawable) {
    if (drawable == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null;
    if (drawable instanceof BitmapDrawable) {
      Bitmap bmp = ((BitmapDrawable) drawable).getBitmap();
      if (bmp != null && !bmp.isRecycled() && bmp.getConfig() == Bitmap.Config.HARDWARE) {
        return bmp;
      }
      return null;
    }
    if (drawable instanceof LayerDrawable) {
      LayerDrawable layer = (LayerDrawable) drawable;
      int n = layer.getNumberOfLayers();
      for (int i = n - 1; i >= 0; i--) {
        Bitmap found = extractHardwareBitmap(layer.getDrawable(i));
        if (found != null) return found;
      }
      return null;
    }
    if (drawable instanceof DrawableWrapper) {
      return extractHardwareBitmap(((DrawableWrapper) drawable).getDrawable());
    }
    return null;
  }

  @Nullable
  private static Bitmap getSoftwareThumb(@Nullable Bitmap hwBmp) {
    if (hwBmp == null || hwBmp.isRecycled()) return null;
    Bitmap cached = sHardwareThumbCache.get(hwBmp);
    if (cached != null && !cached.isRecycled()) {
      return cached;
    }
    try {
      Bitmap sw = hwBmp.copy(Bitmap.Config.ARGB_8888, false);
      if (sw == null) return null;
      int w = sw.getWidth();
      int h = sw.getHeight();
      if (w <= 0 || h <= 0) return null;
      int maxDim = (w > 400 || h > 400) ? 180 : 96;
      Bitmap thumb = sw;
      if (w > maxDim || h > maxDim) {
        float ratio = Math.min(maxDim / (float) w, maxDim / (float) h);
        int tw = Math.max(1, Math.round(w * ratio));
        int th = Math.max(1, Math.round(h * ratio));
        thumb = Bitmap.createScaledBitmap(sw, tw, th, true);
      }
      // 仅缓存轻量缩略图，由 WeakHashMap 随原 Hardware Bitmap GC 自动释放，不手动 recycle
      sHardwareThumbCache.put(hwBmp, thumb);
      return thumb;
    } catch (Throwable ignored) {
      return null;
    }
  }

  private static boolean hasHardwareBitmap(@Nullable Drawable drawable) {
    if (drawable == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
    if (drawable instanceof BitmapDrawable) {
      Bitmap bmp = ((BitmapDrawable) drawable).getBitmap();
      return bmp != null && !bmp.isRecycled() && bmp.getConfig() == Bitmap.Config.HARDWARE;
    }
    if (drawable instanceof LayerDrawable) {
      LayerDrawable layer = (LayerDrawable) drawable;
      int n = layer.getNumberOfLayers();
      for (int i = 0; i < n; i++) {
        if (hasHardwareBitmap(layer.getDrawable(i))) return true;
      }
      return false;
    }
    if (drawable instanceof DrawableWrapper) {
      return hasHardwareBitmap(((DrawableWrapper) drawable).getDrawable());
    }
    return false;
  }

  private static WindowBlurCoordinator attachToCoordinator(FrostedGlassView view) {
    ViewTreeObserver vto = view.getViewTreeObserver();
    if (vto == null || !vto.isAlive()) return null;
    WindowBlurCoordinator coord = sCoordinators.get(vto);
    if (coord == null) {
      coord = new WindowBlurCoordinator(vto);
      sCoordinators.put(vto, coord);
    }
    coord.addView(view);
    return coord;
  }

  // 以左上角为峰值，整条描边的亮度由 Paint 的 alpha 控制。
  private static final int[] LIGHT_RIM = { Color.WHITE, 0x55FFFFFF, 0x95FFFFFF };
  private static final int[] DARK_RIM = { Color.WHITE, 0x4EFFFFFF, 0x9DFFFFFF };
  // 圆钮的弧边只覆盖外接矩形对角线约 15% 至 85% 的区间，亮点要落在可见边缘。
  private static final float[] RIM_STOPS = { 0.15f, 0.5f, 0.85f };

  private float blurRadiusDp = 4.5f;
  private float cornerRadiusDp = 20f;
  private float borderWidthDp = 1f;
  private float downsampleFactor = 4f;
  private boolean paused = false;
  private boolean isDark = false;
  private float highlightIntensity = Float.NaN; // 未指定或属性移除时跟随主题
  @Nullable private Integer tintColor;
  @Nullable private Integer borderColor;
  @Nullable private LinearGradient rimGradient;

  private final Paint tintPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint glossPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint edgePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint bitmapPaint = new Paint(Paint.FILTER_BITMAP_FLAG);
  private final Path clipPath = new Path();
  private final RectF boundsRect = new RectF();
  private final RectF borderRect = new RectF();

  private float cachedRelLeft = 0f;
  private float cachedRelTop = 0f;
  private boolean hasSnapshot = false;
  private PointerEvents customPointerEvents = PointerEvents.AUTO;

  @Nullable private WeakReference<FrostedGlassView> coordinatorRef;
  @Nullable private WindowBlurCoordinator coordinator;
  @Nullable private Object backdropRenderer;

  @RequiresApi(Build.VERSION_CODES.S)
  private static final class BackdropBlurRenderer {
    private final RenderNode node = new RenderNode("TYFrostedGlassBackdrop");
    private float appliedBlurPx = -1f;
    private int nodeW = 0;
    private int nodeH = 0;

    boolean updateFromRegion(
      Bitmap sharedBitmap,
      Rect src,
      RectF dst,
      int fullNodeW,
      int fullNodeH,
      float blurPx,
      Paint paint
    ) {
      int rw = Math.max(1, fullNodeW);
      int rh = Math.max(1, fullNodeH);
      if (blurPx <= 0.25f) return false;
      try {
        if (Math.abs(blurPx - appliedBlurPx) > 0.2f) {
          node.setRenderEffect(
            RenderEffect.createBlurEffect(blurPx, blurPx, Shader.TileMode.MIRROR)
          );
          appliedBlurPx = blurPx;
        }
        node.setPosition(0, 0, rw, rh);
        nodeW = rw;
        nodeH = rh;
        RecordingCanvas rc = node.beginRecording(rw, rh);
        try {
          rc.drawBitmap(sharedBitmap, src, dst, paint);
        } finally {
          node.endRecording();
        }
        return true;
      } catch (Throwable ignored) {
        nodeW = 0;
        nodeH = 0;
        return false;
      }
    }

    void draw(Canvas canvas, Path clipPath, int w, int h) {
      if (nodeW <= 0 || nodeH <= 0 || !canvas.isHardwareAccelerated()) return;
      if (!node.hasDisplayList()) return;
      int saveCount = canvas.save();
      try {
        canvas.clipPath(clipPath);
        canvas.scale(w / (float) nodeW, h / (float) nodeH);
        canvas.drawRenderNode(node);
      } catch (Throwable ignored) {
        // 极端情况下回退至半透明玻璃层，绝不闪退
      } finally {
        canvas.restoreToCount(saveCount);
      }
    }

    void release() {
      nodeW = 0;
      nodeH = 0;
      appliedBlurPx = -1f;
      try {
        node.discardDisplayList();
      } catch (Throwable ignored) {}
    }
  }

  public FrostedGlassView(@NonNull Context context) {
    super(context);
    setWillNotDraw(false);
    tintPaint.setStyle(Paint.Style.FILL);
    updateTintPaint();
    edgePaint.setStyle(Paint.Style.STROKE);
    borderPaint.setStyle(Paint.Style.STROKE);
    borderPaint.setStrokeWidth(dpToPx(borderWidthDp));
    edgePaint.setStrokeWidth(borderPaint.getStrokeWidth());

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      try {
        backdropRenderer = new BackdropBlurRenderer();
      } catch (Throwable ignored) {
        backdropRenderer = null;
      }
    }

    setOutlineProvider(new ViewOutlineProvider() {
      @Override
      public void getOutline(View view, Outline outline) {
        int w = view.getWidth();
        int h = view.getHeight();
        if (w <= 0 || h <= 0) return;
        float radius = resolveCornerRadiusPx(w, h);
        outline.setRoundRect(0, 0, w, h, radius);
      }
    });
    setClipToOutline(true);
  }

  private float dpToPx(float dp) {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      dp,
      getResources().getDisplayMetrics()
    );
  }

  private float resolveCornerRadiusPx(int w, int h) {
    float maxRadius = Math.min(w, h) * 0.5f;
    return Math.max(0f, Math.min(dpToPx(cornerRadiusDp), maxRadius));
  }

  private void rebuildClipPath(int w, int h) {
    clipPath.reset();
    if (w <= 0 || h <= 0) return;
    float radius = resolveCornerRadiusPx(w, h);
    boundsRect.set(0f, 0f, (float) w, (float) h);
    clipPath.addRoundRect(boundsRect, radius, radius, Path.Direction.CW);
    float inset = borderPaint.getStrokeWidth() * 0.5f;
    borderRect.set(inset, inset, Math.max(inset, w - inset), Math.max(inset, h - inset));
  }

  private void updateTintPaint() {
    int defaultTint = isDark ? Color.argb(61, 22, 28, 36) : Color.argb(41, 255, 255, 255);
    tintPaint.setColor(tintColor != null ? tintColor : defaultTint);
  }

  private void rebuildGradients(int w, int h) {
    if (w <= 0 || h <= 0) return;
    glossPaint.setShader(new LinearGradient(
      0f, 0f, 0f, h * 0.5f,
      isDark ? 0x14FFFFFF : 0x24FFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP
    ));
    rimGradient = new LinearGradient(
      0f, 0f, w, h, isDark ? DARK_RIM : LIGHT_RIM, RIM_STOPS, Shader.TileMode.CLAMP
    );
    edgePaint.setColor(isDark ? 0x28000000 : 0x18000000);
    updateBorderPaint();
  }

  private void updateBorderPaint() {
    if (borderColor != null) {
      borderPaint.setShader(null);
      borderPaint.setColor(borderColor);
      return;
    }
    float intensity = Float.isNaN(highlightIntensity) ? (isDark ? 0.26f : 0.72f) : highlightIntensity;
    borderPaint.setShader(rimGradient);
    borderPaint.setAlpha(Math.round(intensity * 255f));
  }

  private boolean applySharedSnapshot(
    Bitmap sharedBitmap,
    Rect src,
    RectF dst,
    int fullNodeW,
    int fullNodeH,
    float avgScale
  ) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || backdropRenderer == null) {
      return false;
    }
    float effectiveBlur = Math.max(0.6f, dpToPx(blurRadiusDp) * avgScale);
    hasSnapshot = ((BackdropBlurRenderer) backdropRenderer).updateFromRegion(
      sharedBitmap,
      src,
      dst,
      fullNodeW,
      fullNodeH,
      effectiveBlur,
      bitmapPaint
    );
    return hasSnapshot;
  }

  public void setCustomPointerEvents(@Nullable PointerEvents pointerEvents) {
    this.customPointerEvents = pointerEvents != null ? pointerEvents : PointerEvents.AUTO;
  }

  @Override
  public PointerEvents getPointerEvents() {
    return customPointerEvents;
  }

  @Override
  public boolean onInterceptTouchEvent(MotionEvent ev) {
    if (!PointerEvents.canChildrenBeTouchTarget(customPointerEvents)) {
      return true;
    }
    return super.onInterceptTouchEvent(ev);
  }

  @Override
  public boolean onTouchEvent(MotionEvent ev) {
    if (!PointerEvents.canBeTouchTarget(customPointerEvents)) {
      return false;
    }
    return super.onTouchEvent(ev);
  }

  @Override
  public boolean dispatchGenericPointerEvent(MotionEvent ev) {
    if (!PointerEvents.canChildrenBeTouchTarget(customPointerEvents)) {
      return false;
    }
    return super.dispatchGenericPointerEvent(ev);
  }

  public void setBlurRadius(float dp) {
    float clamped = Math.max(0f, Math.min(48f, dp));
    if (Math.abs(this.blurRadiusDp - clamped) < 0.05f) return;
    this.blurRadiusDp = clamped;
    invalidate();
  }

  public void setCornerRadius(float dp) {
    float clamped = Math.max(0f, dp);
    if (Math.abs(this.cornerRadiusDp - clamped) < 0.05f) return;
    this.cornerRadiusDp = clamped;
    rebuildClipPath(getWidth(), getHeight());
    invalidateOutline();
    invalidate();
  }

  public void setBorderWidth(float dp) {
    float clamped = Math.max(0f, Math.min(6f, dp));
    if (Math.abs(this.borderWidthDp - clamped) < 0.05f) return;
    this.borderWidthDp = clamped;
    borderPaint.setStrokeWidth(dpToPx(clamped));
    edgePaint.setStrokeWidth(borderPaint.getStrokeWidth());
    rebuildClipPath(getWidth(), getHeight());
    invalidate();
  }

  public void setDownsampleFactor(float factor) {
    this.downsampleFactor = Math.max(2f, Math.min(12f, factor));
  }

  public void setTintColor(@Nullable Integer color) {
    this.tintColor = color;
    updateTintPaint();
    invalidate();
  }

  public void setBorderColor(@Nullable Integer color) {
    this.borderColor = color;
    updateBorderPaint();
    invalidate();
  }

  public void setHighlightIntensity(float intensity) {
    highlightIntensity = Math.max(0f, Math.min(1f, intensity));
    updateBorderPaint();
    invalidate();
  }

  public void setIsDark(boolean isDark) {
    if (this.isDark == isDark) return;
    this.isDark = isDark;
    updateTintPaint();
    rebuildGradients(getWidth(), getHeight());
    invalidate();
  }

  public void setPaused(boolean isPaused) {
    if (this.paused == isPaused) return;
    this.paused = isPaused;
    if (!isPaused && isAttachedToWindow() && isShown()) {
      if (coordinator != null) coordinator.resetThrottle();
      invalidate();
    }
  }

  @Override
  protected void onAttachedToWindow() {
    super.onAttachedToWindow();
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && backdropRenderer != null) {
      coordinator = attachToCoordinator(this);
      if (!paused) {
        post(this::invalidate);
      }
    }
  }

  @Override
  protected void onDetachedFromWindow() {
    // 先释放 RenderNode DisplayList，再解绑协调器引用（绝不手动 recycle Bitmap）。
    hasSnapshot = false;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && backdropRenderer != null) {
      ((BackdropBlurRenderer) backdropRenderer).release();
    }
    if (coordinator != null) {
      coordinator.removeView(this);
      coordinator = null;
    }
    super.onDetachedFromWindow();
  }

  @Override
  protected void onSizeChanged(int w, int h, int oldw, int oldh) {
    super.onSizeChanged(w, h, oldw, oldh);
    rebuildClipPath(w, h);
    rebuildGradients(w, h);
    invalidateOutline();
    if (w > 0 && h > 0 && !hasSnapshot && !paused && coordinator != null) {
      coordinator.resetThrottle();
      post(this::invalidate);
    }
  }

  @Override
  public void draw(Canvas canvas) {
    if (sIsCapturingBackdrop) return;
    super.draw(canvas);
  }

  @Override
  protected void onDraw(Canvas canvas) {
    if (sIsCapturingBackdrop) return;
    int w = getWidth();
    int h = getHeight();
    if (w <= 0 || h <= 0) return;
    if (clipPath.isEmpty()) rebuildClipPath(w, h);

    if (
      hasSnapshot &&
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      backdropRenderer != null &&
      blurRadiusDp > 0.25f &&
      canvas.isHardwareAccelerated()
    ) {
      ((BackdropBlurRenderer) backdropRenderer).draw(canvas, clipPath, w, h);
    }

    float radius = resolveCornerRadiusPx(w, h);
    canvas.drawRoundRect(boundsRect, radius, radius, tintPaint);
    canvas.drawRoundRect(boundsRect, radius, radius, glossPaint);

    if (borderWidthDp > 0f) {
      float borderRadius = Math.max(0f, radius - borderPaint.getStrokeWidth() * 0.5f);
      // 同一条描边先压暗再提亮，白底也保留轮廓。自定义边色（含透明）完全接管描边。
      if (borderColor == null) {
        canvas.drawRoundRect(borderRect, borderRadius, borderRadius, edgePaint);
      }
      if (borderPaint.getAlpha() > 0) {
        canvas.drawRoundRect(borderRect, borderRadius, borderRadius, borderPaint);
      }
    }
  }
}
