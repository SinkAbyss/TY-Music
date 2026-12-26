import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

export function useCoverSpin(enabled: boolean, playing: boolean, musicId: string | null | undefined) {
  const spinValue = useRef(new Animated.Value(0)).current;
  const spinTokenRef = useRef(musicId);

  useLayoutEffect(() => {
    if (!enabled || spinTokenRef.current !== musicId) {
      spinTokenRef.current = musicId;
      spinValue.setOffset(0);
      spinValue.setValue(0);
    }
    if (!enabled || !playing) return;

    // 将暂停时的角度保留为偏移量，让原生循环每次都从 0 到 1 转满一圈。
    spinValue.extractOffset();
    const loop = Animated.loop(Animated.timing(spinValue, {
      toValue: 1,
      duration: 25000,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    loop.start();
    return () => loop.stop();
  }, [enabled, playing, musicId, spinValue]);

  return useMemo(() => spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  }), [spinValue]);
}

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
  const spin = useCoverSpin(isCoverSpin, isPlay && !hidden, musicInfo.musicInfo?.id);
  const menuRef = useRef<MenuType>(null);
  const coverRef = useRef<View>(null);
  const [menuVisible, setMenuVisible] = useState(false);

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
                  <>
                    <SvgIcon name="album-disc" size={56} color="rgba(255,255,255,0.68)" />
                    {style === 'circle' && <View style={styles.discMark} />}
                  </>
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
  discMark: {
    position: 'absolute',
    top: '20%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.68)',
  },
  clipWrap: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
});
