package com.lxnetease.music.mobile.utils;

import android.content.Context;
import android.graphics.Outline;
import android.graphics.Rect;
import android.graphics.RectF;
import android.util.TypedValue;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewOutlineProvider;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.uimanager.PointerEvents;
import com.facebook.react.views.view.ReactViewGroup;

/**
 * 120fps 纯原生 GPU 形态变形裁剪容器（MiniPlayer 胶囊 <-> 全屏播放页）。
 *
 * 特点：
 * 1. 继承 ReactViewGroup 保留 Yoga 布局且绝不触发重排，绝不调用 setBackground(Drawable)。
 * 2. 直接由 React Native NativeAnimated 线程驱动 morphProgress (0..1)，每帧仅更新 ViewOutlineProvider
 *    硬件圆角矩形轮廓，无 Bitmap、无 RenderNode 嵌套、无 JS 桥延迟。
 * 3. 同时覆写 getHitSlopRect()（配合 setClipChildren(true) 给 RN TouchTargetHelper 做严格裁切）与
 *    dispatchTouchEvent()（原生触摸过滤），确保收起及半展开态下轮廓外触摸 100% 一致穿透到底层首页。
 */
public class MorphClipView extends ReactViewGroup {
  private float morphProgress = 0f;
  private float collapsedMarginHDp = 14f;
  private float collapsedBottomDp = 14f;
  private float collapsedHeightDp = 58f;
  private float collapsedRadiusDp = 29f;

  private final RectF currentRect = new RectF();
  private final Rect clipHitSlopRect = new Rect();
  private float currentRadiusPx = 0f;
  private PointerEvents customPointerEvents = PointerEvents.AUTO;

  public MorphClipView(@NonNull Context context) {
    super(context);
    setClipChildren(true);
    setOutlineProvider(new ViewOutlineProvider() {
      @Override
      public void getOutline(View view, Outline outline) {
        int w = view.getWidth();
        int h = view.getHeight();
        if (w <= 0 || h <= 0) return;
        computeOutlineRect(w, h);
        if (morphProgress >= 0.998f) {
          outline.setRect(0, 0, w, h);
          return;
        }
        int l = Math.max(0, Math.round(currentRect.left));
        int t = Math.max(0, Math.round(currentRect.top));
        int r = Math.min(w, Math.max(l + 1, Math.round(currentRect.right)));
        int b = Math.min(h, Math.max(t + 1, Math.round(currentRect.bottom)));
        float maxR = Math.min(r - l, b - t) * 0.5f;
        outline.setRoundRect(l, t, r, b, Math.max(0f, Math.min(currentRadiusPx, maxR)));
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

  private void computeOutlineRect(int w, int h) {
    float p = Float.isFinite(morphProgress) ? Math.max(0f, Math.min(1f, morphProgress)) : 0f;
    if (p >= 0.998f) {
      currentRect.set(0f, 0f, (float) w, (float) h);
      currentRadiusPx = 0f;
      return;
    }

    float marginHPx = dpToPx(collapsedMarginHDp);
    float bottomPx = dpToPx(collapsedBottomDp);
    float heightPx = dpToPx(collapsedHeightDp);
    float radiusPx = dpToPx(collapsedRadiusDp);

    // 对齐椒盐实拍几何：中段保持轻盈左右边距，接近顶部 72%..100% 平滑吃满屏幕宽度
    float hFactor = p < 0.72f
      ? 1f - 0.22f * (p / 0.72f)
      : 0.78f * (1f - (p - 0.72f) / 0.28f);
    float marginH = marginHPx * Math.max(0f, Math.min(1f, hFactor));
    float marginBottom = bottomPx * (1f - p);
    float collapsedTop = Math.max(0f, h - bottomPx - heightPx);
    float top = collapsedTop * (1f - p);
    float bottom = Math.max(top + 1f, h - marginBottom);

    // 0..85% 保持优雅大圆角，85%..100% 平滑过渡为 0 贴合屏幕边缘
    float rFactor = p <= 0.85f ? 1f : (1f - p) / 0.15f;
    currentRect.set(marginH, top, Math.max(marginH + 1f, w - marginH), bottom);
    currentRadiusPx = radiusPx * Math.max(0f, Math.min(1f, rFactor));
  }

  private void refreshOutline() {
    int w = getWidth();
    int h = getHeight();
    if (w > 0 && h > 0) {
      computeOutlineRect(w, h);
    }
    invalidateOutline();
    invalidate();
  }

  public void setMorphProgress(float progress) {
    if (!Float.isFinite(progress)) return;
    float clamped = Math.max(0f, Math.min(1f, progress));
    if (this.morphProgress == clamped) return;
    if (clamped != 0f && clamped != 1f && Math.abs(this.morphProgress - clamped) < 0.0005f) return;
    this.morphProgress = clamped;
    refreshOutline();
  }

  public void setCollapsedMarginH(float dp) {
    if (!Float.isFinite(dp)) return;
    this.collapsedMarginHDp = Math.max(0f, dp);
    refreshOutline();
  }

  public void setCollapsedBottom(float dp) {
    if (!Float.isFinite(dp)) return;
    this.collapsedBottomDp = Math.max(0f, dp);
    refreshOutline();
  }

  public void setCollapsedHeight(float dp) {
    if (!Float.isFinite(dp)) return;
    this.collapsedHeightDp = Math.max(1f, dp);
    refreshOutline();
  }

  public void setCollapsedRadius(float dp) {
    if (!Float.isFinite(dp)) return;
    this.collapsedRadiusDp = Math.max(0f, dp);
    refreshOutline();
  }

  public void setCustomPointerEvents(@Nullable PointerEvents pointerEvents) {
    this.customPointerEvents = pointerEvents != null ? pointerEvents : PointerEvents.AUTO;
  }

  @Override
  public PointerEvents getPointerEvents() {
    return customPointerEvents;
  }

  @Override
  @Nullable
  public Rect getHitSlopRect() {
    int w = getWidth();
    int h = getHeight();
    if (w <= 0 || h <= 0 || morphProgress >= 0.998f) {
      return null;
    }
    computeOutlineRect(w, h);
    int l = Math.max(0, Math.round(currentRect.left));
    int t = Math.max(0, Math.round(currentRect.top));
    int r = Math.min(w, Math.max(l + 1, Math.round(currentRect.right)));
    int b = Math.min(h, Math.max(t + 1, Math.round(currentRect.bottom)));
    // TouchTargetHelper 判定：x >= -left && x < w + right && y >= -top && y < h + bottom
    // 结合 setClipChildren(true)，使轮廓外的 JS 触摸命中与 dispatchTouchEvent 100% 统一穿透
    clipHitSlopRect.set(-l, -t, -(w - r), -(h - b));
    return clipHitSlopRect;
  }

  @Override
  protected void onSizeChanged(int w, int h, int oldw, int oldh) {
    super.onSizeChanged(w, h, oldw, oldh);
    refreshOutline();
  }

  @Override
  public boolean dispatchTouchEvent(MotionEvent ev) {
    if (ev.getActionMasked() == MotionEvent.ACTION_DOWN) {
      int w = getWidth();
      int h = getHeight();
      if (w > 0 && h > 0) {
        computeOutlineRect(w, h);
        float x = ev.getX();
        float y = ev.getY();
        // 胶囊收起或半展开态时，裁剪轮廓之外的触摸事件直接穿透给底层首页
        if (
          x < currentRect.left ||
          x > currentRect.right ||
          y < currentRect.top ||
          y > currentRect.bottom
        ) {
          return false;
        }
      }
    }
    return super.dispatchTouchEvent(ev);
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
}
