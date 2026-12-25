package com.lxnetease.music.mobile.lyric;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.SystemClock;
import android.view.Gravity;
import android.widget.TextView;

// https://github.com/Block-Network/StatusBarLyric/blob/main/app/src/main/java/statusbar/lyric/view/LyricTextView.kt
@SuppressLint("AppCompatCustomView")
public class LyricTextView extends TextView {
  private float strokeWidth;
  private int strokeColor;
  private float textWidth;
  private long scrollStart;
  private static final int SCROLL_DELAY_MS = 1500;

  public LyricTextView(Context context) {
    super(context);
    setMaxLines(1);
  }

  public void setStroke(float width, int color) {
    strokeWidth = width;
    strokeColor = color;
    invalidate();
  }

  private void resetScroll() {
    textWidth = getPaint().measureText(getText().toString());
    scrollStart = SystemClock.uptimeMillis() + SCROLL_DELAY_MS;
    invalidate();
  }

  @Override
  protected void onTextChanged(CharSequence text, int start, int lengthBefore, int lengthAfter) {
    super.onTextChanged(text, start, lengthBefore, lengthAfter);
    resetScroll();
  }

  @Override
  protected void onSizeChanged(int w, int h, int oldW, int oldH) {
    super.onSizeChanged(w, h, oldW, oldH);
    resetScroll();
  }

  @Override
  public void setTextSize(float size) {
    float previous = getTextSize();
    super.setTextSize(size);
    if (previous != getTextSize()) resetScroll();
  }

  @Override
  protected void onDraw(Canvas canvas) {
    CharSequence text = getText();
    if (text.length() == 0) return;
    Paint paint = getPaint();
    float inset = (float) Math.ceil(strokeWidth / 2);
    float extra = getWidth() - 2 * inset - textWidth;
    float x = inset;
    if (extra >= 0) {
      int horizontal = getGravity() & Gravity.HORIZONTAL_GRAVITY_MASK;
      if (horizontal == Gravity.CENTER_HORIZONTAL) x += extra / 2;
      else if (horizontal == Gravity.RIGHT) x += extra;
    } else {
      // 长句从左向右读，短暂停留后匀速滚到句尾。
      long elapsed = SystemClock.uptimeMillis() - scrollStart;
      if (elapsed < 0) {
        postInvalidateDelayed(-elapsed);
      } else {
        float speed = getTextSize() * (text.length() >= 20 ? 6f : 3f);
        float offset = Math.min(-extra, elapsed * speed / 1000f);
        x -= offset;
        if (offset < -extra) postInvalidateOnAnimation();
      }
    }
    Paint.FontMetrics metrics = paint.getFontMetrics();
    float y = (getHeight() - metrics.top - metrics.bottom) / 2;
    if (strokeWidth > 0) {
      paint.setStrokeJoin(Paint.Join.ROUND);
      paint.setStrokeWidth(strokeWidth);
      paint.setStyle(Paint.Style.STROKE);
      paint.setColor(strokeColor);
      canvas.drawText(text, 0, text.length(), x, y, paint);
    }
    paint.setStyle(Paint.Style.FILL);
    paint.setColor(getCurrentTextColor());
    canvas.drawText(text, 0, text.length(), x, y, paint);
  }
}
