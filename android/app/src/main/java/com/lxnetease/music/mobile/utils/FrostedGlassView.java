package com.lxnetease.music.mobile.utils;

import android.content.Context;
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
 * Android 12+ (API 31+) GPU 实时背景毛玻璃胶囊视图（RenderNode + RenderEffect.createBlurEffect）。
 * 继承 ReactViewGroup 完整保留 Yoga Flex 布局；所有同窗口胶囊共享单一 PreDraw 协调器：
 * 滚动/动画时实时虚化底层内容，静止或 paused 时严格 0 FPS 零空转且无多胶囊乒乓循环。
 */
public class FrostedGlassView extends ReactViewGroup {
  private static boolean sIsCapturingBackdrop = false;
  private static boolean sInGlassRedrawPass = false;
  private static long sLastBatchInvalidateMs = 0L;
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
        if (now - sLastBatchInvalidateMs < 24L) {
          return true;
        }
        boolean invalidatedAny = false;
        Iterator<WeakReference<FrostedGlassView>> it = sActiveViews.iterator();
        while (it.hasNext()) {
          FrostedGlassView view = it.next().get();
          if (view == null || !view.isAttachedToWindow()) {
            it.remove();
            continue;
          }
          if (!view.paused && view.isShown() && view.getWidth() > 0 && view.getHeight() > 0 && view.blurRadiusDp > 0.25f) {
            view.invalidate();
            invalidatedAny = true;
          }
        }
        if (invalidatedAny) {
          sLastBatchInvalidateMs = now;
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
  private float downsampleFactor = 2.5f;
  private boolean paused = false;
  private int tintColor = Color.argb(176, 255, 255, 255);
  private int borderColor = Color.argb(228, 255, 255, 255);

  private final Paint tintPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Path clipPath = new Path();
  private final RectF boundsRect = new RectF();
  private final RectF borderRect = new RectF();
  private final int[] selfLoc = new int[2];
  private final int[] rootLoc = new int[2];
  @Nullable private WeakReference<FrostedGlassView> selfWeakRef;
  @Nullable private Object backdropRenderer;

  @RequiresApi(Build.VERSION_CODES.S)
  private static final class BackdropBlurRenderer {
    private final RenderNode node = new RenderNode("TYFrostedGlassBackdrop");
    private float appliedBlurPx = -1f;

    boolean draw(
      Canvas canvas,
      View selfView,
      View rootView,
      Path clipPath,
      int w,
      int h,
      float blurPx,
      float downsample,
      int[] selfLoc,
      int[] rootLoc
    ) {
      if (!canvas.isHardwareAccelerated() || blurPx <= 0.5f) return false;
      float factor = Math.max(1.25f, Math.min(4f, downsample));
      int scaledW = Math.max(1, Math.round(w / factor));
      int scaledH = Math.max(1, Math.round(h / factor));
      float scaleX = scaledW / (float) w;
      float scaleY = scaledH / (float) h;
      float effectiveBlur = Math.max(0.5f, blurPx * ((scaleX + scaleY) * 0.5f));

      if (Math.abs(effectiveBlur - appliedBlurPx) > 0.25f) {
        node.setRenderEffect(
          RenderEffect.createBlurEffect(effectiveBlur, effectiveBlur, Shader.TileMode.MIRROR)
        );
        appliedBlurPx = effectiveBlur;
      }

      selfView.getLocationInWindow(selfLoc);
      rootView.getLocationInWindow(rootLoc);
      float dx = selfLoc[0] - rootLoc[0];
      float dy = selfLoc[1] - rootLoc[1];

      node.setPosition(0, 0, scaledW, scaledH);
      RecordingCanvas rc = node.beginRecording(scaledW, scaledH);
      sIsCapturingBackdrop = true;
      try {
        rc.save();
        rc.scale(scaleX, scaleY);
        rc.translate(-dx, -dy);
        rootView.draw(rc);
        rc.restore();
      } catch (Throwable ignored) {
        return false;
      } finally {
        sIsCapturingBackdrop = false;
        node.endRecording();
      }

      int saveCount = canvas.save();
      canvas.clipPath(clipPath);
      canvas.scale(w / (float) scaledW, h / (float) scaledH);
      canvas.drawRenderNode(node);
      canvas.restoreToCount(saveCount);
      return true;
    }

    void release() {
      node.discardDisplayList();
    }
  }

  public FrostedGlassView(@NonNull Context context) {
    super(context);
    setBackground(null);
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
    this.downsampleFactor = Math.max(1.25f, Math.min(4f, factor));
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
  protected void onDraw(Canvas canvas) {
    if (sIsCapturingBackdrop) return;
    int w = getWidth();
    int h = getHeight();
    if (w <= 0 || h <= 0) return;
    if (clipPath.isEmpty()) rebuildClipPath(w, h);

    if (
      !paused &&
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      backdropRenderer != null &&
      blurRadiusDp > 0.25f &&
      canvas.isHardwareAccelerated()
    ) {
      View rootView = getRootView();
      if (rootView != null && rootView != this) {
        ((BackdropBlurRenderer) backdropRenderer).draw(
          canvas,
          this,
          rootView,
          clipPath,
          w,
          h,
          dpToPx(blurRadiusDp),
          downsampleFactor,
          selfLoc,
          rootLoc
        );
      }
    }

    float radius = resolveCornerRadiusPx(w, h);
    canvas.drawRoundRect(boundsRect, radius, radius, tintPaint);

    if (borderWidthDp > 0f && Color.alpha(borderColor) > 0) {
      float borderRadius = Math.max(0f, radius - borderPaint.getStrokeWidth() * 0.5f);
      canvas.drawRoundRect(borderRect, borderRadius, borderRadius, borderPaint);
    }
  }

  @Override
  protected void dispatchDraw(Canvas canvas) {
    // 捕获背景模糊时跳过自身与子内容，防止自身图标/文字在模糊层中出现重影。
    if (sIsCapturingBackdrop) return;
    super.dispatchDraw(canvas);
  }
}
