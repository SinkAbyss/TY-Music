package com.lxnetease.music.mobile.utils;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.uimanager.PointerEvents;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.ViewGroupManager;
import com.facebook.react.uimanager.ViewProps;
import com.facebook.react.uimanager.annotations.ReactProp;

public class MorphClipViewManager extends ViewGroupManager<MorphClipView> {
  public static final String REACT_CLASS = "TYMorphClipView";

  @NonNull
  @Override
  public String getName() {
    return REACT_CLASS;
  }

  @NonNull
  @Override
  protected MorphClipView createViewInstance(@NonNull ThemedReactContext reactContext) {
    return new MorphClipView(reactContext);
  }

  @ReactProp(name = "morphProgress", defaultFloat = 0f)
  public void setMorphProgress(MorphClipView view, float progress) {
    view.setMorphProgress(progress);
  }

  @ReactProp(name = "collapsedMarginH", defaultFloat = 14f)
  public void setCollapsedMarginH(MorphClipView view, float dp) {
    view.setCollapsedMarginH(dp);
  }

  @ReactProp(name = "collapsedBottom", defaultFloat = 14f)
  public void setCollapsedBottom(MorphClipView view, float dp) {
    view.setCollapsedBottom(dp);
  }

  @ReactProp(name = "collapsedHeight", defaultFloat = 58f)
  public void setCollapsedHeight(MorphClipView view, float dp) {
    view.setCollapsedHeight(dp);
  }

  @ReactProp(name = "collapsedRadius", defaultFloat = 29f)
  public void setCollapsedRadius(MorphClipView view, float dp) {
    view.setCollapsedRadius(dp);
  }

  @ReactProp(name = ViewProps.POINTER_EVENTS)
  public void setPointerEvents(MorphClipView view, @Nullable String pointerEventsStr) {
    try {
      view.setCustomPointerEvents(PointerEvents.parsePointerEvents(pointerEventsStr));
    } catch (Throwable ignored) {
      view.setCustomPointerEvents(PointerEvents.AUTO);
    }
  }
}
