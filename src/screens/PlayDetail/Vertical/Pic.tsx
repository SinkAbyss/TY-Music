import { memo, useEffect, useMemo, useRef, useCallback, useState } from 'react';
import { View, Animated, Easing, TouchableWithoutFeedback } from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import { useIsPlay, usePlayMusicInfo, usePlayerMusicInfo } from '@/store/player/hook';
import { useWindowSize } from '@/utils/hooks';
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant';
import { HEADER_HEIGHT } from './components/Header';
import { usesImmersiveBackdropCover } from './components/CoverBackdrop';
import Image from '@/components/common/Image';
import { SvgIcon } from '@/components/common/SvgIcon';
import { useStatusbarHeight } from '@/store/common/hook';
import { useSettingValue } from '@/store/setting/hook';
import { createStyle, toast, requestStoragePermission } from '@/utils/tools';
import Menu, { type MenuType, type Menus } from '@/components/common/Menu';
import { addTask } from '@/core/download';
import RNFetchBlob from 'rn-fetch-blob';
import { getPicUrl } from '@/core/music/online';
import { getFileExtensionFromUrl } from '@/screens/Home/Views/Mylist/MusicList/download/utils';
import settingState from '@/store/setting/state';
import { PLAY_DETAIL_COVER_RADIUS } from '../coverGeometry';

export default memo(
  ({
    componentId,
    coverSize,
    hidden = false,
  }: {
    componentId: string;
    coverSize?: number;
    hidden?: boolean;
  }) => {
  const musicInfo = usePlayMusicInfo();
  const playerMusicInfo = usePlayerMusicInfo();
  const { width: winWidth, height: winHeight } = useWindowSize();
  const statusBarHeight = useStatusbarHeight();
  const isPlay = useIsPlay();
  const style = useSettingValue('playDetail.style');
  const background = useSettingValue('theme.playerBackground');
  const playerBgPicPath = useSettingValue('theme.playerBgPicPath');
  const isCoverSpin = useSettingValue('playDetail.isCoverSpin') && style === 'circle';
  const spinValue = useRef(new Animated.Value(0)).current;
  const animationRef = useRef<Animated.CompositeAnimation | null>(null);
  const isAnimating = useRef(false);
  const spinTokenRef = useRef(0);
  const prevMusicIdRef = useRef<string | undefined>(musicInfo.musicInfo?.id);
  const menuRef = useRef<MenuType>(null);
  const coverRef = useRef<View>(null);
  const [menuVisible, setMenuVisible] = useState(false);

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
    const currentId = musicInfo.musicInfo?.id;
    const songChanged = prevMusicIdRef.current !== currentId;
    prevMusicIdRef.current = currentId;

    if (!isCoverSpin) {
      // 关闭唱片旋转时必须立刻归零角度，避免圆角方形封面卡在倾斜角度。
      stopAnimation(true);
      return;
    }
    if (songChanged) {
      stopAnimation(true);
    }
    if (isPlay && !hidden) {
      startAnimation();
    } else {
      stopAnimation(false);
    }
  }, [isPlay, isCoverSpin, hidden, musicInfo.musicInfo?.id, startAnimation, stopAnimation]);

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
    const imgWidth =
      coverSize ?? Math.min(winWidth * 0.80, (winHeight - statusBarHeight - HEADER_HEIGHT) * 0.44);
    return {
      width: imgWidth,
      height: imgWidth,
      borderRadius: style === 'circle' ? imgWidth / 2 : PLAY_DETAIL_COVER_RADIUS,
      elevation: hidden ? 0 : 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: hidden ? 0 : 0.36,
      shadowRadius: 20,
      opacity: hidden ? 0 : 1,
    };
  }, [coverSize, hidden, statusBarHeight, winHeight, winWidth, style]);

  const imageStyle = useMemo(() => ({
    width: '100%',
    height: '100%',
    borderRadius: imageContainerStyle.borderRadius,
  } as any), [imageContainerStyle.borderRadius]);

  const menus = useMemo((): Menus => [
    { action: 'download_song', label: '下载歌曲' },
    { action: 'download_pic', label: '下载封面' },
  ], []);

  const handleLongPress = () => {
    if (!coverRef.current) return;
    coverRef.current.measure((x, y, w, h, px, py) => {
      setMenuVisible(true);
      requestAnimationFrame(() => {
        menuRef.current?.show({ x: px, y: py, w, h });
      });
    });
  };

  const handleMenuPress = ({ action }: typeof menus[number]) => {
    switch (action) {
      case 'download_song':
        if (musicInfo.musicInfo) {
          const quality = settingState.setting['player.playQuality'];
          addTask(musicInfo.musicInfo as LX.Music.MusicInfo, quality);
        }
        break;
      case 'download_pic':
        if (musicInfo.musicInfo) {
          void (async () => {
            try {
              const isGranted = await requestStoragePermission();
              if (isGranted === false) {
                toast('没有存储权限，无法下载', 'short');
                return;
              }

              toast('正在下载封面...', 'short');
              const picUrl = await getPicUrl({ musicInfo: musicInfo.musicInfo as LX.Music.MusicInfoOnline, isRefresh: true });
              const extension = getFileExtensionFromUrl(picUrl);
              const picBaseDir = RNFetchBlob.fs.dirs.PictureDir || RNFetchBlob.fs.dirs.DownloadDir;
              const downloadDir = `${picBaseDir}/LX-N-Music`;
              const mInfo = musicInfo.musicInfo as LX.Music.MusicInfo;
              const fileName = `${mInfo.name}_${mInfo.singer}.${extension}`.replace(/[\\/:*?"<>|]/g, '_');
              const filePath = `${downloadDir}/${fileName}`;

              const exists = await RNFetchBlob.fs.exists(downloadDir);
              if (!exists) {
                try {
                  await RNFetchBlob.fs.mkdir(downloadDir);
                } catch (e) {
                  console.warn('mkdir failed');
                }
              }

              const targetPath = (await RNFetchBlob.fs.exists(downloadDir)) ? filePath : `${picBaseDir}/${fileName}`;

              await RNFetchBlob.config({ path: targetPath }).fetch('GET', picUrl);
              await RNFetchBlob.fs.scanFile([{ path: targetPath }]);
              toast(`封面已保存到: ${targetPath}`, 'long');
            } catch (err: any) {
              toast(`下载封面失败: ${err.message}`, 'long');
            }
          })();
        }
        break;
    }
  };

  const coverUrl =
    playerMusicInfo.pic ||
    (musicInfo.musicInfo
      ? 'progress' in musicInfo.musicInfo
        ? musicInfo.musicInfo.metadata.musicInfo.meta?.picUrl
        : musicInfo.musicInfo.meta?.picUrl
      : undefined);
  const immersive = usesImmersiveBackdropCover(style, background, playerBgPicPath, coverUrl);

  return (
    <View style={[styles.container, coverSize ? styles.containerExact : null]}>
      <TouchableWithoutFeedback onLongPress={handleLongPress} disabled={hidden}>
        <View
          ref={coverRef}
          collapsable={false}
          style={immersive
            ? { width: imageContainerStyle.width, height: imageContainerStyle.height }
            : [styles.shadowWrap, imageContainerStyle]}
        >
          {!immersive && (
            <View style={[styles.clipWrap, { borderRadius: imageContainerStyle.borderRadius }]}>
              <Animated.View
                style={{
                  width: '100%',
                  height: '100%',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: isCoverSpin ? [{ rotate: spin }] : [],
                }}
              >
                {coverUrl ? (
                  <Image
                    url={coverUrl}
                    transition="none"
                    priority={FastImage.priority.high}
                    nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic}
                    style={imageStyle}
                  />
                ) : (
                  <SvgIcon name="album-disc" size={56} color="rgba(255,255,255,0.68)" />
                )}
              </Animated.View>
            </View>
          )}
        </View>
      </TouchableWithoutFeedback>
      {menuVisible && <Menu ref={menuRef} menus={menus} onPress={handleMenuPress} onHide={() => setMenuVisible(false)} />}
    </View>
  );
},
);

const styles = createStyle({
  container: {
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  containerExact: {
    paddingVertical: 0,
  },
  shadowWrap: {
    backgroundColor: 'rgba(18, 24, 36, 0.35)',
  },
  clipWrap: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
});
