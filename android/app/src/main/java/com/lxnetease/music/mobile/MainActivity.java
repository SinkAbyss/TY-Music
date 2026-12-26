package com.lxnetease.music.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;

import androidx.annotation.Nullable;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.lxnetease.music.mobile.utils.UtilsModule;
import com.reactnativenavigation.NavigationActivity;

public class MainActivity extends NavigationActivity {
    private static volatile boolean sStatusBarHidden = false;
    private boolean classicNavigationBar;
    private boolean navigationBarDark;
    private boolean originalNavigationBarContrast;

    public void applyNavigationBar(boolean classic, boolean isDark) {
        if ((!classic && !classicNavigationBar) || isFinishing() || isDestroyed()) return;
        Window window = getWindow();
        if (window == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (!classicNavigationBar) {
                originalNavigationBarContrast = window.isNavigationBarContrastEnforced();
            }
            window.setNavigationBarContrastEnforced(!classic && originalNavigationBarContrast);
        }
        classicNavigationBar = classic;
        navigationBarDark = isDark;
        UtilsModule.applyNavigationBarLayout(window, classic, isDark, sStatusBarHidden);
    }

    public static void applyStatusBarHidden(@Nullable Activity activity, boolean hidden) {
        sStatusBarHidden = hidden;
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        Window window = activity.getWindow();
        if (window == null) return;
        try {
            if (hidden && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(lp);
            }
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                if (hidden) {
                    controller.setSystemBarsBehavior(
                        WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    );
                    controller.hide(WindowInsetsCompat.Type.statusBars());
                } else {
                    controller.show(WindowInsetsCompat.Type.statusBars());
                }
            }
        } catch (Throwable ignored) {}
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        setIntent(PlayerControlIntent.normalize(getIntent()));
        super.onCreate(savedInstanceState);
        if (sStatusBarHidden) {
            applyStatusBarHidden(this, true);
        }
    }

    @Override
    public void onNewIntent(Intent intent) {
        Intent normalized = PlayerControlIntent.normalize(intent);
        setIntent(normalized);
        super.onNewIntent(normalized);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (classicNavigationBar) applyNavigationBar(true, navigationBarDark);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && sStatusBarHidden) {
            applyStatusBarHidden(this, true);
        }
        if (hasFocus && classicNavigationBar) applyNavigationBar(true, navigationBarDark);
    }
}
