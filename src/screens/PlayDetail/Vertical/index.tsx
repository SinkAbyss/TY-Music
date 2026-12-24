import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  AppState,
  PanResponder,
  StatusBar as RNStatusBar,
  TouchableOpacity,
  View,
} from 'react-native'
import { Navigation } from 'react-native-navigation'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'
import { pop, navigations } from '@/navigation'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useStatusbarHeight } from '@/store/common/hook'
import { useIsPlay, usePlayMusicInfo, useProgress, useStatusText } from '@/store/player/hook'
import { useIsWyLiked } from '@/store/user/hook'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { useWindowSize } from '@/utils/hooks'
import { useBufferProgress } from '@/plugins/player'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import themeState from '@/store/theme/state'
import { updateSetting } from '@/core/common'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { isOneDriveMusicInfo } from '@/core/oneDrive/utils'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { createStyle, toast } from '@/utils/tools'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import ProgressBar from '@/components/player/ProgressBar'
import SettingPopup, { type SettingPopupType } from '../components/SettingPopup'
import PlayDetailMenu, { type PlayDetailMenuType, type SelectInfo } from '../components/PlayDetailMenu'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import MusicDownloadModal, { type MusicDownloadModalType } from '@/screens/Home/Views/Mylist/MusicList/MusicDownloadModal'
import SimilarSongsModal, { type SimilarSongsModalType } from '@/components/SimilarSongsModal'
import SongInfoModal, { type SongInfoModalType } from '@/components/SongInfoModal'
import { type Position } from '@/screens/Home/Views/Mylist/MusicList/ListMenu'
import { handleDislikeMusic, handleShare, handleShowMusicSourceDetail } from '@/screens/Home/Views/Mylist/MusicList/listAction'
import { handleLikeMusic, handleShowAlbumDetail, handleShowArtistDetail } from '@/components/OnlineList/listAction'
import { getMvUrl } from '@/utils/musicSdk/wy/mv.js'
import CoverBackdrop, { usePlayDetailPalette } from './components/CoverBackdrop'
import { usePlayMode } from './components/usePlayMode'
import Marquee from './components/Marquee'
import Pic from './Pic'
import Lyric from './Lyric'
import SongInfoPage from './SongInfoPage'
import QueueSheet from './QueueSheet'

const PAGE_INFO = 0
const PAGE_COVER = 1
const PAGE_LYRIC = 2

const LyricPage = memo(({ activeIndex }: { activeIndex: number }) => {
  const initedRef = useRef(activeIndex === PAGE_LYRIC)
  if (activeIndex === PAGE_LYRIC && !initedRef.current) initedRef.current = true
  const lyric = useMemo(() => <Lyric />, [])
  return initedRef.current ? lyric : null
})

const InfoPageWrapper = memo(({ activeIndex, onOpenSetting }: { activeIndex: number; onOpenSetting: () => void }) => {
  const initedRef = useRef(activeIndex === PAGE_INFO)
  if (activeIndex === PAGE_INFO && !initedRef.current) initedRef.current = true
  return initedRef.current ? <SongInfoPage onOpenSetting={onOpenSetting} /> : null
})

const CompactLyricPlayer = memo(({ onScrubStateChange }: { onScrubStateChange: (dragging: boolean) => void }) => {
  const palette = usePlayDetailPalette()
  const isPlay = useIsPlay()
  const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()
  const buffered = useBufferProgress()

  return (
    <View style={styles.lyricFooter}>
      <ProgressBar
        minimal
        progress={progress}
        duration={maxPlayTime}
        buffered={buffered}
        trackColor={palette.trackBg}
        bufferedColor={palette.trackBuffered}
        activeColor={palette.trackFill}
        onDragStateChange={onScrubStateChange}
      />
      <View style={styles.timeRow}>
        <Text size={11} color={palette.textSecondary}>{nowPlayTimeStr}</Text>
        <Text size={11} color={palette.textSecondary}>{maxPlayTimeStr}</Text>
      </View>
      <View style={styles.compactControls}>
        <TouchableOpacity activeOpacity={0.65} style={styles.compactBtn} onPress={() => { void playPrev() }}>
          <SvgIcon name="skip-prev" size={24} color={palette.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.compactPlayBtn, { backgroundColor: palette.playBtnBg }]}
          onPress={togglePlay}
        >
          <SvgIcon name={isPlay ? 'pause-solid' : 'play-solid'} size={24} color={palette.playBtnIcon} />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.65} style={styles.compactBtn} onPress={() => { void playNext() }}>
          <SvgIcon name="skip-next" size={24} color={palette.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  )
})

const CoverPlayerControls = memo(({
  componentId,
  musicInfo,
  onOpenQueue,
  onShowMenu,
  onScrubStateChange,
  moreBtnRef,
}: {
  componentId: string
  musicInfo: LX.Music.MusicInfo | null
  onOpenQueue: () => void
  onShowMenu: () => void
  onScrubStateChange: (dragging: boolean) => void
  moreBtnRef: React.RefObject<TouchableOpacity>
}) => {
  const theme = useTheme()
  const palette = usePlayDetailPalette()
  const isPlay = useIsPlay()
  const statusText = useStatusText()
  const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()
  const buffered = useBufferProgress()
  const { iconName: playModeIcon, cyclePlayMode } = usePlayMode()

  const songId = musicInfo && musicInfo.source === 'wy' ? String(musicInfo.meta.songId) : ''
  const isLiked = useIsWyLiked(songId)
  const isOneDrive = isOneDriveMusicInfo(musicInfo)
  const isLocal = Boolean(musicInfo && musicInfo.source === 'local' && !isOneDrive)
  const showHeart = Boolean(musicInfo && musicInfo.source === 'wy')
  const showComment = Boolean(musicInfo && !isLocal && !isOneDrive)

  const handleArtistPress = useCallback(() => {
    if (!musicInfo || musicInfo.source !== 'wy') return
    const firstArtist = musicInfo.artists?.[0]
    if (firstArtist?.id) {
      navigations.pushArtistDetailScreen(componentId, {
        id: String(firstArtist.id),
        name: firstArtist.name,
      })
    }
  }, [componentId, musicInfo])

  const handleToggleLike = useCallback(() => {
    if (!musicInfo || musicInfo.source !== 'wy') return
    handleLikeMusic(musicInfo as LX.Music.MusicInfoOnline)
  }, [musicInfo])

  const handleOpenComment = useCallback(() => {
    navigations.pushCommentScreen(componentId)
  }, [componentId])

  return (
    <View style={styles.coverControls} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
      {/* 歌名 + 歌手 + 右侧红心与更多菜单 */}
      <View style={styles.trackMetaRow}>
        <View style={styles.trackMetaLeft}>
          <View style={styles.trackTitleWrap}>
            <Marquee size={21} color={palette.textPrimary} style={styles.trackTitle}>
              {musicInfo?.name || '天依音乐'}
            </Marquee>
          </View>
          <TouchableOpacity
            activeOpacity={musicInfo?.source === 'wy' && musicInfo.artists?.[0]?.id ? 0.7 : 1}
            disabled={!(musicInfo?.source === 'wy' && musicInfo.artists?.[0]?.id)}
            onPress={handleArtistPress}
            style={styles.artistTouch}
          >
            <Text size={13} color={palette.textSecondary} numberOfLines={1}>
              {musicInfo?.singer || ''}
              {musicInfo?.meta?.albumName ? ` · ${musicInfo.meta.albumName}` : ''}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.trackMetaActions}>
          {showHeart ? (
            <TouchableOpacity activeOpacity={0.7} style={styles.metaIconBtn} onPress={handleToggleLike}>
              <SvgIcon
                name={isLiked ? 'heart-filled' : 'heart-outline'}
                size={22}
                color={isLiked ? theme['c-liked'] : palette.textPrimary}
              />
            </TouchableOpacity>
          ) : null}
          {musicInfo ? (
            <TouchableOpacity
              ref={moreBtnRef}
              activeOpacity={0.7}
              style={styles.metaIconBtn}
              onPress={onShowMenu}
            >
              <SvgIcon name="dots-vertical" size={21} color={palette.textPrimary} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* 细长无冗余圆点进度条与起止时间 */}
      <View style={styles.progressSection}>
        <ProgressBar
          minimal
          progress={progress}
          duration={maxPlayTime}
          buffered={buffered}
          trackColor={palette.trackBg}
          bufferedColor={palette.trackBuffered}
          activeColor={palette.trackFill}
          onDragStateChange={onScrubStateChange}
        />
        <View style={styles.timeRow}>
          <Text size={11} color={palette.textSecondary}>{nowPlayTimeStr}</Text>
          {statusText ? (
            <Text size={11} color={palette.textMuted} numberOfLines={1} style={styles.statusInline}>
              {statusText}
            </Text>
          ) : null}
          <Text size={11} color={palette.textSecondary}>{maxPlayTimeStr}</Text>
        </View>
      </View>

      {/* 居中三键播控 */}
      <View style={styles.transportRow}>
        <TouchableOpacity activeOpacity={0.65} style={styles.skipBtn} onPress={() => { void playPrev() }}>
          <SvgIcon name="skip-prev" size={30} color={palette.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.82}
          style={[styles.playCircleBtn, { backgroundColor: palette.playBtnBg }]}
          onPress={togglePlay}
        >
          <SvgIcon name={isPlay ? 'pause-solid' : 'play-solid'} size={30} color={palette.playBtnIcon} />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.65} style={styles.skipBtn} onPress={() => { void playNext() }}>
          <SvgIcon name="skip-next" size={30} color={palette.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* 底部三枚精简操作：播放模式 / 评论 / 播放队列 */}
      <View style={styles.bottomActionsRow}>
        <TouchableOpacity
          activeOpacity={0.65}
          style={styles.bottomActionBtn}
          onPress={() => { void cyclePlayMode() }}
        >
          {playModeIcon.startsWith('svg:') ? (
            <SvgIcon name={playModeIcon.slice(4)} size={21} color={palette.textSecondary} />
          ) : (
            <Icon name={playModeIcon} size={20} color={palette.textSecondary} />
          )}
        </TouchableOpacity>

        {showComment ? (
          <TouchableOpacity activeOpacity={0.65} style={styles.bottomActionBtn} onPress={handleOpenComment}>
            <SvgIcon name="comment-bubble" size={21} color={palette.textSecondary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.bottomActionBtn} />
        )}

        <TouchableOpacity activeOpacity={0.65} style={styles.bottomActionBtn} onPress={onOpenQueue}>
          <SvgIcon name="queue-list" size={21} color={palette.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  )
})

export default memo(({ componentId }: { componentId: string }) => {
  const t = useI18n()
  const palette = usePlayDetailPalette()
  const statusBarHeight = useStatusbarHeight()
  const { height: winHeight } = useWindowSize()
  const playMusicInfo = usePlayMusicInfo()
  const downloadEnable = useSettingValue('download.enable')

  const musicInfo = useMemo<LX.Music.MusicInfo | null>(() => {
    const raw = playMusicInfo.musicInfo
    if (!raw) return null
    return 'progress' in raw ? raw.metadata.musicInfo : raw
  }, [playMusicInfo.musicInfo])

  const initialPage = useRef(settingState.setting['playDetail.lastPage'] === 1 ? PAGE_LYRIC : PAGE_COVER)
  const [pageIndex, setPageIndex] = useState(initialPage.current)
  const pageIndexRef = useRef(initialPage.current)
  const [queueVisible, setQueueVisible] = useState(false)
  const queueVisibleRef = useRef(false)
  queueVisibleRef.current = queueVisible
  const [isScrubbing, setIsScrubbing] = useState(false)
  const isScrubbingRef = useRef(false)

  const handleScrubStateChange = useCallback((dragging: boolean) => {
    isScrubbingRef.current = dragging
    setIsScrubbing(dragging)
  }, [])

  const pagerViewRef = useRef<PagerView>(null)
  const settingPopupRef = useRef<SettingPopupType>(null)
  const menuRef = useRef<PlayDetailMenuType>(null)
  const moreBtnRef = useRef<TouchableOpacity>(null)
  const musicAddModalRef = useRef<MusicAddModalType>(null)
  const musicDownloadModalRef = useRef<MusicDownloadModalType>(null)
  const similarSongsModalRef = useRef<SimilarSongsModalType>(null)
  const songInfoModalRef = useRef<SongInfoModalType>(null)

  const dismissY = useRef(new Animated.Value(0)).current
  const dismissingRef = useRef(false)
  const [isDraggingDismiss, setIsDraggingDismiss] = useState(false)
  const verticalGestureMode = useRef<'dismiss' | 'queue' | null>(null)
  const showLyricRef = useRef(initialPage.current === PAGE_LYRIC)
  const isScreenFocusedRef = useRef(true)
  const immersiveDarkRef = useRef(palette.immersiveDark)
  immersiveDarkRef.current = palette.immersiveDark

  const resetDismissVisual = useCallback(() => {
    dismissingRef.current = false
    setIsDraggingDismiss(false)
    dismissY.setValue(0)
  }, [dismissY])

  const handleDismiss = useCallback((instantPop = false) => {
    if (dismissingRef.current) return
    dismissingRef.current = true
    if (!instantPop) {
      void pop(componentId).catch(resetDismissVisual)
      return
    }
    setIsDraggingDismiss(true)
    Animated.timing(dismissY, {
      toValue: Math.max(winHeight, 1),
      duration: 190,
      useNativeDriver: true,
    }).start(() => {
      void pop(componentId, { animations: { pop: { enabled: false } } }).catch(resetDismissVisual)
    })
  }, [dismissY, winHeight, componentId, resetDismissVisual])

  const handleOpenQueue = useCallback(() => {
    setQueueVisible(true)
  }, [])

  const handleCloseQueue = useCallback(() => {
    setQueueVisible(false)
  }, [])

  const handleOpenSetting = useCallback(() => {
    settingPopupRef.current?.show()
  }, [])

  const onPageSelected = useCallback(({ nativeEvent }: PagerViewOnPageSelectedEvent) => {
    const pos = nativeEvent.position
    pageIndexRef.current = pos
    setPageIndex(pos)
    if (pos === PAGE_COVER) {
      updateSetting({ 'playDetail.lastPage': 0 })
    } else if (pos === PAGE_LYRIC) {
      updateSetting({ 'playDetail.lastPage': 1 })
    }
    showLyricRef.current = pos === PAGE_LYRIC
    if (showLyricRef.current) {
      screenkeepAwake()
    } else {
      screenUnkeepAwake()
    }
  }, [])

  const jumpToPage = useCallback((idx: number) => {
    pagerViewRef.current?.setPage(idx)
  }, [])

  const syncStatusBarOption = useCallback((immersiveDark: boolean) => {
    Navigation.mergeOptions(componentId, {
      statusBar: {
        drawBehind: true,
        visible: true,
        style: immersiveDark ? 'light' : 'dark',
        backgroundColor: 'transparent',
      },
    })
  }, [componentId])

  useEffect(() => {
    syncStatusBarOption(palette.immersiveDark)
  }, [palette.immersiveDark, syncStatusBarOption])

  useEffect(() => {
    if (showLyricRef.current && isScreenFocusedRef.current) screenkeepAwake()
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (showLyricRef.current && isScreenFocusedRef.current) screenkeepAwake()
      } else if (state === 'background') {
        screenUnkeepAwake()
      }
    })
    const appearSub = Navigation.events().registerComponentDidAppearListener((event) => {
      if (event.componentId !== componentId) return
      isScreenFocusedRef.current = true
      syncStatusBarOption(immersiveDarkRef.current)
      if (showLyricRef.current && AppState.currentState === 'active') screenkeepAwake()
    })
    const disappearSub = Navigation.events().registerComponentDidDisappearListener((event) => {
      if (event.componentId !== componentId) return
      isScreenFocusedRef.current = false
      screenUnkeepAwake()
    })
    return () => {
      appearSub.remove()
      disappearSub.remove()
      appStateSub.remove()
      screenUnkeepAwake()
      RNStatusBar.setBarStyle(themeState.theme.isDark ? 'light-content' : 'dark-content')
    }
  }, [componentId, syncStatusBarOption])

  // 封面页与顶栏支持跟手下拉收起；封面页支持上划直达沉浸式播放队列。
  const createVerticalPanResponder = (allowUpForQueue: boolean) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, gs) => {
        if (queueVisibleRef.current || dismissingRef.current || isScrubbingRef.current) return false
        if (allowUpForQueue && pageIndexRef.current !== PAGE_COVER) return false
        const absDy = Math.abs(gs.dy)
        const absDx = Math.abs(gs.dx)
        if (absDy < 14 || absDy <= absDx * 1.45) return false
        if (gs.dy > 0) {
          verticalGestureMode.current = 'dismiss'
          return true
        }
        if (allowUpForQueue && gs.dy < 0) {
          verticalGestureMode.current = 'queue'
          return true
        }
        return false
      },
      onPanResponderGrant: () => {
        if (verticalGestureMode.current === 'dismiss') {
          setIsDraggingDismiss(true)
        }
      },
      onPanResponderReject: () => {
        verticalGestureMode.current = null
        setIsDraggingDismiss(false)
      },
      onPanResponderMove: (_evt, gs) => {
        if (verticalGestureMode.current === 'dismiss') {
          dismissY.setValue(Math.max(0, gs.dy))
        }
      },
      onPanResponderRelease: (_evt, gs) => {
        const mode = verticalGestureMode.current
        verticalGestureMode.current = null
        if (mode === 'dismiss') {
          if (gs.dy > 110 || gs.vy > 0.65) {
            handleDismiss(true)
          } else {
            Animated.spring(dismissY, {
              toValue: 0,
              damping: 22,
              stiffness: 260,
              useNativeDriver: true,
            }).start(() => {
              setIsDraggingDismiss(false)
            })
          }
        } else if (mode === 'queue') {
          if (gs.dy < -55 || gs.vy < -0.55) {
            handleOpenQueue()
          }
        }
      },
      onPanResponderTerminate: () => {
        verticalGestureMode.current = null
        Animated.spring(dismissY, {
          toValue: 0,
          damping: 22,
          stiffness: 260,
          useNativeDriver: true,
        }).start(() => {
          setIsDraggingDismiss(false)
        })
      },
    })

  const headerPanResponder = useMemo(() => createVerticalPanResponder(false), [handleDismiss, handleOpenQueue, dismissY])
  const coverPanResponder = useMemo(() => createVerticalPanResponder(true), [handleDismiss, handleOpenQueue, dismissY])

  const handleShowMenu = useCallback(() => {
    const raw = playerState.playMusicInfo.musicInfo
    if (!raw) return
    moreBtnRef.current?.measure((_fx, _fy, width, height, px, py) => {
      const position: Position = {
        x: Math.ceil(px),
        y: Math.ceil(py),
        w: Math.ceil(width),
        h: Math.ceil(height),
      }
      menuRef.current?.show({ musicInfo: 'progress' in raw ? raw.metadata.musicInfo : raw }, position)
    })
  }, [])

  const onSongInfo = useCallback((info: SelectInfo) => {
    songInfoModalRef.current?.show(info.musicInfo)
  }, [])
  const onAdd = useCallback((info: SelectInfo) => {
    musicAddModalRef.current?.show({
      musicInfo: info.musicInfo,
      isMove: false,
      listId: playerState.playMusicInfo.listId!,
    })
  }, [])
  const onDownload = useCallback((info: SelectInfo) => {
    if (settingState.setting['download.enable']) {
      musicDownloadModalRef.current?.show(info.musicInfo)
    }
  }, [])
  const onCopyName = useCallback((info: SelectInfo) => {
    handleShare(info.musicInfo)
  }, [])
  const onArtistDetail = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source !== 'local') {
      handleShowArtistDetail(componentId, info.musicInfo)
    }
  }, [componentId])
  const onAlbumDetail = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source !== 'local') {
      handleShowAlbumDetail(componentId, info.musicInfo)
    }
  }, [componentId])
  const onSimilarSongs = useCallback((info: SelectInfo) => {
    similarSongsModalRef.current?.show(info.musicInfo)
  }, [])
  const onMusicSourceDetail = useCallback((info: SelectInfo) => {
    void handleShowMusicSourceDetail(info.musicInfo)
  }, [])
  const onDislikeMusic = useCallback((info: SelectInfo) => {
    void handleDislikeMusic(info.musicInfo)
  }, [])
  const onPlayMv = useCallback((info: SelectInfo) => {
    const mvId = 'mv' in info.musicInfo.meta ? info.musicInfo.meta.mv : null
    if (!mvId) return
    getMvUrl(mvId).then(data => {
      global.app_event.showVideoPlayer(data.url)
    }).catch(err => {
      toast(err.message || '获取MV失败')
    })
  }, [])
  const onLike = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source === 'wy') {
      handleLikeMusic(info.musicInfo as LX.Music.MusicInfoOnline)
    }
  }, [])

  const cardScale = dismissY.interpolate({
    inputRange: [0, Math.max(winHeight, 1)],
    outputRange: [1, 0.92],
    extrapolate: 'clamp',
  })

  const pageLabels = useMemo(
    () => [
      { idx: PAGE_INFO, label: t('play_detail_page_info') },
      { idx: PAGE_COVER, label: t('play_detail_page_cover') },
      { idx: PAGE_LYRIC, label: t('play_detail_page_lyric') },
    ],
    [t],
  )

  return (
    <View style={styles.dismissBackdrop}>
      <Animated.View
        style={[
          styles.animatedShell,
          isDraggingDismiss ? styles.animatedShellDragging : null,
          {
            transform: [{ translateY: dismissY }, { scale: cardScale }],
          },
        ]}
      >
        <CoverBackdrop>
          {/* 极简顶栏 */}
          <View
            style={[styles.topBar, { paddingTop: statusBarHeight + 6 }]}
            nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_header}
            {...headerPanResponder.panHandlers}
          >
            <TouchableOpacity activeOpacity={0.7} style={styles.topBtn} onPress={() => handleDismiss(false)}>
              <SvgIcon name="chevron-down" size={24} color={palette.textPrimary} />
            </TouchableOpacity>

            {pageIndex === PAGE_COVER ? (
              <View style={styles.pageDots}>
                {pageLabels.map(item => {
                  const active = pageIndex === item.idx
                  return (
                    <TouchableOpacity
                      key={item.idx}
                      activeOpacity={0.7}
                      onPress={() => jumpToPage(item.idx)}
                      style={[
                        styles.pageDotBtn,
                        active ? { backgroundColor: palette.surfaceGlassStrong } : null,
                      ]}
                    >
                      <Text
                        size={11}
                        color={active ? palette.textPrimary : palette.textMuted}
                        style={active ? styles.activeDotText : undefined}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            ) : (
              <View style={styles.compactHeaderTitle}>
                <Text size={15} color={palette.textPrimary} style={styles.compactTitleText} numberOfLines={1}>
                  {musicInfo?.name || ''}
                </Text>
                <Text size={11} color={palette.textSecondary} numberOfLines={1}>
                  {musicInfo?.singer || ''}
                </Text>
              </View>
            )}

            {pageIndex === PAGE_COVER ? (
              <View style={styles.topBtn} />
            ) : (
              <TouchableOpacity activeOpacity={0.7} style={styles.topBtn} onPress={handleOpenSetting}>
                <SvgIcon name="sliders" size={20} color={palette.textPrimary} />
              </TouchableOpacity>
            )}
          </View>

          {/* 四向手势主内容区：左=信息(右划进入) · 中=封面主屏 · 右=歌词(左划进入) */}
          <PagerView
            ref={pagerViewRef}
            initialPage={initialPage.current}
            onPageSelected={onPageSelected}
            scrollEnabled={!queueVisible && !isScrubbing}
            style={styles.pagerView}
          >
            <View key="info" collapsable={false} style={styles.page}>
              <InfoPageWrapper activeIndex={pageIndex} onOpenSetting={handleOpenSetting} />
            </View>

            <View
              key="cover"
              collapsable={false}
              style={styles.coverPage}
              {...coverPanResponder.panHandlers}
            >
              <View style={styles.coverArtWrap}>
                <Pic componentId={componentId} />
              </View>
              <CoverPlayerControls
                componentId={componentId}
                musicInfo={musicInfo}
                onOpenQueue={handleOpenQueue}
                onShowMenu={handleShowMenu}
                onScrubStateChange={handleScrubStateChange}
                moreBtnRef={moreBtnRef}
              />
            </View>

            <View key="lyric" collapsable={false} style={styles.page}>
              <LyricPage activeIndex={pageIndex} />
              <CompactLyricPlayer onScrubStateChange={handleScrubStateChange} />
            </View>
          </PagerView>

          <QueueSheet visible={queueVisible} onClose={handleCloseQueue} />
        </CoverBackdrop>
      </Animated.View>

      <SettingPopup ref={settingPopupRef} direction="vertical" />
      <PlayDetailMenu
        ref={menuRef}
        onSongInfo={onSongInfo}
        onAdd={onAdd}
        onLike={onLike}
        onDownload={onDownload}
        onCopyName={onCopyName}
        onArtistDetail={onArtistDetail}
        onAlbumDetail={onAlbumDetail}
        onSimilarSongs={onSimilarSongs}
        onMusicSourceDetail={onMusicSourceDetail}
        onDislikeMusic={onDislikeMusic}
        onPlayMv={onPlayMv}
      />
      <MusicAddModal ref={musicAddModalRef} />
      {downloadEnable ? (
        <MusicDownloadModal ref={musicDownloadModalRef} onDownloadInfo={() => {}} />
      ) : null}
      <SimilarSongsModal ref={similarSongsModalRef} />
      <SongInfoModal ref={songInfoModalRef} />
    </View>
  )
})

const styles = createStyle({
  dismissBackdrop: {
    flex: 1,
    backgroundColor: '#05070c',
  },
  animatedShell: {
    flex: 1,
    overflow: 'hidden',
  },
  animatedShellDragging: {
    borderRadius: 26,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 6,
    minHeight: 46,
  },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pageDotBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeDotText: {
    fontWeight: '600',
  },
  compactHeaderTitle: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 1,
  },
  compactTitleText: {
    fontWeight: '600',
  },
  pagerView: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  coverPage: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 18,
  },
  coverArtWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  coverControls: {
    paddingHorizontal: 26,
    gap: 14,
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trackMetaLeft: {
    flex: 1,
    gap: 4,
  },
  trackTitleWrap: {
    width: '100%',
    height: 30,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  trackTitle: {
    fontWeight: '700',
  },
  artistTouch: {
    alignSelf: 'flex-start',
  },
  trackMetaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSection: {
    gap: 2,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusInline: {
    flex: 1,
    textAlign: 'center',
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
    paddingVertical: 4,
  },
  skipBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircleBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  bottomActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 4,
  },
  bottomActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricFooter: {
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 20,
    gap: 6,
  },
  compactControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    paddingTop: 2,
  },
  compactBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactPlayBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
