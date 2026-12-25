package com.lxnetease.music.mobile.utils;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RecordingCanvas;
import android.graphics.RectF;
import android.graphics.RenderEffect;
import android.graphics.RenderNode;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.view.ViewTreeObserver;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;

import com.facebook.react.views.view.ReactViewGroup;

import java.lang.ref.WeakReference;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Android 12+ (API 31+) GPU 实时背景毛玻璃胶囊视图（软件降采样快照 + GPU RenderNode/RenderEffect）。
 *
 * 关键安全约束：
 * 1. 继承 ReactViewGroup 保留 Yoga Flex 布局，严禁调用 ReactViewGroup.setBackground(Drawable)（会抛 UnsupportedOperationException）。
 * 2. 仅在 OnPreDrawListener 阶段通过极小软件 Bitmap 捕获底层像素，严禁在 onDraw 内调用 rootView.draw()，
 *    且严禁将 rootView.draw() 录进硬件 RecordingCanvas（否则会触发 RenderNode 有向环 / Already recording 崩溃）。
 * 3. 所有同窗口胶囊共享单一 PreDraw 协调器：滚动/动画时约 30fps 刷新，静止或 paused 时严格 0 FPS 零空转。
 */
public class FrostedGlassView extends ReactViewGroup {
  private static boolean sIsCapturingBackdrop = false;
  private static boolean sInGlassRedrawPass = false;
  private static long sLastBatchCaptureMs = 0L;
  private static final Set<WeakReference<FrostedGlassView>> sActiveViews = new LinkedHashSet<>();
  @Nullable private static WeakReference<ViewTreeObserver> sObservedTreeRef;

  private static final ViewTreeObserver.OnPreDrawListener SHARED_PRE_DRAW_LISTENER =
    new ViewTreeObserver.OnPreDrawListener() {
      @Override
      public boolean onPreDraw() {
        if (sIsCapturingBackdrop) return true;
        if (sInGlassRedrawPass) {
          sInGlassRedrawPass = false;
          return true;
        }
        long now = SystemClock.uptimeMillis();
        if (now - sLastBatchCaptureMs < 32L) {
          return true;
        }
        boolean updatedAny = false;
        Iterator<WeakReference<FrostedGlassView>> it = sActiveViews.iterator();
        while (it.hasNext()) {
          FrostedGlassView view = it.next().get();
          if (view == null || !view.isAttachedToWindow()) {
            it.remove();
            continue;
          }
          if (
            !view.paused &&
            view.isShown() &&
            view.getWidth() > 0 &&
            view.getHeight() > 0 &&
            view.blurRadiusDp > 0.25f
          ) {
            if (view.captureBackdropSnapshot()) {
              view.invalidate();
              updatedAny = true;
            }
          }
        }
        if (updatedAny) {
          sLastBatchCaptureMs = now;
          sInGlassRedrawPass = true;
        } else if (sActiveViews.isEmpty()) {
          detachSharedPreDrawListener();
        }
        return true;
      }
    };

  private static void ensureSharedPreDrawListener(View anchor) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
    ViewTreeObserver vto = anchor.getViewTreeObserver();
    if (vto == null || !vto.isAlive()) return;
    ViewTreeObserver existing = sObservedTreeRef != null ? sObservedTreeRef.get() : null;
    if (existing == vto && existing.isAlive()) return;
    detachSharedPreDrawListener();
    vto.addOnPreDrawListener(SHARED_PRE_DRAW_LISTENER);
    sObservedTreeRef = new WeakReference<>(vto);
  }

  private static void detachSharedPreDrawListener() {
    ViewTreeObserver existing = sObservedTreeRef != null ? sObservedTreeRef.get() : null;
    if (existing != null && existing.isAlive()) {
      existing.removeOnPreDrawListener(SHARED_PRE_DRAW_LISTENER);
    }
    sObservedTreeRef = null;
    sInGlassRedrawPass = false;
  }

  private float blurRadiusDp = 18f;
  private float cornerRadiusDp = 20f;
  private float borderWidthDp = 1f;
  private float downsampleFactor = 6f;
  private boolean paused = false;
  private int tintColor = Color.argb(176, 255, 255, 255);
  private int borderColor = Color.argb(228, 255, 255, 255);

  private final Paint tintPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint bitmapPaint = new Paint(Paint.FILTER_BITMAP_FLAG);
  private final Path clipPath = new Path();
  private final RectF boundsRect = new RectF();
  private final RectF borderRect = new RectF();
  private final int[] selfLoc = new int[2];
  private final int[] rootLoc = new int[2];

  @Nullable private Bitmap snapshotBitmap;
  @Nullable private Canvas snapshotCanvas;
  private int snapshotW = 0;
  private int snapshotH = 0;
  private boolean hasSnapshot = false;

  @Nullable private WeakReference<FrostedGlassView> selfWeakRef;
  @Nullable private Object backdropRenderer;

  @RequiresApi(Build.VERSION_CODES.S)
  private static final class BackdropBlurRenderer {
    private final RenderNode node = new RenderNode("TYFrostedGlassBackdrop");
    private float appliedBlurPx = -1f;
    private int nodeW = 0;
    private int nodeH = 0;

    boolean updateFromBitmap(Bitmap bitmap, float blurPx, Paint paint) {
      int bw = bitmap.getWidth();
      int bh = bitmap.getHeight();
      if (bw <= 0 || bh <= 0 || blurPx <= 0.25f) return false;
      try {
        if (Math.abs(blurPx - appliedBlurPx) > 0.2f) {
          node.setRenderEffect(
            RenderEffect.createBlurEffect(blurPx, blurPx, Shader.TileMode.MIRROR)
          );
          appliedBlurPx = blurPx;
        }
        node.setPosition(0, 0, bw, bh);
        nodeW = bw;
        nodeH = bh;
        RecordingCanvas rc = node.beginRecording(bw, bh);
        try {
          rc.drawBitmap(bitmap, 0f, 0f, paint);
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
        // 极端情况下静默回退至半透明玻璃层，绝不闪退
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
    tintPaint.setColor(tintColor);
    borderPaint.setStyle(Paint.Style.STROKE);
    borderPaint.setColor(borderColor);
    borderPaint.setStrokeWidth(dpToPx(borderWidthDp));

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

  private boolean ensureSnapshotBuffer(int targetW, int targetH) {
    if (targetW <= 0 || targetH <= 0) return false;
    if (
      snapshotBitmap != null &&
      !snapshotBitmap.isRecycled() &&
      snapshotW == targetW &&
      snapshotH == targetH &&
      snapshotCanvas != null
    ) {
      return true;
    }
    releaseSnapshotBuffer();
    try {
      snapshotBitmap = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888);
      snapshotCanvas = new Canvas(snapshotBitmap);
      snapshotW = targetW;
      snapshotH = targetH;
      return true;
    } catch (Throwable ignored) {
      releaseSnapshotBuffer();
      return false;
    }
  }

  private void releaseSnapshotBuffer() {
    hasSnapshot = false;
    snapshotCanvas = null;
    snapshotW = 0;
    snapshotH = 0;
    if (snapshotBitmap != null) {
      if (!snapshotBitmap.isRecycled()) {
        snapshotBitmap.recycle();
      }
      snapshotBitmap = null;
    }
  }

  private boolean captureBackdropSnapshot() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || backdropRenderer == null) {
      return false;
    }
    int w = getWidth();
    int h = getHeight();
    if (w <= 0 || h <= 0) return false;
    View rootView = getRootView();
    if (rootView == null || rootView == this || rootView.getWidth() <= 0 || rootView.getHeight() <= 0) {
      return false;
    }

    float factor = Math.max(2f, Math.min(12f, downsampleFactor));
    int targetW = Math.max(2, Math.min(256, Math.round(w / factor)));
    int targetH = Math.max(2, Math.min(256, Math.round(h / factor)));
    if (!ensureSnapshotBuffer(targetW, targetH) || snapshotBitmap == null || snapshotCanvas == null) {
      return false;
    }

    float scaleX = targetW / (float) w;
    float scaleY = targetH / (float) h;
    getLocationInWindow(selfLoc);
    rootView.getLocationInWindow(rootLoc);
    float dx = selfLoc[0] - rootLoc[0];
    float dy = selfLoc[1] - rootLoc[1];

    snapshotBitmap.eraseColor(Color.TRANSPARENT);
    sIsCapturingBackdrop = true;
    boolean captured = false;
    try {
      int saveCount = snapshotCanvas.save();
      try {
        snapshotCanvas.scale(scaleX, scaleY);
        snapshotCanvas.translate(-dx, -dy);
        Drawable bg = rootView.getBackground();
        if (bg != null) {
          bg.draw(snapshotCanvas);
        }
        rootView.draw(snapshotCanvas);
        captured = true;
      } finally {
        snapshotCanvas.restoreToCount(saveCount);
      }
    } catch (Throwable ignored) {
      captured = false;
    } finally {
      sIsCapturingBackdrop = false;
    }

    if (!captured) {
      hasSnapshot = false;
      return false;
    }

    float effectiveBlur = Math.max(0.5f, dpToPx(blurRadiusDp) * ((scaleX + scaleY) * 0.5f));
    hasSnapshot = ((BackdropBlurRenderer) backdropRenderer).updateFromBitmap(
      snapshotBitmap,
      effectiveBlur,
      bitmapPaint
    );
    return hasSnapshot;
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
    rebuildClipPath(getWidth(), getHeight());
    invalidate();
  }

  public void setDownsampleFactor(float factor) {
    this.downsampleFactor = Math.max(2f, Math.min(12f, factor));
    invalidate();
  }

  public void setTintColor(int color) {
    if (this.tintColor == color) return;
    this.tintColor = color;
    tintPaint.setColor(color);
    invalidate();
  }

  public void setBorderColor(int color) {
    if (this.borderColor == color) return;
    this.borderColor = color;
    borderPaint.setColor(color);
    invalidate();
  }

  public void setPaused(boolean isPaused) {
    if (this.paused == isPaused) return;
    this.paused = isPaused;
    if (!isPaused && isAttachedToWindow() && isShown()) {
      sLastBatchCaptureMs = 0L;
      invalidate();
    }
  }

  @Override
  protected void onAttachedToWindow() {
    super.onAttachedToWindow();
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && backdropRenderer != null) {
      if (selfWeakRef == null) {
        selfWeakRef = new WeakReference<>(this);
      }
      sActiveViews.add(selfWeakRef);
      ensureSharedPreDrawListener(this);
    }
  }

  @Override
  protected void onDetachedFromWindow() {
    if (selfWeakRef != null) {
      sActiveViews.remove(selfWeakRef);
    }
    if (sActiveViews.isEmpty()) {
      detachSharedPreDrawListener();
    }
    releaseSnapshotBuffer();
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && backdropRenderer != null) {
      ((BackdropBlurRenderer) backdropRenderer).release();
    }
    super.onDetachedFromWindow();
  }

  @Override
  protected void onSizeChanged(int w, int h, int oldw, int oldh) {
    super.onSizeChanged(w, h, oldw, oldh);
    rebuildClipPath(w, h);
    invalidateOutline();
  }

  @Override
  public void draw(Canvas canvas) {
    // 背景快照采样期间彻底跳过毛玻璃胶囊自身及全部子 View，杜绝递归与重影。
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

    if (borderWidthDp > 0f && Color.alpha(borderColor) > 0) {
      float borderRadius = Math.max(0f, radius - borderPaint.getStrokeWidth() * 0.5f);
      canvas.drawRoundRect(borderRect, borderRadius, borderRadius, borderPaint);
    }
  }
}
