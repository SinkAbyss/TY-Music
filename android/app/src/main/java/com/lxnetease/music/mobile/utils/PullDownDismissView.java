package com.lxnetease.music.mobile.utils;

import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.widget.ScrollView;

import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.events.NativeGestureUtil;
import com.facebook.react.uimanager.events.RCTEventEmitter;
import com.facebook.react.views.view.ReactViewGroup;

public class PullDownDismissView extends ReactViewGroup {
  private final int touchSlop;
  private final float density;
  private float downX, downY;
  private float localX, localY;
  private VelocityTracker velocity;
  private boolean pulling;

  public PullDownDismissView(ThemedReactContext context) {
    super(context);
    touchSlop = ViewConfiguration.get(context).getScaledTouchSlop();
    density = getResources().getDisplayMetrics().density;
  }

  // 只检查按下位置下方的滚动容器，列表滚动后抓手和标题仍可下拉。
  private static boolean canScrollUp(View view, float x, float y) {
    if (view.getVisibility() != VISIBLE) return false;
    if (view instanceof SwipeRefreshLayout && view.isEnabled()) return true;
    if (view.canScrollVertically(-1)) return true;
    // ReactScrollView 之下只有歌曲行，无需遍历整份列表。
    if (view instanceof ScrollView || !(view instanceof ViewGroup)) return false;
    ViewGroup group = (ViewGroup) view;
    for (int i = 0; i < group.getChildCount(); i++) {
      View child = group.getChildAt(i);
      float cx = x + group.getScrollX() - child.getX();
      float cy = y + group.getScrollY() - child.getY();
      if (cx >= 0 && cy >= 0 && cx < child.getWidth() && cy < child.getHeight()
          && canScrollUp(child, cx, cy)) return true;
    }
    return false;
  }

  private void track(MotionEvent event) {
    // 容器随手指平移，位移和速度都使用屏幕坐标。
    MotionEvent sample = MotionEvent.obtain(event);
    sample.setLocation(event.getRawX(), event.getRawY());
    velocity.addMovement(sample);
    sample.recycle();
  }

  @Override
  public boolean onInterceptTouchEvent(MotionEvent event) {
    int action = event.getActionMasked();
    if (action == MotionEvent.ACTION_DOWN) {
      resetPull();
      localX = event.getX();
      localY = event.getY();
      if (isEnabled() && !canScrollUp(this, localX, localY)) {
        downX = event.getRawX();
        downY = event.getRawY();
        velocity = VelocityTracker.obtain();
        track(event);
      }
    } else if (velocity != null) {
      if (!isEnabled() || event.getPointerCount() != 1 || action != MotionEvent.ACTION_MOVE) {
        resetPull();
      } else {
        float dy = event.getRawY() - downY;
        float dx = event.getRawX() - downX;
        track(event);
        if (dy > touchSlop && dy > Math.abs(dx) * 1.15f && !canScrollUp(this, localX, localY)) {
          pulling = true;
          NativeGestureUtil.notifyNativeGestureStarted(this, event);
          emit("topPullStart", null);
          // 拦截这一帧只会给子视图发送 CANCEL，首段位移在这里派发。
          emit("topPullMove", displacement(event));
          return true;
        }
        if (Math.abs(dy) > touchSlop || Math.abs(dx) > touchSlop) resetPull();
      }
    }
    return super.onInterceptTouchEvent(event);
  }

  @Override
  public boolean onTouchEvent(MotionEvent event) {
    if (!pulling) return super.onTouchEvent(event);
    int action = event.getActionMasked();
    if (!isEnabled() || event.getPointerCount() != 1 || action == MotionEvent.ACTION_CANCEL) {
      emit("topPullCancel", null);
    } else {
      track(event);
      WritableMap data = displacement(event);
      if (action == MotionEvent.ACTION_MOVE) {
        emit("topPullMove", data);
        return true;
      }
      velocity.computeCurrentVelocity(1000);
      data.putDouble("vy", velocity.getYVelocity() / density / 1000f);
      emit("topPullEnd", data);
    }
    NativeGestureUtil.notifyNativeGestureEnded(this, event);
    resetPull();
    return true;
  }

  private WritableMap displacement(MotionEvent event) {
    WritableMap data = Arguments.createMap();
    data.putDouble("dy", (event.getRawY() - downY) / density);
    return data;
  }

  private void emit(String name, WritableMap data) {
    ((ThemedReactContext) getContext()).getJSModule(RCTEventEmitter.class)
      .receiveEvent(getId(), name, data);
  }

  private void resetPull() {
    if (velocity != null) velocity.recycle();
    velocity = null;
    pulling = false;
  }

  @Override
  protected void onDetachedFromWindow() {
    resetPull();
    super.onDetachedFromWindow();
  }
}
