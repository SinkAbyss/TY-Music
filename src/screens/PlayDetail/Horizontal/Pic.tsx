import { memo, useEffect, useMemo, useRef, useCallback } from 'react';
import { Animated, Easing, View } from 'react-native';
import { usePlayerMusicInfo, useIsPlay } from '@/store/player/hook';
import { useWindowSize } from '@/utils/hooks';
// import { useNavigationComponentDidAppear } from '@/navigation'; // <--- 移除
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant';
import { createStyle } from '@/utils/tools';
import { HEADER_HEIGHT } from './components/Header';
import { BTN_WIDTH } from './MoreBtn/Btn';
import { marginLeft } from './constant';
import Image from '@/components/common/Image';
import { useStatusbarHeight } from '@/store/common/hook';
import { useSettingValue } from '@/store/setting/hook';

export default memo(({ componentId }: { componentId: string }) => {
  const musicInfo = usePlayerMusicInfo();
  const { width: winWidth, height: winHeight } = useWindowSize();
  const statusBarHeight = useStatusbarHeight();
  const isPlay = useIsPlay();
  const circle = useSettingValue('playDetail.style') === 'circle';
  const isCoverSpin = useSettingValue('playDetail.isCoverSpin') && circle;
  const spinValue = useRef(new Animated.Value(0)).current;
  const animationRef = useRef<Animated.CompositeAnimation | null>(null);
  const isAnimating = useRef(false);
  const spinTokenRef = useRef(0);
  const prevMusicIdRef = useRef<string | null>(musicInfo.id);

  const createAnimation = useCallback((value: number) => {
    const normalized = Number.isFinite(value) ? ((value % 1) + 1) % 1 : 0;
    return Animated.timing(spinValue, {
      toValue: 1,
      duration: Math.max(16, 25000 * (1 - normalized)),
      easing: Easing.linear,
      useNativeDriver: true,
    });
  }, [spinValue]);

  const startAnimation = useCallback(() => {
    if (isAnimating.current || !isCoverSpin) return;
    isAnimating.current = true;
    const token = ++spinTokenRef.current;
    spinValue.stopAnimation(value => {
      if (!isAnimating.current || token !== spinTokenRef.current) return;
      const normalized = Number.isFinite(value) ? ((value % 1) + 1) % 1 : 0;
      if (normalized !== value) spinValue.setValue(normalized);
      animationRef.current = createAnimation(normalized);
      animationRef.current.start(({ finished }) => {
        if (finished && isAnimating.current && token === spinTokenRef.current) {
          spinValue.setValue(0);
          isAnimating.current = false;
          startAnimation();
        }
      });
    });
  }, [spinValue, createAnimation, isCoverSpin]);

  const stopAnimation = useCallback((resetAngle = false) => {
    spinTokenRef.current += 1;
    isAnimating.current = false;
    animationRef.current?.stop();
    animationRef.current = null;
    spinValue.stopAnimation();
    if (resetAngle) {
      spinValue.setValue(0);
    }
  }, [spinValue]);

  useEffect(() => {
    const songChanged = prevMusicIdRef.current !== musicInfo.id;
    prevMusicIdRef.current = musicInfo.id;
    if (!isCoverSpin) {
      stopAnimation(true);
      return;
    }
    if (songChanged) {
      stopAnimation(true);
    }
    if (isPlay) {
      startAnimation();
    } else {
      stopAnimation(false);
    }
  }, [isPlay, isCoverSpin, musicInfo.id, startAnimation, stopAnimation]);

  useEffect(() => {
    return () => {
      stopAnimation(false);
    };
  }, [stopAnimation]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const imageContainerStyle = useMemo(() => {
    let imgWidth = Math.min(
      (winWidth * 0.45 - marginLeft - BTN_WIDTH) * 0.76,
      (winHeight - statusBarHeight - HEADER_HEIGHT) * 0.62,
    );
    imgWidth -= imgWidth * (global.lx.fontSize - 1) * 0.3;
    return {
      width: imgWidth,
      height: imgWidth,
      borderRadius: circle ? imgWidth / 2 : 4,
      elevation: 3,
      opacity: 1, // 直接设置为1，让动画引擎控制可见性
    };
  }, [winWidth, winHeight, statusBarHeight, circle]);

  const imageStyle = useMemo(() => ({
    width: '100%',
    height: '100%',
    borderRadius: imageContainerStyle.borderRadius,
  } as const), [imageContainerStyle.borderRadius]);

  let contentHeight = (winHeight - statusBarHeight - HEADER_HEIGHT) * 0.66;
  contentHeight -= contentHeight * (global.lx.fontSize - 1) * 0.2;

  return (
    <View style={{ ...styles.container, height: contentHeight }}>
      <View style={[styles.content, imageContainerStyle, { overflow: 'hidden' }]}>
        <Animated.View style={{ width: '100%', height: '100%', transform: isCoverSpin ? [{ rotate: spin }] : [] }}>
          <Image
            url={musicInfo.pic} // 直接使用 store 中的数据
            nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic}
            style={imageStyle}
          />
        </Animated.View>
      </View>
    </View>
  );
});

const styles = createStyle({
  container: {
    flexShrink: 1,
    flexGrow: 0,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  content: {
    backgroundColor: 'rgba(0,0,0,0)',
  },
});
