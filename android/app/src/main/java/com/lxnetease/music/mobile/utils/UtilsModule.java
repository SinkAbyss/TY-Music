package com.lxnetease.music.mobile.utils;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Resources;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.app.UiModeManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.ext.SdkExtensions;
import android.provider.MediaStore;
import android.util.Log;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowManager;

import androidx.annotation.Nullable;
import androidx.core.app.LocaleManagerCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import androidx.core.os.LocaleListCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.facebook.react.bridge.ActivityEventListener;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
// 音频索引查询接收用户已选的扫描目录。
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.WritableNativeArray;

import com.lxnetease.music.mobile.MainActivity;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

public class UtilsModule extends ReactContextBaseJavaModule {
  private static final int REQUEST_CODE_PICK_BG_IMAGE = 9042;
  private static final String ACTION_VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION";
  private static final String EXTRA_VOLUME_STREAM_TYPE = "android.media.EXTRA_VOLUME_STREAM_TYPE";
  private static final String EXTRA_VOLUME_STREAM_VALUE = "android.media.EXTRA_VOLUME_STREAM_VALUE";
  private static final String EXTRA_PREV_VOLUME_STREAM_VALUE = "android.media.EXTRA_PREV_VOLUME_STREAM_VALUE";

  private final ReactApplicationContext reactContext;
  @Nullable private Promise pendingBgPickPromise = null;

  private int listenerCount = 0;

  UtilsEvent utilsEvent;

  private final ActivityEventListener bgPickActivityListener = new BaseActivityEventListener() {
    @Override
    public void onActivityResult(Activity activity, int requestCode, int resultCode, @Nullable Intent data) {
      if (requestCode != REQUEST_CODE_PICK_BG_IMAGE) return;
      Promise promise = pendingBgPickPromise;
      pendingBgPickPromise = null;
      if (promise == null) return;
      if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
        promise.resolve(null);
        return;
      }
      final Uri uri = data.getData();
      new Thread(() -> copyPickedBackground(uri, promise), "TYBgImageCopy").start();
    }
  };

  UtilsModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    utilsEvent = new UtilsEvent(reactContext);
    reactContext.addActivityEventListener(bgPickActivityListener);
    registerScreenBroadcastReceiver();
    registerMediaVolumeBroadcastReceiver();
  }

  @Override
  public String getName() {
    return "UtilsModule";
  }

  @ReactMethod
  public void getSystemAccent(boolean dark, Promise promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      promise.resolve(null);
      return;
    }
    int resource = dark ? android.R.color.system_accent1_200 : android.R.color.system_accent1_600;
    try {
      int color = reactContext.getColor(resource);
      promise.resolve(String.format(Locale.ROOT, "#%06X", color & 0xFFFFFF));
    } catch (Resources.NotFoundException e) {
      // 系统缺少动态色资源时沿用用户自选色，避免中断启动。
      promise.resolve(null);
    }
  }

  @Override
  public void invalidate() {
    reactContext.removeActivityEventListener(bgPickActivityListener);
    if (pendingBgPickPromise != null) {
      pendingBgPickPromise.resolve(null);
      pendingBgPickPromise = null;
    }
    super.invalidate();
  }

  // 为本地音乐缓存提供 MediaStore 变化检查，不触发系统重新扫描。
  @ReactMethod
  public void getLocalAudioIndex(ReadableArray paths, Promise promise) {
    LocalMediaIndex.query(reactContext, paths, promise);
  }

  // 提取专辑封面主色调与流光调色板，用于播放页沉浸式流光背景。
  @ReactMethod
  public void extractCoverColors(String uri, Promise promise) {
    CoverColorExtractor.extract(reactContext, uri, promise);
  }

  @ReactMethod
  public void getNavigationBarInset(Promise promise) {
    UiThreadUtil.runOnUiThread(() -> {
      Activity activity = getCurrentActivity();
      Window window = activity == null ? null : activity.getWindow();
      View decor = window == null ? null : window.getDecorView();
      WindowInsetsCompat insets = decor == null ? null : ViewCompat.getRootWindowInsets(decor);
      int bottom = insets == null ? 0 : insets.getInsets(
        WindowInsetsCompat.Type.navigationBars() | WindowInsetsCompat.Type.mandatorySystemGestures()
      ).bottom;
      promise.resolve(bottom / reactContext.getResources().getDisplayMetrics().density);
    });
  }

  // RNN 在合并状态栏选项时也会恢复导航栏颜色和窗口布局，随后再应用经典播放条的贴底布局。
  @ReactMethod
  public void setImmersiveStatusBar(boolean hidden, boolean classic, boolean isDark) {
    UiThreadUtil.runOnUiThread(() -> {
      Activity activity = getCurrentActivity();
      MainActivity.applyStatusBarHidden(activity, hidden);
      if (activity instanceof MainActivity) {
        ((MainActivity) activity).applyNavigationBar(classic, isDark);
      }
    });
  }

  public static void applyNavigationBarLayout(Window window, boolean classic, boolean isDark, boolean hidden) {
    // 切回浮动时沿用 RNN 的 showStatusBar / hideStatusBar 布局，底色由页面选项恢复。
    WindowCompat.setDecorFitsSystemWindows(window, !classic && !hidden);
    if (!classic) return;
    window.setNavigationBarColor(Color.TRANSPARENT);
    WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
    if (controller != null) controller.setAppearanceLightNavigationBars(!isDark);
  }

  // 拉起系统相册安全访问（Android Photo Picker），并直接将所选图片安全拷贝至应用私有背景目录。
  @ReactMethod
  public void pickBackgroundImage(Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "当前界面不可用");
      return;
    }
    if (pendingBgPickPromise != null) {
      pendingBgPickPromise.resolve(null);
      pendingBgPickPromise = null;
    }
    Intent intent = createPhotoPickerIntent();
    if (intent == null) {
      promise.reject("NO_PICKER", "未找到可用的相册选择器");
      return;
    }
    pendingBgPickPromise = promise;
    try {
      activity.startActivityForResult(intent, REQUEST_CODE_PICK_BG_IMAGE);
    } catch (Throwable err) {
      pendingBgPickPromise = null;
      promise.reject("PICK_FAILED", err.getMessage(), err);
    }
  }

  @Nullable
  private Intent createPhotoPickerIntent() {
    boolean supportsPhotoPicker =
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ||
      (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
        SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2);
    if (supportsPhotoPicker) {
      Intent photoPicker = new Intent(MediaStore.ACTION_PICK_IMAGES);
      photoPicker.setType("image/*");
      if (photoPicker.resolveActivity(reactContext.getPackageManager()) != null) {
        return photoPicker;
      }
    }
    Intent galleryPick = new Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI);
    galleryPick.setType("image/*");
    if (galleryPick.resolveActivity(reactContext.getPackageManager()) != null) {
      return galleryPick;
    }
    Intent getContent = new Intent(Intent.ACTION_GET_CONTENT);
    getContent.addCategory(Intent.CATEGORY_OPENABLE);
    getContent.setType("image/*");
    if (getContent.resolveActivity(reactContext.getPackageManager()) != null) {
      return getContent;
    }
    return null;
  }

  private void copyPickedBackground(Uri uri, Promise promise) {
    File tempFile = null;
    try {
      ContentResolver resolver = reactContext.getContentResolver();
      String mime = resolver.getType(uri);
      String ext = "jpg";
      if (mime != null) {
        String lower = mime.toLowerCase(Locale.ROOT);
        if (lower.contains("png")) ext = "png";
        else if (lower.contains("webp")) ext = "webp";
        else if (lower.contains("gif")) ext = "gif";
      }
      File bgDir = new File(reactContext.getFilesDir(), "backgrounds");
      if (!bgDir.exists() && !bgDir.mkdirs()) {
        promise.reject("MKDIR_FAILED", "无法创建背景存储目录");
        return;
      }
      long ts = System.currentTimeMillis();
      tempFile = new File(bgDir, "bg_" + ts + ".tmp");
      File targetFile = new File(bgDir, "bg_" + ts + "." + ext);

      try (
        InputStream in = resolver.openInputStream(uri);
        FileOutputStream out = new FileOutputStream(tempFile)
      ) {
        if (in == null) {
          promise.reject("OPEN_FAILED", "无法读取所选图片");
          return;
        }
        byte[] buf = new byte[16384];
        int len;
        long total = 0L;
        while ((len = in.read(buf)) > 0) {
          out.write(buf, 0, len);
          total += len;
        }
        out.flush();
        if (total <= 0L) {
          promise.reject("EMPTY_FILE", "所选图片内容为空");
          return;
        }
      }

      BitmapFactory.Options options = new BitmapFactory.Options();
      options.inJustDecodeBounds = true;
      BitmapFactory.decodeFile(tempFile.getAbsolutePath(), options);
      if (options.outWidth <= 0 || options.outHeight <= 0) {
        promise.reject("INVALID_IMAGE", "所选文件不是有效的图片格式");
        return;
      }

      if (!tempFile.renameTo(targetFile)) {
        promise.reject("RENAME_FAILED", "保存背景图片失败");
        return;
      }
      tempFile = null;
      promise.resolve("file://" + targetFile.getAbsolutePath());
    } catch (Throwable err) {
      promise.reject("COPY_FAILED", err.getMessage(), err);
    } finally {
      if (tempFile != null && tempFile.exists()) {
        //noinspection ResultOfMethodCallIgnored
        tempFile.delete();
      }
    }
  }

  @ReactMethod
  public void addListener(String eventName) {
    if (listenerCount == 0) {
      // Set up any upstream listeners or background tasks as necessary
    }

    listenerCount += 1;
  }

  @ReactMethod
  public void removeListeners(Integer count) {
    listenerCount -= count;
    if (listenerCount == 0) {
      // Remove upstream listeners, stop unnecessary background tasks
    }
  }

  private void registerScreenBroadcastReceiver() {
    final IntentFilter theFilter = new IntentFilter();
    /** System Defined Broadcast */
    theFilter.addAction(Intent.ACTION_SCREEN_ON);
    theFilter.addAction(Intent.ACTION_SCREEN_OFF);

    BroadcastReceiver screenOnOffReceiver = new BroadcastReceiver() {
      @Override
      public void onReceive(Context context, Intent intent) {
        String strAction = intent.getAction();

        WritableMap params = Arguments.createMap();

        switch (Objects.requireNonNull(strAction)) {
          case Intent.ACTION_SCREEN_OFF:

            params.putString("state", "OFF");
            utilsEvent.sendEvent(utilsEvent.SCREEN_STATE, params);
            break;
          case Intent.ACTION_SCREEN_ON:
            params.putString("state", "ON");
            utilsEvent.sendEvent(utilsEvent.SCREEN_STATE, params);
            break;
        }
      }
    };

    reactContext.registerReceiver(screenOnOffReceiver, theFilter);
  }

  private void registerMediaVolumeBroadcastReceiver() {
    final IntentFilter filter = new IntentFilter(ACTION_VOLUME_CHANGED);

    BroadcastReceiver mediaVolumeReceiver = new BroadcastReceiver() {
      @Override
      public void onReceive(Context context, Intent intent) {
        if (!ACTION_VOLUME_CHANGED.equals(intent.getAction())) return;

        int streamType = intent.getIntExtra(EXTRA_VOLUME_STREAM_TYPE, -1);
        if (streamType != AudioManager.STREAM_MUSIC) return;

        AudioManager audioManager = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
        if (audioManager == null) return;

        WritableMap params = Arguments.createMap();
        params.putInt("volume", intent.getIntExtra(
          EXTRA_VOLUME_STREAM_VALUE,
          audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
        ));
        params.putInt("prevVolume", intent.getIntExtra(EXTRA_PREV_VOLUME_STREAM_VALUE, -1));
        params.putInt("maxVolume", audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
        utilsEvent.sendEvent(utilsEvent.MEDIA_VOLUME_CHANGED, params);
      }
    };

    reactContext.registerReceiver(mediaVolumeReceiver, filter);
  }

  @ReactMethod
  public void exitApp() {
    // https://github.com/wumke/react-native-exit-app/blob/master/android/src/main/java/com/github/wumke/RNExitApp/RNExitAppModule.java
    // android.os.Process.killProcess(android.os.Process.myPid());

    // https://stackoverflow.com/questions/6330200/how-to-quit-android-application-programmatically
    Activity currentActivity = reactContext.getCurrentActivity();
    Log.d("Utils", "Exit app...");
    if (currentActivity == null) {
      Log.d("Utils", "killProcess");
      android.os.Process.killProcess(android.os.Process.myPid());
    } else {
      currentActivity.finishAndRemoveTask();
      System.exit(0);
    }
  }

  @ReactMethod
  public void getSupportedAbis(Promise promise) {
    // https://github.com/react-native-device-info/react-native-device-info/blob/ff8f672cb08fa39a887567d6e23e2f08778e8340/android/src/main/java/com/learnium/RNDeviceInfo/RNDeviceModule.java#L877
    WritableArray array = new WritableNativeArray();
    for (String abi : Build.SUPPORTED_ABIS) {
      array.pushString(abi);
    }
    promise.resolve(array);
  }

  @ReactMethod
  public void installApk(String filePath, String fileProviderAuthority, Promise promise) {
    // https://github.com/mikehardy/react-native-update-apk/blob/master/android/src/main/java/net/mikehardy/rnupdateapk/RNUpdateAPK.java
    File file = new File(filePath);
    if (!file.exists()) {
      Log.e("Utils", "installApk: file doe snot exist '" + filePath + "'");
      // FIXME this should take a promise and fail it
      promise.reject("Utils", "installApk: file doe snot exist '" + filePath + "'");
      return;
    }

    if (Build.VERSION.SDK_INT >= 24) {
      // API24 and up has a package installer that can handle FileProvider content:// URIs
      Uri contentUri;
      String authority = getReactApplicationContext().getPackageName() + ".provider";
      try {
        contentUri = FileProvider.getUriForFile(getReactApplicationContext(), authority, file);
      } catch (Exception e) {
        // FIXME should be a Promise.reject really
        Log.e("Utils", "installApk exception with authority name '" + authority + "'", e);
        promise.reject("Utils", "installApk exception with authority name '" + authority + "'");
        return;
        // throw e;
      }
      Intent installApp = new Intent(Intent.ACTION_INSTALL_PACKAGE);
      installApp.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      installApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      installApp.setData(contentUri);
      installApp.putExtra(Intent.EXTRA_INSTALLER_PACKAGE_NAME, reactContext.getApplicationInfo().packageName);
      reactContext.startActivity(installApp);
      promise.resolve(null);
    } else {
      // Old APIs do not handle content:// URIs, so use an old file:// style
      String cmd = "chmod 777 " + file;
      try {
        Runtime.getRuntime().exec(cmd);
      } catch (Exception e) {
        // e.printStackTrace();
        Log.e("Utils", "installApk exception : " + e.getMessage(), e);
        promise.reject("Utils", e.getMessage());
      }
      Intent intent = new Intent(Intent.ACTION_VIEW);
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      intent.setDataAndType(Uri.parse("file://" + file), "application/vnd.android.package-archive");
      reactContext.startActivity(intent);
      promise.resolve(null);
    }
  }

  @ReactMethod
  public void screenkeepAwake() {
    // https://github.com/corbt/react-native-keep-awake/blob/master/android/src/main/java/com/corbt/keepawake/KCKeepAwake.java
    final Activity activity = getCurrentActivity();

    if (activity != null) {
      activity.runOnUiThread(() -> {
        activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      });
    }
  }

  @ReactMethod
  public void screenUnkeepAwake() {
    // https://github.com/corbt/react-native-keep-awake/blob/master/android/src/main/java/com/corbt/keepawake/KCKeepAwake.java
    final Activity activity = getCurrentActivity();

    if (activity != null) {
      activity.runOnUiThread(() -> {
        activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      });
    }
  }

  /**
   Gets the device's WiFi interface IP address
   @return device's WiFi IP if connected to WiFi, else '0.0.0.0'
   */
  @ReactMethod
  public void getWIFIIPV4Address(final Promise promise) throws Exception {
    // https://github.com/pusherman/react-native-network-info/blob/master/android/src/main/java/com/pusherman/networkinfo/RNNetworkInfo.java
    WifiManager wifi = (WifiManager) reactContext.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
    new Thread(new Runnable() {
      public void run() {
        try {
          WifiInfo info = wifi.getConnectionInfo();
          int ipAddress = info.getIpAddress();
          @SuppressLint("DefaultLocale") String stringip = String.format("%d.%d.%d.%d", (ipAddress & 0xff), (ipAddress >> 8 & 0xff),
            (ipAddress >> 16 & 0xff), (ipAddress >> 24 & 0xff));
          promise.resolve(stringip);
        }catch (Exception e) {
          promise.resolve(null);
        }
      }
    }).start();
  }

  // https://stackoverflow.com/a/26117646
  @ReactMethod
  public void getDeviceName(final Promise promise) {
    String manufacturer = Build.MANUFACTURER;
    String model = Build.MODEL;
    if (model.startsWith(manufacturer)) {
      promise.resolve(capitalize(model));
    } else {
      promise.resolve(capitalize(manufacturer) + " " + model);
    }
  }
  private String capitalize(String s) {
    if (s == null || s.length() == 0) {
      return "";
    }
    char first = s.charAt(0);
    if (Character.isUpperCase(first)) {
      return s;
    } else {
      return Character.toUpperCase(first) + s.substring(1);
    }
  }

  // https://stackoverflow.com/a/57769424
  @ReactMethod
  public void isNotificationsEnabled(final Promise promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      NotificationManager manager = (NotificationManager) reactContext.getSystemService(Context.NOTIFICATION_SERVICE);
      if (!manager.areNotificationsEnabled()) {
        promise.resolve(false);
        return;
      }
      List<NotificationChannel> channels = manager.getNotificationChannels();
      for (NotificationChannel channel : channels) {
        if (channel.getImportance() == NotificationManager.IMPORTANCE_NONE) {
          promise.resolve(false);
          return;
        }
      }
      promise.resolve(true);
    } else {
      promise.resolve(NotificationManagerCompat.from(reactContext).areNotificationsEnabled());
    }
  }

  // https://blog.51cto.com/u_15298568/3121162
  @ReactMethod
  public void openNotificationPermissionActivity(Promise promise) {
    Intent intent = new Intent();
    String packageName = reactContext.getApplicationContext().getPackageName();

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) { // 8.0及以上
      intent.setAction("android.settings.APP_NOTIFICATION_SETTINGS");
      intent.putExtra("android.provider.extra.APP_PACKAGE", packageName);
    } else { // android 5.0-7.0
      intent.setAction("android.settings.APP_NOTIFICATION_SETTINGS");
      intent.putExtra("app_package", packageName);
      intent.putExtra("app_uid", reactContext.getApplicationContext().getApplicationInfo().uid);
    }
    intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    try {
      reactContext.startActivity(intent);
      promise.resolve(true);
    } catch (Exception ignore) {
      promise.resolve(false);
    }
  }

  @ReactMethod
  public void shareText(String shareTitle, String title, String text) {
    Intent shareIntent = new Intent(Intent.ACTION_SEND);
    shareIntent.setType("text/plain");
    shareIntent.putExtra(Intent.EXTRA_TEXT,text);
    shareIntent.putExtra(Intent.EXTRA_SUBJECT, title);
    Objects.requireNonNull(reactContext.getCurrentActivity()).startActivity(Intent.createChooser(shareIntent, shareTitle));
  }

  // https://stackoverflow.com/questions/73463341/in-per-app-language-how-to-get-app-locale-in-api-33-if-system-locale-is-diffe
  @ReactMethod
  public void getSystemLocales(Promise promise) {
    Locale locale = null;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      LocaleListCompat list = LocaleManagerCompat.getSystemLocales(reactContext);
      if (list.size() > 0) {
        locale = list.get(0);

      } else promise.resolve(null);
    } else {
      locale = Locale.getDefault();
    }
    if (locale == null) {
      promise.resolve("");
    } else {
      promise.resolve(locale.toString());
    }
  }

  // https://github.com/Anthonyzou/react-native-full-screen/blob/master/android/src/main/java/com/rn/full/screen/FullScreen.java
  //  @ReactMethod
  //  public void onFullScreen() {
  //    UiThreadUtil.runOnUiThread(() -> {
  //      Activity currentActivity = reactContext.getCurrentActivity();
  //      if (currentActivity == null) return;
  //      currentActivity.getWindow().getDecorView().setSystemUiVisibility(
  //        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
  //          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
  //          | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
  //          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION // hide nav bar
  //          | View.SYSTEM_UI_FLAG_FULLSCREEN // hide status bar
  //          | View.SYSTEM_UI_FLAG_IMMERSIVE
  //      );
  //    });
  //  }
  //  @ReactMethod
  //  public void offFullScreen() {
  //    UiThreadUtil.runOnUiThread(() -> {
  //      Activity currentActivity = reactContext.getCurrentActivity();
  //      if (currentActivity == null) return;
  //      currentActivity.getWindow().getDecorView().setSystemUiVisibility(
  //        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
  //          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
  //          | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
  //      );
  //    });
  //  }

  @ReactMethod
  public void getWindowSize(Promise promise) {
    WritableMap params = Arguments.createMap();

    Activity currentActivity = reactContext.getCurrentActivity();
    if (currentActivity == null) {
      params.putInt("width", 0);
      params.putInt("height", 0);
      promise.resolve(params);
      return;
    }
    // 获取当前应用可用区域大小
    Window window = currentActivity.getWindow();
    Rect rect = new Rect();
    window.getDecorView().getWindowVisibleDisplayFrame(rect);
    // View decorView = window.getDecorView();
    // int width = decorView.getMeasuredWidth();
    // int height = decorView.getMeasuredHeight();
    params.putInt("width", rect.width());
    params.putInt("height", rect.height());
    promise.resolve(params);
  }

  @ReactMethod
  public void isIgnoringBatteryOptimization(Promise promise) {
    promise.resolve(BatteryOptimizationUtil.isIgnoringBatteryOptimization(reactContext.getApplicationContext(), reactContext.getPackageName()));
  }

  @ReactMethod
  public void requestIgnoreBatteryOptimization(Promise promise) {
    promise.resolve(BatteryOptimizationUtil.requestIgnoreBatteryOptimization(reactContext.getApplicationContext(), reactContext.getPackageName()));
  }

  @ReactMethod
  public void getUiMode(Promise promise) {
    UiModeManager uiModeManager = (UiModeManager) reactContext.getSystemService(Context.UI_MODE_SERVICE);
    if (uiModeManager != null) {
      promise.resolve(uiModeManager.getCurrentModeType());
    } else {
      promise.resolve(1); // Configuration.UI_MODE_TYPE_NORMAL
    }
  }

  @ReactMethod
  public void adjustSystemMediaVolume(String direction, Promise promise) {
    AudioManager audioManager = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
    if (audioManager == null) {
      promise.reject("Utils", "AudioManager unavailable");
      return;
    }

    int adjustDirection;
    switch (direction) {
      case "up":
        adjustDirection = AudioManager.ADJUST_RAISE;
        break;
      case "down":
        adjustDirection = AudioManager.ADJUST_LOWER;
        break;
      default:
        promise.reject("Utils", "Invalid media volume direction: " + direction);
        return;
    }

    audioManager.adjustStreamVolume(
      AudioManager.STREAM_MUSIC,
      adjustDirection,
      AudioManager.FLAG_SHOW_UI
    );
    promise.resolve(null);
  }
}

