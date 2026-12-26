package com.lxnetease.music.mobile.utils;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RuntimeShader;
import android.graphics.Shader;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;

import java.util.Arrays;

/**
 * 仿椒盐音乐 / Apple Music 风格 GPU 液态流光背景视图。
 * - Android 13+ (API 33+) 硬件加速 Canvas: 隔离在 AgslRenderer 中的原生 AGSL RuntimeShader 域扭曲 + 四色流光融合 + 防色带抖动。
 * - Android 12 及以下 / 软件 Canvas 兜底: 零分配 Matrix 缓存多光斑径向渐变流动渲染。
 * - 切歌时内置 700ms 色彩平滑插值，离屏/遮挡/后台自动停止帧调度。
 */
public class FlowBackgroundView extends View {
  private static final long COLOR_MORPH_DURATION_MS = 700L;
  private static final long FRAME_INTERVAL_MS = 32L;
  private static final float PHASE_WRAP_SEC = 628.3185f;
  private static final float[] BASE_STOPS = new float[] { 0f, 0.48f, 1f };
  private static final float[] ORB_STOPS = new float[] { 0f, 0.55f, 1f };

  private static final String AGSL_FLOW_SHADER =
    "uniform float2 u_resolution;\n" +
    "uniform float u_time;\n" +
    "uniform float u_isLight;\n" +
    "uniform float3 u_c1;\n" +
    "uniform float3 u_c2;\n" +
    "uniform float3 u_c3;\n" +
    "uniform float3 u_c4;\n" +
    "half4 main(float2 fragCoord) {\n" +
    "  float2 uv = fragCoord / max(u_resolution, float2(1.0, 1.0));\n" +
    "  float aspect = u_resolution.x / max(u_resolution.y, 1.0);\n" +
    "  float2 p = float2((uv.x - 0.5) * aspect + 0.5, uv.y);\n" +
    "  float t = u_time * 0.88;\n" +
    "  float2 firstWarp = p;\n" +
    "  firstWarp.x += 0.22 * sin(p.y * 2.8 + t * 1.18) + 0.14 * cos(p.x * 2.3 - t * 0.92);\n" +
    "  firstWarp.y += 0.22 * cos(p.x * 2.6 - t * 1.02) + 0.14 * sin(p.y * 2.4 + t * 1.24);\n" +
    "  float2 warp = firstWarp;\n" +
    "  warp.x += 0.10 * sin(firstWarp.y * 5.4 - t * 0.76);\n" +
    "  warp.y -= 0.10 * sin(firstWarp.x * 5.1 + t * 0.84);\n" +
    "  float2 c1 = float2(0.30 + 0.32 * sin(t * 0.82), 0.26 + 0.26 * cos(t * 0.68));\n" +
    "  float2 c2 = float2(0.70 + 0.30 * cos(t * 0.71 + 1.4), 0.44 + 0.28 * sin(t * 0.91 + 0.7));\n" +
    "  float2 c3 = float2(0.32 + 0.34 * cos(t * 0.63 + 2.6), 0.72 + 0.28 * sin(t * 0.79 + 1.9));\n" +
    "  float2 c4 = float2(0.70 + 0.28 * sin(t * 0.55 + 3.8), 0.74 + 0.26 * cos(t * 0.64 + 2.4));\n" +
    "  float w1 = 1.0 / pow(length(warp - c1) + 0.17, 3.15);\n" +
    "  float w2 = 1.0 / pow(length(warp - c2) + 0.17, 3.15);\n" +
    "  float w3 = 1.0 / pow(length(warp - c3) + 0.17, 3.15);\n" +
    "  float w4 = 1.0 / pow(length(warp - c4) + 0.17, 3.15);\n" +
    "  float wSum = w1 + w2 + w3 + w4;\n" +
    "  float3 col = (u_c1 * w1 + u_c2 * w2 + u_c3 * w3 + u_c4 * w4) / max(wSum, 0.0001);\n" +
    "  float luma = dot(col, float3(0.299, 0.587, 0.114));\n" +
    "  float satBoost = mix(1.26, 1.18, u_isLight);\n" +
    "  col = mix(float3(luma), col, satBoost);\n" +
    "  float vignette = smoothstep(0.0, 1.0, uv.y);\n" +
    "  float3 darkBottom = mix(col, u_c4 * 0.74, vignette * 0.30);\n" +
    "  float3 lightBottom = mix(col, u_c4, vignette * 0.18);\n" +
    "  col = mix(darkBottom, lightBottom, u_isLight);\n" +
    "  float dither = fract(sin(dot(fragCoord, float2(12.9898, 78.233))) * 43758.5453) - 0.5;\n" +
    "  col = clamp(col + dither / 255.0, 0.0, 1.0);\n" +
    "  return half4(col, 1.0);\n" +
    "}\n";

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private static final class AgslRenderer {
    private final RuntimeShader shader;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);

    AgslRenderer() {
      this.shader = new RuntimeShader(AGSL_FLOW_SHADER);
      this.paint.setShader(this.shader);
    }

    void draw(Canvas canvas, int w, int h, float elapsedSec, float isLightMix, int[] colors) {
      shader.setFloatUniform("u_resolution", (float) w, (float) h);
      shader.setFloatUniform("u_time", elapsedSec);
      shader.setFloatUniform("u_isLight", isLightMix);
      setColorUniform("u_c1", colors[0]);
      setColorUniform("u_c2", colors[1]);
      setColorUniform("u_c3", colors[2]);
      setColorUniform("u_c4", colors[3]);
      canvas.drawRect(0f, 0f, (float) w, (float) h, paint);
    }

    private void setColorUniform(String name, int color) {
      shader.setFloatUniform(
        name,
        Color.red(color) / 255f,
        Color.green(color) / 255f,
        Color.blue(color) / 255f
      );
    }
  }

  private final Paint fallbackBasePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint fallbackOrbPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Matrix orbMatrix = new Matrix();
  private final int[] cachedGradientColors = new int[4];
  private int cachedWidth = 0;
  private int cachedHeight = 0;
  @Nullable private LinearGradient cachedBaseGradient;
  @Nullable private RadialGradient cachedOrb1;
  @Nullable private RadialGradient cachedOrb2;
  @Nullable private RadialGradient cachedOrb3;

  private final int[] startColors = new int[] {
    Color.parseColor("#1E6F9F"),
    Color.parseColor("#4A3F9E"),
    Color.parseColor("#46C7FF"),
    Color.parseColor("#0C1F33"),
  };
  private final int[] targetColors = Arrays.copyOf(startColors, 4);
  private final int[] currentColors = Arrays.copyOf(startColors, 4);

  private long morphStartMs = 0L;
  private boolean morphing = false;
  private float startIsLight = 0f;
  private float targetIsLight = 0f;
  private float currentIsLight = 0f;
  private long lastTickMs = 0L;
  private float elapsedSec = 0f;
  private boolean paused = false;
  private boolean running = false;

  @Nullable
  private Object agslRenderer;
  private boolean shaderFailed = false;

  private final Runnable frameRunnable = new Runnable() {
    @Override
    public void run() {
      if (!running) return;
      long now = SystemClock.uptimeMillis();
      if (lastTickMs > 0L) {
        long dt = Math.min(100L, Math.max(0L, now - lastTickMs));
        elapsedSec = (elapsedSec + dt / 1000f) % PHASE_WRAP_SEC;
      }
      lastTickMs = now;
      invalidate();
      postDelayed(this, FRAME_INTERVAL_MS);
    }
  };

  public FlowBackgroundView(Context context) {
    super(context);
    setWillNotDraw(false);
    initShaderIfSupported();
  }

  private void initShaderIfSupported() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      try {
        agslRenderer = new AgslRenderer();
      } catch (Throwable ignored) {
        agslRenderer = null;
        shaderFailed = true;
      }
    }
  }

  public void setColors(@Nullable int[] nextColors) {
    if (nextColors == null || nextColors.length < 4) return;
    updateMorphedColors(SystemClock.uptimeMillis());
    boolean changed = false;
    for (int i = 0; i < 4; i++) {
      if (targetColors[i] != nextColors[i]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    System.arraycopy(currentColors, 0, startColors, 0, 4);
    System.arraycopy(nextColors, 0, targetColors, 0, 4);
    startIsLight = currentIsLight;
    morphStartMs = SystemClock.uptimeMillis();
    morphing = true;
    invalidate();
  }

  public void setIsLight(boolean isLight) {
    float next = isLight ? 1f : 0f;
    if (Math.abs(targetIsLight - next) < 0.01f) return;
    updateMorphedColors(SystemClock.uptimeMillis());
    startIsLight = currentIsLight;
    targetIsLight = next;
    System.arraycopy(currentColors, 0, startColors, 0, 4);
    morphStartMs = SystemClock.uptimeMillis();
    morphing = true;
    invalidate();
  }

  public void setPaused(boolean isPaused) {
    if (this.paused == isPaused) return;
    this.paused = isPaused;
    if (paused && morphing) invalidate();
    updateRunningState();
  }

  private void updateRunningState() {
    boolean shouldRun = isAttachedToWindow() && getWindowVisibility() == VISIBLE && isShown() && !paused;
    if (shouldRun == running) return;
    running = shouldRun;
    removeCallbacks(frameRunnable);
    if (running) {
      lastTickMs = SystemClock.uptimeMillis();
      postOnAnimation(frameRunnable);
    } else {
      lastTickMs = 0L;
    }
  }

  @Override
  protected void onAttachedToWindow() {
    super.onAttachedToWindow();
    updateRunningState();
  }

  @Override
  protected void onDetachedFromWindow() {
    running = false;
    lastTickMs = 0L;
    removeCallbacks(frameRunnable);
    super.onDetachedFromWindow();
  }

  @Override
  protected void onWindowVisibilityChanged(int visibility) {
    super.onWindowVisibilityChanged(visibility);
    updateRunningState();
  }

  @Override
  protected void onVisibilityChanged(@NonNull View changedView, int visibility) {
    super.onVisibilityChanged(changedView, visibility);
    updateRunningState();
  }

  private void updateMorphedColors(long nowMs) {
    // Paused views have no frame callbacks to finish a color transition.
    if (paused || !morphing) {
      morphing = false;
      System.arraycopy(targetColors, 0, currentColors, 0, 4);
      currentIsLight = targetIsLight;
      return;
    }
    float raw = Math.min(1f, Math.max(0f, (nowMs - morphStartMs) / (float) COLOR_MORPH_DURATION_MS));
    float eased = 1f - (1f - raw) * (1f - raw) * (1f - raw);
    for (int i = 0; i < 4; i++) {
      currentColors[i] = lerpColor(startColors[i], targetColors[i], eased);
    }
    currentIsLight = startIsLight + (targetIsLight - startIsLight) * eased;
    if (raw >= 1f) {
      morphing = false;
    }
  }

  private static int lerpColor(int a, int b, float t) {
    int r = Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * t);
    int g = Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * t);
    int bl = Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t);
    return Color.rgb(r, g, bl);
  }

  @Override
  protected void onDraw(Canvas canvas) {
    super.onDraw(canvas);
    int w = getWidth();
    int h = getHeight();
    if (w <= 0 || h <= 0) return;

    updateMorphedColors(SystemClock.uptimeMillis());

    if (
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      canvas.isHardwareAccelerated() &&
      agslRenderer != null &&
      !shaderFailed
    ) {
      try {
        ((AgslRenderer) agslRenderer).draw(canvas, w, h, elapsedSec, currentIsLight, currentColors);
        return;
      } catch (Throwable ignored) {
        shaderFailed = true;
      }
    }

    drawCanvasFallback(canvas, w, h, elapsedSec);
  }

  private void ensureFallbackShaders(int w, int h) {
    boolean colorsChanged = false;
    for (int i = 0; i < 4; i++) {
      if (cachedGradientColors[i] != currentColors[i]) {
        colorsChanged = true;
        break;
      }
    }
    if (cachedBaseGradient != null && cachedWidth == w && cachedHeight == h && !colorsChanged) {
      return;
    }
    cachedWidth = w;
    cachedHeight = h;
    System.arraycopy(currentColors, 0, cachedGradientColors, 0, 4);

    cachedBaseGradient = new LinearGradient(
      0f, 0f, w * 0.85f, h,
      new int[] { currentColors[0], currentColors[1], currentColors[3] },
      BASE_STOPS,
      Shader.TileMode.CLAMP
    );
    float radius = Math.max(Math.max(w, h) * 0.68f, 1f);
    cachedOrb1 = createOrbShader(radius, currentColors[0], 0.82f);
    cachedOrb2 = createOrbShader(radius * 0.96f, currentColors[1], 0.76f);
    cachedOrb3 = createOrbShader(radius * 0.90f, currentColors[2], 0.58f);
  }

  private static RadialGradient createOrbShader(float radius, int color, float alpha) {
    int r = Color.red(color);
    int g = Color.green(color);
    int b = Color.blue(color);
    int c0 = Color.argb(Math.round(255 * alpha), r, g, b);
    int c1 = Color.argb(Math.round(255 * alpha * 0.35f), r, g, b);
    int c2 = Color.argb(0, r, g, b);
    return new RadialGradient(0f, 0f, Math.max(radius, 1f), new int[] { c0, c1, c2 }, ORB_STOPS, Shader.TileMode.CLAMP);
  }

  private void drawCanvasFallback(Canvas canvas, int w, int h, float sec) {
    ensureFallbackShaders(w, h);
    fallbackBasePaint.setShader(cachedBaseGradient);
    canvas.drawRect(0f, 0f, w, h, fallbackBasePaint);

    float t = sec * 0.85f;
    drawCachedOrb(canvas, w, h, cachedOrb1, w * (0.24f + 0.22f * (float) Math.sin(t * 0.82)), h * (0.22f + 0.18f * (float) Math.cos(t * 0.68)));
    drawCachedOrb(canvas, w, h, cachedOrb2, w * (0.78f + 0.22f * (float) Math.cos(t * 0.71 + 1.4)), h * (0.46f + 0.18f * (float) Math.sin(t * 0.91 + 0.7)));
    drawCachedOrb(canvas, w, h, cachedOrb3, w * (0.30f + 0.22f * (float) Math.cos(t * 0.63 + 2.6)), h * (0.76f + 0.18f * (float) Math.sin(t * 0.79 + 1.9)));
  }

  private void drawCachedOrb(Canvas canvas, int w, int h, @Nullable RadialGradient shader, float cx, float cy) {
    if (shader == null) return;
    orbMatrix.setTranslate(cx, cy);
    shader.setLocalMatrix(orbMatrix);
    fallbackOrbPaint.setShader(shader);
    canvas.drawRect(0f, 0f, w, h, fallbackOrbPaint);
  }
}
