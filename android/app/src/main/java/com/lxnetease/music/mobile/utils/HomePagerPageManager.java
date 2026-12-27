package com.lxnetease.music.mobile.utils;

import android.view.MotionEvent;
import android.view.ViewConfiguration;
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
    private final int slop;
    private float region;
    private float startX;
    private float startY;
    private boolean deciding;

    Page(ThemedReactContext context) {
      super(context);
      slop = ViewConfiguration.get(context).getScaledTouchSlop();
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
      int action = event.getActionMasked();
      ViewParent parent = getParent();
      if (action == MotionEvent.ACTION_DOWN) {
        startX = event.getX();
        startY = event.getY();
        deciding = region < 0 || (region > 0 && startX <= region);
        if (deciding && parent != null) parent.requestDisallowInterceptTouchEvent(true);
      } else if (deciding && action == MotionEvent.ACTION_MOVE) {
        float dx = event.getX() - startX;
        float dy = event.getY() - startY;
        if (Math.abs(dx) > slop || Math.abs(dy) > slop) {
          deciding = false;
          if (dx < 0 && -dx > Math.abs(dy) && parent != null) {
            parent.requestDisallowInterceptTouchEvent(false);
          }
        }
      } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
        deciding = false;
      }
      return super.dispatchTouchEvent(event);
    }
  }
}
