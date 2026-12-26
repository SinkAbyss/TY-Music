package com.lxnetease.music.mobile.utils;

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

  @ReactProp(name = "surfaceMaterial")
  public void setSurfaceMaterial(FrostedGlassView view, @Nullable String material) {
    view.setSurfaceMaterial(material);
  }

  @ReactProp(name = "headerBackdrop")
  public void setHeaderBackdrop(FrostedGlassView view, @Nullable String mode) {
    view.setHeaderBackdrop(mode);
  }

  @ReactProp(name = "blurRadius", defaultFloat = 2.5f)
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
    view.setTintColor(color);
  }

  @ReactProp(name = "borderColor", customType = "Color")
  public void setBorderColor(FrostedGlassView view, @Nullable Integer color) {
    view.setBorderColor(color);
  }

  @ReactProp(name = "highlightIntensity", defaultFloat = Float.NaN)
  public void setHighlightIntensity(FrostedGlassView view, float intensity) {
    view.setHighlightIntensity(intensity);
  }

  @ReactProp(name = "isDark", defaultBoolean = false)
  public void setIsDark(FrostedGlassView view, boolean isDark) {
    view.setIsDark(isDark);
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
