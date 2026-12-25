package com.lxnetease.music.mobile.utils;

import android.graphics.Color;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;

public class FlowBackgroundViewManager extends SimpleViewManager<FlowBackgroundView> {
  public static final String REACT_CLASS = "TYFlowBackgroundView";

  @NonNull
  @Override
  public String getName() {
    return REACT_CLASS;
  }

  @NonNull
  @Override
  protected FlowBackgroundView createViewInstance(@NonNull ThemedReactContext reactContext) {
    return new FlowBackgroundView(reactContext);
  }

  @ReactProp(name = "colors")
  public void setColors(FlowBackgroundView view, @Nullable ReadableArray colors) {
    if (colors == null || colors.size() < 4) return;
    int[] parsed = new int[4];
    for (int i = 0; i < 4; i++) {
      try {
        String hex = colors.getString(i);
        parsed[i] = Color.parseColor(hex);
      } catch (Throwable ignored) {
        parsed[i] = Color.parseColor("#1E6F9F");
      }
    }
    view.setColors(parsed);
  }

  @ReactProp(name = "paused", defaultBoolean = false)
  public void setPaused(FlowBackgroundView view, boolean paused) {
    view.setPaused(paused);
  }

  @ReactProp(name = "isLight", defaultBoolean = false)
  public void setIsLight(FlowBackgroundView view, boolean isLight) {
    view.setIsLight(isLight);
  }
}
