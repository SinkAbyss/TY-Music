package com.lxnetease.music.mobile.utils;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.util.LruCache;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.WritableMap;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 从专辑封面提取高饱和流光调色板（纯 Android Bitmap HSV 聚类，无外部依赖）。
 */
final class CoverColorExtractor {
  private static final int SAMPLE_SIZE = 48;
  private static final int HUE_BINS = 24;
  private static final int MAX_HTTP_BYTES = 4 * 1024 * 1024;
  private static final ExecutorService EXECUTOR = Executors.newFixedThreadPool(2);
  private static final LruCache<String, String[]> CACHE = new LruCache<>(64);
  private static final AtomicInteger LATEST_REQ_ID = new AtomicInteger(0);

  private CoverColorExtractor() {}

  static void extract(final Context context, final String rawUri, final Promise promise) {
    if (rawUri == null || rawUri.trim().isEmpty()) {
      promise.resolve(null);
      return;
    }
    final String uri = rawUri.trim();
    final String[] cached = CACHE.get(uri);
    if (cached != null) {
      promise.resolve(toMap(cached));
      return;
    }

    final int reqId = LATEST_REQ_ID.incrementAndGet();
    EXECUTOR.execute(() -> {
      if (reqId != LATEST_REQ_ID.get()) {
        promise.resolve(null);
        return;
      }
      String[] recheck = CACHE.get(uri);
      if (recheck != null) {
        promise.resolve(toMap(recheck));
        return;
      }
      Bitmap bitmap = null;
      try {
        bitmap = loadSmallBitmap(context, uri);
        if (bitmap == null) {
          promise.resolve(null);
          return;
        }
        String[] palette = computeFluidPalette(bitmap);
        if (palette != null) {
          CACHE.put(uri, palette);
          promise.resolve(toMap(palette));
        } else {
          promise.resolve(null);
        }
      } catch (Throwable ignored) {
        promise.resolve(null);
      } finally {
        if (bitmap != null && !bitmap.isRecycled()) {
          bitmap.recycle();
        }
      }
    });
  }

  private static WritableMap toMap(String[] palette) {
    WritableMap map = Arguments.createMap();
    map.putString("primary", palette[0]);
    map.putString("secondary", palette[1]);
    map.putString("accent", palette[2]);
    map.putString("deep", palette[3]);
    map.putString("highlight", palette[4]);
    return map;
  }

  private static Bitmap loadSmallBitmap(Context context, String uri) {
    if (uri.startsWith("http://") || uri.startsWith("https://")) {
      return loadHttpBitmap(uri);
    }
    if (uri.startsWith("content://")) {
      return loadContentBitmap(context, Uri.parse(uri));
    }
    if (uri.startsWith("file://")) {
      String rawPath = uri.substring("file://".length());
      File directFile = new File(rawPath);
      if (directFile.exists() && directFile.isFile()) {
        return decodeDownsampledFile(directFile);
      }
      String parsedPath = Uri.parse(uri).getPath();
      if (parsedPath == null) return null;
      File parsedFile = new File(parsedPath);
      if (!parsedFile.exists() || !parsedFile.isFile()) return null;
      return decodeDownsampledFile(parsedFile);
    }
    File file = new File(uri);
    if (!file.exists() || !file.isFile()) return null;
    return decodeDownsampledFile(file);
  }

  private static Bitmap loadHttpBitmap(String rawUrl) {
    HttpURLConnection conn = null;
    InputStream in = null;
    try {
      String targetUrl = rawUrl;
      if (targetUrl.contains("music.126.net") && !targetUrl.contains("param=")) {
        targetUrl = targetUrl + (targetUrl.contains("?") ? "&" : "?") + "param=120y120";
      }
      URL url = new URL(targetUrl);
      conn = (HttpURLConnection) url.openConnection();
      conn.setConnectTimeout(5000);
      conn.setReadTimeout(5000);
      conn.setInstanceFollowRedirects(true);
      conn.setRequestProperty(
        "User-Agent",
        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
      );
      int code = conn.getResponseCode();
      if (code < 200 || code >= 300) return null;
      in = conn.getInputStream();
      ByteArrayOutputStream buffer = new ByteArrayOutputStream();
      byte[] chunk = new byte[8192];
      int total = 0;
      int read;
      while ((read = in.read(chunk)) != -1) {
        total += read;
        if (total > MAX_HTTP_BYTES) return null;
        buffer.write(chunk, 0, read);
      }
      byte[] bytes = buffer.toByteArray();
      if (bytes.length == 0) return null;

      BitmapFactory.Options bounds = new BitmapFactory.Options();
      bounds.inJustDecodeBounds = true;
      BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;

      BitmapFactory.Options opts = new BitmapFactory.Options();
      opts.inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight);
      opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
      Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
      return scaleDown(decoded);
    } catch (Throwable ignored) {
      return null;
    } finally {
      try { if (in != null) in.close(); } catch (Throwable ignored) {}
      if (conn != null) conn.disconnect();
    }
  }

  private static Bitmap loadContentBitmap(Context context, Uri contentUri) {
    InputStream in = null;
    try {
      BitmapFactory.Options bounds = new BitmapFactory.Options();
      bounds.inJustDecodeBounds = true;
      in = context.getContentResolver().openInputStream(contentUri);
      if (in == null) return null;
      BitmapFactory.decodeStream(in, null, bounds);
      in.close();
      in = null;

      BitmapFactory.Options opts = new BitmapFactory.Options();
      opts.inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight);
      opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
      in = context.getContentResolver().openInputStream(contentUri);
      if (in == null) return null;
      Bitmap decoded = BitmapFactory.decodeStream(in, null, opts);
      return scaleDown(decoded);
    } catch (Throwable ignored) {
      return null;
    } finally {
      try { if (in != null) in.close(); } catch (Throwable ignored) {}
    }
  }

  private static Bitmap decodeDownsampledFile(File file) {
    InputStream in = null;
    try {
      BitmapFactory.Options bounds = new BitmapFactory.Options();
      bounds.inJustDecodeBounds = true;
      in = new FileInputStream(file);
      BitmapFactory.decodeStream(in, null, bounds);
      in.close();
      in = null;

      BitmapFactory.Options opts = new BitmapFactory.Options();
      opts.inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight);
      opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
      in = new FileInputStream(file);
      Bitmap decoded = BitmapFactory.decodeStream(in, null, opts);
      return scaleDown(decoded);
    } catch (Throwable ignored) {
      return null;
    } finally {
      try { if (in != null) in.close(); } catch (Throwable ignored) {}
    }
  }

  private static int computeInSampleSize(int w, int h) {
    int sample = 1;
    if (w <= 0 || h <= 0) return 1;
    while ((w / sample) > SAMPLE_SIZE * 2 && (h / sample) > SAMPLE_SIZE * 2) {
      sample *= 2;
    }
    return sample;
  }

  private static Bitmap scaleDown(Bitmap decoded) {
    if (decoded == null) return null;
    int w = decoded.getWidth();
    int h = decoded.getHeight();
    if (w <= 0 || h <= 0) {
      decoded.recycle();
      return null;
    }
    if (w <= SAMPLE_SIZE && h <= SAMPLE_SIZE) {
      return decoded;
    }
    try {
      Bitmap scaled = Bitmap.createScaledBitmap(decoded, SAMPLE_SIZE, SAMPLE_SIZE, true);
      if (scaled != decoded) {
        decoded.recycle();
      }
      return scaled;
    } catch (Throwable ignored) {
      decoded.recycle();
      return null;
    }
  }

  private static String[] computeFluidPalette(Bitmap bitmap) {
    int width = bitmap.getWidth();
    int height = bitmap.getHeight();
    int[] pixels = new int[width * height];
    bitmap.getPixels(pixels, 0, width, 0, 0, width, height);

    double[] binScore = new double[HUE_BINS];
    double[] binHueSin = new double[HUE_BINS];
    double[] binHueCos = new double[HUE_BINS];
    double[] binSat = new double[HUE_BINS];
    double[] binVal = new double[HUE_BINS];
    double[] binWeight = new double[HUE_BINS];

    float[] hsv = new float[3];
    double totalChromaticWeight = 0;
    double grayValSum = 0;
    int validPixels = 0;

    for (int color : pixels) {
      if (Color.alpha(color) < 128) continue;
      validPixels++;
      Color.colorToHSV(color, hsv);
      float h = hsv[0];
      float s = hsv[1];
      float v = hsv[2];
      grayValSum += v;

      // 跳过极暗噪点与近纯白无色像素，保留有色彩倾向的区域
      if (v < 0.08f || s < 0.10f || (s < 0.16f && v > 0.92f)) continue;

      int bin = ((int) Math.floor(h / (360.0 / HUE_BINS))) % HUE_BINS;
      if (bin < 0) bin += HUE_BINS;

      double valFactor = 1.0 - Math.min(0.75, Math.abs(v - 0.58) * 1.15);
      double weight = Math.pow(s, 1.35) * (0.35 + 0.65 * valFactor);
      double rad = Math.toRadians(h);

      binScore[bin] += weight;
      binHueSin[bin] += Math.sin(rad) * weight;
      binHueCos[bin] += Math.cos(rad) * weight;
      binSat[bin] += s * weight;
      binVal[bin] += v * weight;
      binWeight[bin] += weight;
      totalChromaticWeight += weight;
    }

    // 近似黑白/低饱和封面：输出高级冷银蓝调流光，避免发灰发脏
    if (validPixels == 0 || totalChromaticWeight < validPixels * 0.015) {
      double avgV = validPixels > 0 ? grayValSum / validPixels : 0.4;
      float baseHue = avgV > 0.55 ? 212f : 222f;
      return new String[] {
        hsvToHex(baseHue, 0.36f, 0.46f),
        hsvToHex((baseHue + 28f) % 360f, 0.32f, 0.38f),
        hsvToHex((baseHue + 340f) % 360f, 0.42f, 0.56f),
        hsvToHex(baseHue, 0.34f, 0.14f),
        hsvToHex(baseHue, 0.45f, 0.88f)
      };
    }

    int primaryBin = findBestBin(binScore, -1, -1);
    float primaryHue = binHue(primaryBin, binHueSin, binHueCos);
    float primarySat = (float) (binSat[primaryBin] / Math.max(binWeight[primaryBin], 1e-6));
    float primaryVal = (float) (binVal[primaryBin] / Math.max(binWeight[primaryBin], 1e-6));

    int secondaryBin = findBestBin(binScore, primaryBin, -1);
    float secondaryHue;
    float secondarySat;
    float secondaryVal;
    if (secondaryBin >= 0 && binScore[secondaryBin] > binScore[primaryBin] * 0.12) {
      secondaryHue = binHue(secondaryBin, binHueSin, binHueCos);
      secondarySat = (float) (binSat[secondaryBin] / Math.max(binWeight[secondaryBin], 1e-6));
      secondaryVal = (float) (binVal[secondaryBin] / Math.max(binWeight[secondaryBin], 1e-6));
    } else {
      secondaryHue = (primaryHue + 36f) % 360f;
      secondarySat = primarySat;
      secondaryVal = primaryVal;
    }

    int accentBin = findBestBin(binScore, primaryBin, secondaryBin);
    float accentHue;
    float accentSat;
    if (accentBin >= 0 && binScore[accentBin] > binScore[primaryBin] * 0.08) {
      accentHue = binHue(accentBin, binHueSin, binHueCos);
      accentSat = (float) (binSat[accentBin] / Math.max(binWeight[accentBin], 1e-6));
    } else {
      accentHue = (primaryHue + 328f) % 360f;
      accentSat = Math.min(0.90f, primarySat * 1.15f);
    }

    // 提纯色彩层次：对齐椒盐流光风格，主色鲜活、辅色错落呼应、高光饱满、底色深邃带色相
    String primaryHex = hsvToHex(primaryHue, clamp(primarySat * 1.28f, 0.58f, 0.92f), clamp(primaryVal * 1.08f, 0.52f, 0.76f));
    String secondaryHex = hsvToHex(secondaryHue, clamp(secondarySat * 1.25f, 0.54f, 0.90f), clamp(secondaryVal * 1.02f, 0.45f, 0.70f));
    String accentHex = hsvToHex(accentHue, clamp(accentSat * 1.30f, 0.62f, 0.95f), 0.78f);
    String deepHex = hsvToHex(primaryHue, clamp(primarySat * 1.05f, 0.48f, 0.78f), 0.19f);
    String highlightHex = hsvToHex(primaryHue, clamp(primarySat * 0.68f, 0.38f, 0.70f), 0.97f);

    return new String[] { primaryHex, secondaryHex, accentHex, deepHex, highlightHex };
  }

  private static int findBestBin(double[] scores, int excludeA, int excludeB) {
    int best = -1;
    double bestScore = 0;
    for (int i = 0; i < HUE_BINS; i++) {
      if (excludeA >= 0 && circularBinDistance(i, excludeA) < 3) continue;
      if (excludeB >= 0 && circularBinDistance(i, excludeB) < 3) continue;
      if (scores[i] > bestScore) {
        bestScore = scores[i];
        best = i;
      }
    }
    return best;
  }

  private static int circularBinDistance(int a, int b) {
    int d = Math.abs(a - b);
    return Math.min(d, HUE_BINS - d);
  }

  private static float binHue(int bin, double[] sinSum, double[] cosSum) {
    double deg = Math.toDegrees(Math.atan2(sinSum[bin], cosSum[bin]));
    if (deg < 0) deg += 360.0;
    return (float) deg;
  }

  private static float clamp(float val, float min, float max) {
    return Math.max(min, Math.min(max, val));
  }

  private static String hsvToHex(float h, float s, float v) {
    int rgb = Color.HSVToColor(new float[] { (h % 360f + 360f) % 360f, clamp(s, 0f, 1f), clamp(v, 0f, 1f) });
    return String.format("#%06X", (0xFFFFFF & rgb));
  }
}
