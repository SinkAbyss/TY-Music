package com.lxnetease.music.mobile.utils;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.uimanager.PointerEvents;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.ViewGroupManager;
import com.facebook.react.uimanager.ViewProps;
import com.facebook.react.uimanager.annotations.ReactProp;

public class OpticalBlurViewManager extends ViewGroupManager<OpticalBlurView> {
  public static final String REACT_CLASS = "TYOpticalBlurView";

  @NonNull
  @Override
  public String getName() {
    return REACT_CLASS;
  }

  @NonNull
  @Override
  protected OpticalBlurView createViewInstance(@NonNull ThemedReactContext reactContext) {
    return new OpticalBlurView(reactContext);
  }

  @ReactProp(name = "blurRadius", defaultFloat = 0f)
  public void setBlurRadius(OpticalBlurView view, float radius) {
    view.setBlurRadius(radius);
  }

  @ReactProp(name = ViewProps.POINTER_EVENTS)
  public void setPointerEvents(OpticalBlurView view, @Nullable String pointerEventsStr) {
    try {
      view.setCustomPointerEvents(PointerEvents.parsePointerEvents(pointerEventsStr));
    } catch (Throwable ignored) {
      view.setCustomPointerEvents(PointerEvents.AUTO);
    }
  }
}
