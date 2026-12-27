package com.lxnetease.music.mobile.utils;

import android.view.MotionEvent;
import android.view.ViewParent;
import com.facebook.react.uimanager.PixelUtil;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;
import com.facebook.react.views.view.ReactViewGroup;
import com.facebook.react.views.view.ReactViewManager;

// PagerView 的 NestedScrollableHost 一旦拦截就会取消 JS 触摸。仅为可能打开抽屉的
// 起点保留事件，判明是左滑后立即交回 ViewPager2，纵向滚动仍由页内列表处理。
public class HomePagerPageManager extends ReactViewManager {
  @Override
  public String getName() {
    return "TYHomePagerPage";
  }

  @Override
  public ReactViewGroup createViewInstance(ThemedReactContext context) {
    return new Page(context);
  }

  @ReactProp(name = "drawerRegion")
  public void setDrawerRegion(ReactViewGroup view, float width) {
    ((Page) view).region = PixelUtil.toPixelFromDIP(width);
  }

  private static final class Page extends ReactViewGroup {
    // 与 homeGesture.ts 的起手距离及方向判定一致。
    private final float slop = PixelUtil.toPixelFromDIP(8);
    private float region;
    private float startX;
    private float startY;
    private boolean deciding;
    private boolean drawerDrag;

    Page(ThemedReactContext context) {
      super(context);
    }

    @Override
    public boolean onInterceptTouchEvent(MotionEvent event) {
      // 取消子列表的触摸序列，保留 RootView 向 JS 分发的同一串事件。
      return drawerDrag || super.onInterceptTouchEvent(event);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
      int action = event.getActionMasked();
      ViewParent parent = getParent();
      if (action == MotionEvent.ACTION_DOWN) {
        startX = event.getRawX();
        startY = event.getRawY();
        drawerDrag = false;
        deciding = region < 0 || (region > 0 && event.getX() <= region);
        if (deciding && parent != null) parent.requestDisallowInterceptTouchEvent(true);
      } else if (deciding && action == MotionEvent.ACTION_MOVE) {
        float dx = event.getRawX() - startX;
        float dy = Math.abs(event.getRawY() - startY);
        if (event.getPointerCount() == 1 && dx >= slop && dx >= dy * 1.15f) {
          drawerDrag = true;
          deciding = false;
        } else if (-dx >= slop && -dx > dy) {
          deciding = false;
          if (parent != null) parent.requestDisallowInterceptTouchEvent(false);
        } else if (dy >= slop && dy >= Math.abs(dx)) {
          deciding = false;
        }
      } else if (
        action == MotionEvent.ACTION_POINTER_DOWN ||
        action == MotionEvent.ACTION_UP ||
        action == MotionEvent.ACTION_CANCEL
      ) {
        deciding = false;
        drawerDrag = false;
      }
      boolean handled = super.dispatchTouchEvent(event);
      // 子控件收到 CANCEL 后可能释放父级拦截，右滑期间不可再交给 PagerView。
      if (drawerDrag && parent != null) parent.requestDisallowInterceptTouchEvent(true);
      return handled;
    }
  }
}
