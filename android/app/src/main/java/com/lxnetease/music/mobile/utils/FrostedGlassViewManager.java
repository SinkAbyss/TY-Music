package com.lxnetease.music.mobile.utils;

import android.graphics.Color;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.uimanager.PointerEvents;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.ViewGroupManager;
import com.facebook.react.uimanager.ViewProps;
import com.facebook.react.uimanager.annotations.ReactProp;

public class FrostedGlassViewManager extends ViewGroupManager<FrostedGlassView> {
  public static final String REACT_CLASS = "TYFrostedGlassView";

  @NonNull
  @Override
  public String getName() {
    return REACT_CLASS;
  }

  @NonNull
  @Override
  protected FrostedGlassView createViewInstance(@NonNull ThemedReactContext reactContext) {
    return new FrostedGlassView(reactContext);
  }

  @ReactProp(name = "blurRadius", defaultFloat = 18f)
  public void setBlurRadius(FrostedGlassView view, float radius) {
    view.setBlurRadius(radius);
  }

  @ReactProp(name = "cornerRadius", defaultFloat = 20f)
  public void setCornerRadius(FrostedGlassView view, float radius) {
    view.setCornerRadius(radius);
  }

  @ReactProp(name = "borderWidth", defaultFloat = 1f)
  public void setBorderWidth(FrostedGlassView view, float width) {
    view.setBorderWidth(width);
  }

  @ReactProp(name = "downsampleFactor", defaultFloat = 6f)
  public void setDownsampleFactor(FrostedGlassView view, float factor) {
    view.setDownsampleFactor(factor);
  }

  @ReactProp(name = "tintColor", customType = "Color")
  public void setTintColor(FrostedGlassView view, @Nullable Integer color) {
    if (color != null) {
      view.setTintColor(color);
    } else {
      view.setTintColor(Color.argb(176, 255, 255, 255));
    }
  }

  @ReactProp(name = "borderColor", customType = "Color")
  public void setBorderColor(FrostedGlassView view, @Nullable Integer color) {
    if (color != null) {
      view.setBorderColor(color);
    } else {
      view.setBorderColor(Color.TRANSPARENT);
    }
  }

  @ReactProp(name = "paused", defaultBoolean = false)
  public void setPaused(FrostedGlassView view, boolean paused) {
    view.setPaused(paused);
  }

  @ReactProp(name = ViewProps.POINTER_EVENTS)
  public void setPointerEvents(FrostedGlassView view, @Nullable String pointerEventsStr) {
    try {
      view.setCustomPointerEvents(PointerEvents.parsePointerEvents(pointerEventsStr));
    } catch (Throwable ignored) {
      view.setCustomPointerEvents(PointerEvents.AUTO);
    }
  }
}
