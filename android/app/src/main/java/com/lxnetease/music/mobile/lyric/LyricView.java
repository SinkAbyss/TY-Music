package com.lxnetease.music.mobile.lyric;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.util.Log;
import android.view.Display;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.OrientationEventListener;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.WritableMap;

import java.util.ArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.lxnetease.music.mobile.R;

public class LyricView implements View.OnTouchListener {
  LyricSwitchView textView = null;
  WindowManager windowManager = null;
  WindowManager.LayoutParams layoutParams = null;
  private ImageView lockIcon = null;
  private WindowManager.LayoutParams lockIconParams = null;
  private Handler lockIconHandler = new Handler();
  private Runnable hideLockIconRunnable = this::hideLockIcon;
  final private ReactApplicationContext reactContext;
  final private LyricEvent lyricEvent;

  // private int winWidth = 0;

  private float lastX; //上一次位置的X.Y坐标
  private float lastY;
  private float nowX;  //当前移动位置的X.Y坐标
  private float nowY;
  private float tranX; //悬浮窗移动位置的相对值
  private float tranY;
  private float prevViewPercentageX = 0;
  private float prevViewPercentageY = 0;
  private float widthPercentage = 1f;

  private float preY = 0;
  // private static boolean isVibrated = false;

  private boolean isLock = false;
  private boolean isSingleLine = false;
  private boolean isShowToggleAnima = false;
  private boolean isMoved = false; // Track if finger moved (to distinguish tap from drag)
  private String unplayColor = "rgba(255, 255, 255, 1)";
  private String playedColor = "rgba(7, 197, 86, 1)";
  private String shadowColor = "rgba(0, 0, 0, 0.15)";
  // private String lastText = "LX-N Music ^-^";
  private String textX = "LEFT";
  private String textY = "TOP";
  private float alpha = 1f;
  private float textSize = 18f;
  private int maxWidth = 0;
  private int maxHeight = 0;

  private int maxLineNum = 5;
  // private float lineHeight = 1;
  private Bundle statusBar;
  private String currentLyric = "";
  private ArrayList<String> currentExtendedLyrics = new ArrayList<>();

  private int mLastRotation;
  private OrientationEventListener orientationEventListener = null;

  final Handler fixViewPositionHandler;
  final Runnable fixViewPositionRunnable = this::updateViewPosition;

  LyricView(ReactApplicationContext reactContext, LyricEvent lyricEvent) {
    this.reactContext = reactContext;
    this.lyricEvent = lyricEvent;
    fixViewPositionHandler = new Handler();
  }

  private void listenOrientationEvent() {
    if (orientationEventListener == null) {
      orientationEventListener = new OrientationEventListener(reactContext, SensorManager.SENSOR_DELAY_NORMAL) {
        @Override
        public void onOrientationChanged(int orientation) {
          Display display = windowManager.getDefaultDisplay();
          int rotation = display.getRotation();
          if(rotation != mLastRotation){
            //rotation changed
            // if (rotation == Surface.ROTATION_90){} // check rotations here
            // if (rotation == Surface.ROTATION_270){} //
            // Log.d("Lyric", "rotation: " + rotation);
            fixViewPositionHandler.postDelayed(fixViewPositionRunnable, 300);
          }
          mLastRotation = rotation;
        }
      };
    }
    // Log.d("Lyric", "orientationEventListener: " + orientationEventListener.canDetectOrientation());
    if (orientationEventListener.canDetectOrientation()) {
      orientationEventListener.enable();
    }
  }
  private void removeOrientationEvent() {
    if (orientationEventListener == null) return;
    orientationEventListener.disable();
    // orientationEventListener = null;
  }

  private void createLockIcon() {
    if (lockIcon != null) {
      hideLockIcon();
      lockIcon = null;
    }
    lockIcon = new ImageView(reactContext);
    // Note: Since this view uses FLAG_NOT_TOUCHABLE when locked (to allow penetration),
    // this method is only reachable from onTouch while the view is currently UNLOCKED.
    // Thus, we only need the logic to show the "Lock" button.
    lockIcon.setImageResource(R.drawable.ic_lock_outline);
    lockIcon.setOnClickListener(v -> {
      lockView();
      sendLockEvent(true);
    });
    lockIcon.setBackgroundResource(R.drawable.rounded_corner);
    lockIcon.setPadding(10, 10, 10, 10);
    lockIcon.setAlpha(0.6f);
    lockIcon.setVisibility(View.GONE);

    lockIconParams = new WindowManager.LayoutParams();
    lockIconParams.type = layoutParams.type;
    lockIconParams.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
    lockIconParams.format = PixelFormat.TRANSPARENT;
    lockIconParams.gravity = Gravity.TOP | Gravity.START;
    float density = reactContext.getResources().getDisplayMetrics().density;
    int size = (int) (32 * density);
    lockIconParams.width = size;
    lockIconParams.height = size;
  }

  private void showLockIcon() {
    if (lockIcon == null) return;
    lockIconHandler.removeCallbacks(hideLockIconRunnable);
    float density = reactContext.getResources().getDisplayMetrics().density;
    int size = (int) (32 * density);
    lockIconParams.x = layoutParams.x + (layoutParams.width / 2) - (size / 2);
    lockIconParams.y = Math.max(0, layoutParams.y - size - (int)(10 * density));
    
    if (lockIcon.getParent() == null) {
        windowManager.addView(lockIcon, lockIconParams);
    } else {
        windowManager.updateViewLayout(lockIcon, lockIconParams);
    }
    lockIcon.setVisibility(View.VISIBLE);
    lockIconHandler.postDelayed(hideLockIconRunnable, 1200);
  }

  private void hideLockIcon() {
    if (lockIcon != null && lockIcon.getParent() != null) {
      lockIcon.setVisibility(View.GONE);
      windowManager.removeView(lockIcon);
    }
  }

  private int getLayoutParamsFlags() {
    int flag = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE |
      WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL |
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN |
      WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;

    if (isSingleLine || isLock) {
      flag |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
    }

    return flag;
  }

  private void updateWH() {
    Display display = windowManager.getDefaultDisplay();
    Point size = new Point();
    display.getRealSize(size);
    maxWidth = size.x;
    maxHeight = size.y;
  }

  private void setLayoutParamsHeight() {
    if (textView == null) return;
    int height = textView.getPaint().getFontMetricsInt(null) * maxLineNum;
    if (height > maxHeight - 100) height = maxHeight - 100;
    layoutParams.height = height;
    textView.setHeight(height);
  }

  private void fixViewPosition() {
    int maxX = maxWidth - layoutParams.width;
    int x = (int)(maxWidth * prevViewPercentageX);
    if (x < 0) x = 0;
    else if (x > maxX) x = maxX;
    if (layoutParams.x != x) layoutParams.x = x;

    setLayoutParamsHeight();

    int maxY = maxHeight - layoutParams.height;
    int y = (int)(maxHeight * prevViewPercentageY);
    if (y < 0) y = 0;
    else if (y > maxY) y = maxY;
    if (layoutParams.y != y) layoutParams.y = y;
  }

  private void updateViewPosition() {
    if (textView == null) return;
    updateWH();
    applyLayout();
    windowManager.updateViewLayout(textView, layoutParams);
  }

  private void applyLayout() {
    if (isSingleLine) {
      float density = reactContext.getResources().getDisplayMetrics().density;
      float stroke = (float) statusBar.getDouble("strokeDp") * density;
      int width = Math.round((float) statusBar.getDouble("widthDp") * density);
      layoutParams.width = Math.max(1, Math.min(maxWidth, width));
      int inset = (int) Math.ceil(stroke / 2);
      Paint.FontMetricsInt metrics = textView.getPaint().getFontMetricsInt();
      layoutParams.height = metrics.bottom - metrics.top + 2 * inset;
      int available = maxWidth - layoutParams.width;
      int x = Math.round(available * (float) statusBar.getDouble("xPercent") / 100);
      int y = (int) statusBar.getDouble("yPx");
      layoutParams.x = Math.max(0, Math.min(available, x));
      layoutParams.y = Math.max(0, Math.min(maxHeight - layoutParams.height, y));
      avoidCutout(Math.round(4 * density));
      textView.setHeight(layoutParams.height);
    } else {
      layoutParams.width = (int) (maxWidth * widthPercentage);
      fixViewPosition();
    }
    textView.setWidth(layoutParams.width);
  }

  // 只在实际碰到挖孔时挪动窗口。两侧都放不下就下移，保留用户选择的宽度和偏移。
  private void avoidCutout(int gap) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
    DisplayCutout cutout = windowManager.getDefaultDisplay().getCutout();
    if (cutout == null) return;
    int width = layoutParams.width;
    for (Rect hole : cutout.getBoundingRects()) {
      int x = layoutParams.x;
      int y = layoutParams.y;
      if (y >= hole.bottom + gap || y + layoutParams.height <= hole.top - gap ||
          x >= hole.right + gap || x + width <= hole.left - gap) continue;
      int left = hole.left - gap - width;
      int right = hole.right + gap;
      boolean fitsRight = right + width <= maxWidth;
      if (left >= 0 && (!fitsRight || x - left <= right - x)) {
        layoutParams.x = left;
      } else if (fitsRight) {
        layoutParams.x = right;
      } else {
        layoutParams.y = Math.min(maxHeight - layoutParams.height, hole.bottom + gap);
      }
    }
  }

  public void sendPositionEvent(float x, float y) {
    WritableMap params = Arguments.createMap();
    params.putDouble("x", x);
    params.putDouble("y", y);
    lyricEvent.sendEvent(lyricEvent.SET_VIEW_POSITION, params);
  }

  public void sendLockEvent(boolean isLock) {
    WritableMap params = Arguments.createMap();
    params.putBoolean("isLock", isLock);
    lyricEvent.sendEvent(lyricEvent.SET_VIEW_LOCK, params);
  }

  public void configure(Bundle options) {
    statusBar = options.getBundle("statusBar");
    isLock = options.getBoolean("isLock", isLock);
    isSingleLine = options.getBoolean("isSingleLine", isSingleLine);
    isShowToggleAnima = options.getBoolean("isShowToggleAnima", isShowToggleAnima);
    unplayColor = options.getString("unplayColor", unplayColor);
    playedColor = options.getString("playedColor", playedColor);
    shadowColor = options.getString("shadowColor", shadowColor);
    prevViewPercentageX = (float) options.getDouble("lyricViewX", 0f) / 100f;
    prevViewPercentageY = (float) options.getDouble("lyricViewY", 0f) / 100f;
    textX = options.getString("textX", textX);
    textY = options.getString("textY", textY);
    alpha = (float) options.getDouble("alpha", alpha);
    textSize = (float) options.getDouble("textSize", textSize);
    widthPercentage = (float) options.getDouble("width", 100) / 100f;
    maxLineNum = (int) options.getDouble("maxLineNum", maxLineNum);
  }

  public static int parseColor(String input) {
    if (input == null) return Color.BLACK;
    if (input.matches("#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})")) return Color.parseColor(input);
    Pattern c = Pattern.compile("rgba? *\\( *(\\d+), *(\\d+), *(\\d+)(?:, *([\\d.]+))? *\\)");
    Matcher m = c.matcher(input);
    if (m.matches()) {
      int red = Integer.parseInt(m.group(1));
      int green = Integer.parseInt(m.group(2));
      int blue = Integer.parseInt(m.group(3));
      float a = 1;
      if (m.group(4) != null) a = Float.parseFloat(m.group(4));
      return Color.argb((int) (a * 255), red, green, blue);
    }
    return Color.parseColor("#000000");
  }

  private void applyStatusBarStyle() {
    float density = reactContext.getResources().getDisplayMetrics().density;
    textView.setTextSize((float) statusBar.getDouble("fontSize"));
    textView.setTextColor(parseColor(statusBar.getString("textColor")));
    textView.setStroke((float) statusBar.getDouble("strokeDp") * density,
      parseColor(statusBar.getString("strokeColor")));
    String align = statusBar.getString("align");
    int horizontal = "left".equals(align) ? Gravity.LEFT :
      "right".equals(align) ? Gravity.RIGHT : Gravity.CENTER_HORIZONTAL;
    textView.setGravity(horizontal | Gravity.CENTER_VERTICAL);
  }

  public void setStatusBarOptions(Bundle options) {
    statusBar = options;
    if (!isSingleLine || textView == null) return;
    applyStatusBarStyle();
    updateViewPosition();
  }

  private void showLyricView() {
    if (windowManager == null) {
      windowManager = (WindowManager) reactContext.getSystemService(Context.WINDOW_SERVICE);
    }
    layoutParams = new WindowManager.LayoutParams();
    layoutParams.type = Build.VERSION.SDK_INT < Build.VERSION_CODES.O ?
      WindowManager.LayoutParams.TYPE_SYSTEM_ALERT :
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
    layoutParams.format = PixelFormat.TRANSLUCENT;
    layoutParams.flags = getLayoutParamsFlags();
    layoutParams.gravity = Gravity.TOP | Gravity.LEFT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && (isLock || isSingleLine)) {
      layoutParams.alpha = 0.8f;
    }
    textView = new LyricSwitchView(reactContext, isSingleLine, isShowToggleAnima);
    if (isSingleLine) {
      // 普通悬浮窗在系统状态栏下层，申请使用屏幕坐标，实际位置仍由系统决定。
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        layoutParams.setFitInsetsTypes(0);
        layoutParams.layoutInDisplayCutoutMode =
          WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
      }
      applyStatusBarStyle();
    } else {
      textView.setTextColor(parseColor(playedColor));
      textView.setShadowColor(parseColor(shadowColor));
      textView.setAlpha(alpha);
      textView.setTextSize(textSize);
      textView.setMaxLines(maxLineNum);
      applyTextGravity();
      textView.setOnTouchListener(this);
      if (!isLock) textView.setBackgroundResource(R.drawable.rounded_corner);
    }
    updateWH();
    applyLayout();
    textView.setCurrentText(getDisplayText());
    try {
      windowManager.addView(textView, layoutParams);
      listenOrientationEvent();
    } catch (WindowManager.BadTokenException | SecurityException error) {
      // 暂停期间可能失去悬浮窗权限。
      textView = null;
      Log.w("Lyric", "Cannot show lyrics overlay", error);
    }
  }

  private String getDisplayText() {
    if (isSingleLine || currentExtendedLyrics.isEmpty() || maxLineNum <= 1) return currentLyric;
    StringBuilder text = new StringBuilder(currentLyric);
    int remaining = maxLineNum - 1;
    for (String line : currentExtendedLyrics) {
      text.append("\n").append(line);
      if (--remaining == 0) break;
    }
    return text.toString();
  }

  public void setLyric(String text, ArrayList<String> extendedLyrics) {
    currentLyric = text;
    currentExtendedLyrics = extendedLyrics;
    // 暂停、切歌或没有歌词时卸载整个窗口，设置仍留在此对象供下一次播放使用。
    if (text.isEmpty()) {
      destroyView();
    } else if (textView == null) {
      showLyricView();
    } else {
      String displayText = getDisplayText();
      if (!displayText.contentEquals(textView.getText())) textView.setText(displayText);
    }
  }

  public void setMaxLineNum(int maxLineNum) {
    this.maxLineNum = maxLineNum;
    if (textView == null || isSingleLine) return;
    textView.setMaxLines(maxLineNum);
    textView.setCurrentText(getDisplayText());
    updateViewPosition();
  }

  public void setWidth(int width) {
    widthPercentage = width / 100f;
    if (!isSingleLine) updateViewPosition();
  }

  @Override
  public boolean onTouch(View v, MotionEvent event) {
    int maxX = maxWidth - layoutParams.width;
    int maxY = maxHeight - layoutParams.height;

    switch (event.getAction()){
      case MotionEvent.ACTION_DOWN:
        // 获取按下时的X，Y坐标
        lastX = event.getRawX();
        lastY = event.getRawY();
        isMoved = false;

        preY = lastY;
        break;
      case MotionEvent.ACTION_MOVE:
        // 获取移动时的X，Y坐标
        nowX = event.getRawX();
        nowY = event.getRawY();
        if (preY == 0){
          preY = nowY;
        }
        // 计算XY坐标偏移量
        tranX = nowX - lastX;
        tranY = nowY - lastY;

        int x = layoutParams.x + (int)tranX;
        if (x < 0) x = 0;
        else if (x > maxX) x = maxX;
        int y = layoutParams.y + (int)tranY;
        if (y < 0) y = 0;
        else if (y > maxY) y = maxY;

        // 移动悬浮窗
        layoutParams.x = x;
        layoutParams.y = y;
        isMoved = true;
        //更新悬浮窗位置
        windowManager.updateViewLayout(textView, layoutParams);
        //记录当前坐标作为下一次计算的上一次移动的位置坐标
        lastX = nowX;
        lastY = nowY;
        break;
      case MotionEvent.ACTION_UP:
        // float dy = nowY - preY;
        // Log.d("Lyric","dy: " + dy);
        // if (isVibrated){
        //   if (dy > 10){
        //     //down
        //     actions(AppHolder.actions[3]);
        //   }else if (dy<-10){
        //     //up
        //     actions(AppHolder.actions[4]);
        //   }else {
        //     //longClick
        //     actions(AppHolder.actions[2]);
        //   }
        //   isVibrated =false;
        // }
        //根据移动的位置来判断
        // dy = 0;
        tranY = 0;
        float percentageX = (float)layoutParams.x / (float) maxWidth * 100f;
        float percentageY = (float)layoutParams.y / (float) maxHeight * 100f;
        if (percentageX != prevViewPercentageX || percentageY != prevViewPercentageY) {
          prevViewPercentageX = percentageX / 100f;
          prevViewPercentageY = percentageY / 100f;
          sendPositionEvent(percentageX, percentageY);
        }
        // Show lock icon on tap (no drag) in unlocked state
        if (!isMoved) {
          createLockIcon();
          showLockIcon();
        }
        break;
    }
    return true;
  }

  public void lockView() {
    isLock = true;
    if (textView == null || isSingleLine) return;
    layoutParams.flags = getLayoutParamsFlags();

    if (Build.VERSION.SDK_INT > Build.VERSION_CODES.R) {
      layoutParams.alpha = 0.8f;
    }
    textView.setBackgroundColor(Color.TRANSPARENT);
    windowManager.updateViewLayout(textView, layoutParams);
    hideLockIcon(); // Ensure hidden when first locked
  }

  public void unlockView() {
    isLock = false;
    if (textView == null || isSingleLine) return;
    layoutParams.flags = getLayoutParamsFlags();

    if (Build.VERSION.SDK_INT > Build.VERSION_CODES.R) {
      layoutParams.alpha = 1.0f;
    }
    textView.setBackgroundResource(R.drawable.rounded_corner);
    windowManager.updateViewLayout(textView, layoutParams);
    hideLockIcon();
    sendLockEvent(false);
  }

  public void setColor(String unplayColor, String playedColor, String shadowColor) {
    this.unplayColor = unplayColor;
    this.playedColor = playedColor;
    this.shadowColor = shadowColor;
    if (textView == null || isSingleLine) return;
    textView.setTextColor(parseColor(playedColor));
    textView.setShadowColor(parseColor(shadowColor));
    // windowManager.updateViewLayout(textView, layoutParams);
  }

  public void setLyricTextPosition(String textX, String textY) {
    this.textX = textX;
    this.textY = textY;
    if (textView == null || isSingleLine) return;
    applyTextGravity();
  }

  private void applyTextGravity() {
    int textPositionX;
    int textPositionY;
    // Log.d("Lyric", "textX: " + textX + "  textY: " + textY);
    switch (textX) {
      case "CENTER":
        textPositionX = Gravity.CENTER_HORIZONTAL;
        break;
      case "RIGHT":
        textPositionX = Gravity.END;
        break;
      case "LEFT":
      default:
        textPositionX = Gravity.START;
        break;
    }
    switch (textY) {
      case "CENTER":
        textPositionY = Gravity.CENTER_VERTICAL;
        break;
      case "BOTTOM":
        textPositionY = Gravity.BOTTOM;
        break;
      case "TOP":
      default:
        textPositionY = Gravity.TOP;
        break;
    }
    textView.setGravity(textPositionX | textPositionY);
  }

  public void setAlpha(float alpha) {
    this.alpha = alpha;
    if (textView == null || isSingleLine) return;
    textView.setAlpha(alpha);
  }

  public void setSingleLine(boolean isSingleLine) {
    if (this.isSingleLine == isSingleLine) return;
    this.isSingleLine = isSingleLine;
    if (textView == null) return;
    destroyView();
    showLyricView();
  }

  public void setShowToggleAnima(boolean showToggleAnima) {
    isShowToggleAnima = showToggleAnima;
    if (textView == null) return;
    textView.setShowAnima(showToggleAnima);
  }

  public void setTextSize(float size) {
    this.textSize = size;
    if (textView == null || isSingleLine) return;
    textView.setTextSize(size);
    updateViewPosition();
  }

  public void destroyView() {
    if (textView == null || windowManager == null) return;
    fixViewPositionHandler.removeCallbacks(fixViewPositionRunnable);
    lockIconHandler.removeCallbacks(hideLockIconRunnable);
    windowManager.removeView(textView);
    textView = null;
    hideLockIcon();
    lockIcon = null;
    removeOrientationEvent();
  }

  public void destroy() {
    destroyView();
    windowManager = null;
    layoutParams = null;
  }
}
