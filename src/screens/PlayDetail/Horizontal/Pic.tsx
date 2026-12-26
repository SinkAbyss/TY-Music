import { memo, useMemo } from 'react';
import { Animated, View } from 'react-native';
import { usePlayerMusicInfo, useIsPlay } from '@/store/player/hook';
import { useWindowSize } from '@/utils/hooks';
import { useScreenActive } from '@/navigation/screenRuntime';
import { useCoverSpin } from '../Vertical/Pic';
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
  const hidden = !useScreenActive(componentId);
  const spin = useCoverSpin(isCoverSpin, isPlay && !hidden, musicInfo.id);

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
