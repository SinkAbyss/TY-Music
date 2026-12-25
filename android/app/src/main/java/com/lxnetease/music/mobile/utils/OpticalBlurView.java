package com.lxnetease.music.mobile.utils;

import android.content.Context;
import android.graphics.RenderEffect;
import android.graphics.Shader;
import android.os.Build;
import android.util.TypedValue;
import android.view.MotionEvent;
import android.view.View;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;

import com.facebook.react.uimanager.PointerEvents;
import com.facebook.react.views.view.ReactViewGroup;

/**
 * Android 12+ (API 31+) 原生逐行光学高斯模糊容器（RenderEffect.createBlurEffect）。
 * 继承 ReactViewGroup 保留 Yoga Flex 布局；专用于歌词页景深虚化：
 * 当前行 blurRadius=0 零开销锐利显示，远离行按距逐级真实光学模糊。
 */
public class OpticalBlurView extends ReactViewGroup {
  private float blurRadiusDp = 0f;
  private PointerEvents customPointerEvents = PointerEvents.AUTO;

  public OpticalBlurView(@NonNull Context context) {
    super(context);
    setClipChildren(false);
    setClipToPadding(false);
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
    float clamped = Math.max(0f, Math.min(24f, dp));
    if (Math.abs(this.blurRadiusDp - clamped) < 0.05f) return;
    this.blurRadiusDp = clamped;
    applyEffect();
  }

  private void applyEffect() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
    float px = TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      blurRadiusDp,
      getResources().getDisplayMetrics()
    );
    Api31Helper.applyBlur(this, px);
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private static final class Api31Helper {
    static void applyBlur(View view, float radiusPx) {
      try {
        if (radiusPx <= 0.15f) {
          view.setRenderEffect(null);
        } else {
          view.setRenderEffect(
            RenderEffect.createBlurEffect(radiusPx, radiusPx, Shader.TileMode.DECAL)
          );
        }
      } catch (Throwable ignored) {}
    }
  }
}
