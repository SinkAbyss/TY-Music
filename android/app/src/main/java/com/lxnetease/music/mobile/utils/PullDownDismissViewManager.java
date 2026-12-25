package com.lxnetease.music.mobile.utils;

import androidx.annotation.NonNull;

import com.facebook.react.common.MapBuilder;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.ViewGroupManager;
import com.facebook.react.uimanager.annotations.ReactProp;

import java.util.Map;

public class PullDownDismissViewManager extends ViewGroupManager<PullDownDismissView> {
  @NonNull
  @Override
  public String getName() {
    return "TYPullDownDismissView";
  }

  @NonNull
  @Override
  protected PullDownDismissView createViewInstance(@NonNull ThemedReactContext context) {
    return new PullDownDismissView(context);
  }

  @ReactProp(name = "enabled", defaultBoolean = true)
  public void setEnabled(PullDownDismissView view, boolean enabled) {
    view.setEnabled(enabled);
  }

  @Override
  public Map<String, Object> getExportedCustomDirectEventTypeConstants() {
    return MapBuilder.of(
      "topPullStart", MapBuilder.of("registrationName", "onPullStart"),
      "topPullMove", MapBuilder.of("registrationName", "onPullMove"),
      "topPullEnd", MapBuilder.of("registrationName", "onPullEnd"),
      "topPullCancel", MapBuilder.of("registrationName", "onPullCancel")
    );
  }
}
