import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Animated,
  AppState,
  BackHandler,
  Easing,
  type GestureResponderHandlers,
  PanResponder,
  StatusBar as RNStatusBar,
  TouchableOpacity,
  View,
} from 'react-native'
import { Navigation } from 'react-native-navigation'
import { pop, navigations } from '@/navigation'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useStatusbarHeight } from '@/store/common/hook'
import { useIsPlay, usePlayMusicInfo, useProgress, useStatusText } from '@/store/player/hook'
import { useIsWyLiked } from '@/store/user/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { useWindowSize } from '@/utils/hooks'
import { useBufferProgress } from '@/plugins/player'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import themeState from '@/store/theme/state'
import commonState from '@/store/common/state'
import { updateSetting } from '@/core/common'
import { addListMusics, removeListMusics } from '@/core/list'
import { getListMusicSync } from '@/utils/listManage'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { isOneDriveMusicInfo } from '@/core/oneDrive/utils'
import { LIST_IDS, NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { createStyle, toast } from '@/utils/tools'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import ProgressBar from '@/components/player/ProgressBar'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import TimeoutExitEditModal, {
  type TimeoutExitEditModalType,
  useTimeInfo,
} from '@/components/TimeoutExitEditModal'
import SettingPopup, { type SettingPopupType } from '../components/SettingPopup'
import PlayDetailMenu, { type PlayDetailMenuType, type SelectInfo } from '../components/PlayDetailMenu'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import MusicDownloadModal, {
  type MusicDownloadModalType,
} from '@/screens/Home/Views/Mylist/MusicList/MusicDownloadModal'
import SimilarSongsModal, { type SimilarSongsModalType } from '@/components/SimilarSongsModal'
import SongInfoModal, { type SongInfoModalType } from '@/components/SongInfoModal'
import { type Position } from '@/screens/Home/Views/Mylist/MusicList/ListMenu'
import {
  handleDislikeMusic,
  handleShare,
  handleShowMusicSourceDetail,
} from '@/screens/Home/Views/Mylist/MusicList/listAction'
import {
  handleLikeMusic,
  handleShowAlbumDetail,
  handleShowArtistDetail,
} from '@/components/OnlineList/listAction'
import { getMvUrl } from '@/utils/musicSdk/wy/mv.js'
import {
  DEFAULT_LOCAL_SHORTCUTS,
  DEFAULT_ONLINE_SHORTCUTS,
  getShortcutMeta,
  parsePlayDetailShortcuts,
  resolveVisiblePlayDetailShortcuts,
  type PlayDetailShortcutId,
} from '../shortcuts'
import {
  computeMorphCoverGeometry,
  PLAY_DETAIL_TOP_BAR_INNER_HEIGHT,
} from '../coverGeometry'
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
const SALT_EASING = Easing.bezier(0.22, 1, 0.36, 1)

export interface PlayDetailVerticalHandle {
  handleBackPress: () => boolean
  closeQueue: () => void
}

export interface PlayDetailVerticalProps {
  componentId: string
  overlayMode?: boolean
  overlayVisible?: boolean
  overlayActive?: boolean
  expandProgress?: Animated.Value
  morphCoverActive?: boolean
  openQueueSignal?: number
  onOverlayDismissDragStart?: () => void
  onOverlayDismissDragMove?: (dy: number) => void
  onOverlayDismissCancel?: () => void
  onRequestCloseOverlay?: (animated?: boolean) => void
  onPageIndexChange?: (page: number) => void
  onQueueVisibleChange?: (visible: boolean) => void
}

const LyricPage = memo(({ activeIndex }: { activeIndex: number }) => {
  const initedRef = useRef(activeIndex === PAGE_LYRIC)
  if (activeIndex === PAGE_LYRIC && !initedRef.current) initedRef.current = true
  const lyric = useMemo(() => <Lyric />, [])
  return initedRef.current ? lyric : null
})

const InfoPageWrapper = memo(
  ({ activeIndex, onOpenSetting }: { activeIndex: number; onOpenSetting: () => void }) => {
    const initedRef = useRef(activeIndex === PAGE_INFO)
    if (activeIndex === PAGE_INFO && !initedRef.current) initedRef.current = true
    return initedRef.current ? <SongInfoPage onOpenSetting={onOpenSetting} /> : null
  },
)

const CompactLyricPlayer = memo(
  ({ onScrubStateChange }: { onScrubStateChange: (dragging: boolean) => void }) => {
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
          <Text size={11} color={palette.textMuted} style={styles.tabularTime}>
            {nowPlayTimeStr}
          </Text>
          <Text size={11} color={palette.textMuted} style={styles.tabularTime}>
            {maxPlayTimeStr}
          </Text>
        </View>
        {/* 与主屏一致的无圆形底座纯净几何三键 */}
        <View style={styles.compactControls}>
          <TouchableOpacity
            activeOpacity={0.65}
            style={styles.compactBtn}
            onPress={() => {
              void playPrev()
            }}
          >
            <SvgIcon name="skip-prev" size={25} color={palette.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.compactPlayBtn}
            onPress={togglePlay}
          >
            <SvgIcon
              name={isPlay ? 'pause-solid' : 'play-solid'}
              size={34}
              color={palette.textPrimary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.65}
            style={styles.compactBtn}
            onPress={() => {
              void playNext()
            }}
          >
            <SvgIcon name="skip-next" size={25} color={palette.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    )
  },
)

const CoverPlayerControls = memo(
  ({
    componentId,
    musicInfo,
    onOpenQueue,
    onShowMenu,
    onScrubStateChange,
    onRunShortcut,
    moreBtnRef,
  }: {
    componentId: string
    musicInfo: LX.Music.MusicInfo | null
    onOpenQueue: () => void
    onShowMenu: () => void
    onScrubStateChange: (dragging: boolean) => void
    onRunShortcut: (id: PlayDetailShortcutId) => void
    moreBtnRef: React.RefObject<TouchableOpacity>
  }) => {
    const t = useI18n()
    const palette = usePlayDetailPalette()
    const isPlay = useIsPlay()
    const statusText = useStatusText()
    const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()
    const buffered = useBufferProgress()
    const { iconName: playModeIcon } = usePlayMode()
    const downloadEnable = useSettingValue('download.enable')
    const desktopLyricEnabled = useSettingValue('desktopLyric.enable')
    const onlineShortcutsRaw = useSettingValue('playDetail.shortcuts.online')
    const localShortcutsRaw = useSettingValue('playDetail.shortcuts.local')

    const songId = musicInfo && musicInfo.source === 'wy' ? String(musicInfo.meta.songId) : ''
    const isWyLiked = useIsWyLiked(songId)
    const isOneDrive = isOneDriveMusicInfo(musicInfo)
    const isLocal = Boolean(musicInfo && musicInfo.source === 'local' && !isOneDrive)
    const isWy = Boolean(musicInfo && musicInfo.source === 'wy')

    // 本地歌曲收藏状态（联动 LIST_IDS.LOVE）
    const [isLocalFav, setIsLocalFav] = useState(false)
    const refreshLocalFav = useCallback(() => {
      if (!musicInfo || !isLocal) {
        setIsLocalFav(false)
        return
      }
      const loveList = getListMusicSync(LIST_IDS.LOVE)
      setIsLocalFav(loveList.some(item => item.id === musicInfo.id))
    }, [musicInfo, isLocal])

    useEffect(() => {
      refreshLocalFav()
      if (!isLocal) return
      const onListChange = () => refreshLocalFav()
      global.app_event.on('myListMusicUpdate', onListChange)
      return () => {
        global.app_event.off('myListMusicUpdate', onListChange)
      }
    }, [isLocal, refreshLocalFav])

    const handleArtistPress = useCallback(() => {
      if (!musicInfo || musicInfo.source !== 'wy') return
      const firstArtist = musicInfo.artists?.[0]
      if (firstArtist?.id) {
        const pushTargetId =
          commonState.componentIds[commonState.componentIds.length - 1]?.id ?? componentId
        navigations.pushArtistDetailScreen(pushTargetId, {
          id: String(firstArtist.id),
          name: firstArtist.name,
        })
      }
    }, [componentId, musicInfo])

    const handleToggleFav = useCallback(() => {
      if (!musicInfo) return
      if (musicInfo.source === 'wy') {
        handleLikeMusic(musicInfo as LX.Music.MusicInfoOnline)
        return
      }
      if (isLocal) {
        if (isLocalFav) {
          void removeListMusics(LIST_IDS.LOVE, [musicInfo.id]).then(() => {
            setIsLocalFav(false)
            toast(t('play_detail_local_fav_removed'))
          })
        } else {
          void addListMusics(
            LIST_IDS.LOVE,
            [musicInfo],
            settingState.setting['list.addMusicLocationType'],
          ).then(() => {
            setIsLocalFav(true)
            toast(t('play_detail_local_fav_added'))
          })
        }
      }
    }, [musicInfo, isLocal, isLocalFav, t])

    const visibleShortcuts = useMemo(() => {
      const configured = isLocal
        ? parsePlayDetailShortcuts(localShortcutsRaw, DEFAULT_LOCAL_SHORTCUTS)
        : parsePlayDetailShortcuts(onlineShortcutsRaw, DEFAULT_ONLINE_SHORTCUTS)
      return resolveVisiblePlayDetailShortcuts(configured, {
        isLocal,
        isOneDrive,
        downloadEnable,
      })
    }, [isLocal, isOneDrive, downloadEnable, onlineShortcutsRaw, localShortcutsRaw])

    const showFavBtn = isWy || isLocal
    const favActive = isWy ? isWyLiked : isLocalFav

    return (
      <View style={styles.coverControls} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
        {/* ① 歌曲信息 + 红心/本地星标 + ⋮ + 极细进度条 */}
        <View style={styles.metaAndProgress}>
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
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.trackMetaActions}>
              {showFavBtn ? (
                <TouchableOpacity
                  activeOpacity={0.72}
                  style={styles.metaIconBtn}
                  onPress={handleToggleFav}
                >
                  <SvgIcon
                    name={
                      isLocal
                        ? favActive
                          ? 'star-filled'
                          : 'star-outline'
                        : favActive
                          ? 'heart-filled'
                          : 'heart-outline'
                    }
                    size={22}
                    color={
                      favActive
                        ? isLocal
                          ? palette.starColor
                          : palette.heartColor
                        : palette.textSecondary
                    }
                  />
                </TouchableOpacity>
              ) : null}
              {musicInfo ? (
                <TouchableOpacity
                  ref={moreBtnRef}
                  activeOpacity={0.72}
                  style={styles.metaIconBtn}
                  onPress={onShowMenu}
                >
                  <SvgIcon name="dots-vertical" size={20} color={palette.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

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
              <Text size={11} color={palette.textMuted} style={styles.tabularTime}>
                {nowPlayTimeStr}
              </Text>
              {statusText ? (
                <Text size={11} color={palette.textMuted} numberOfLines={1} style={styles.statusInline}>
                  {statusText}
                </Text>
              ) : null}
              <Text size={11} color={palette.textMuted} style={styles.tabularTime}>
                {maxPlayTimeStr}
              </Text>
            </View>
          </View>
        </View>

        {/* ② 独立居中、无圆形底座的纯净几何三键 */}
        <View style={styles.transportRow}>
          <TouchableOpacity
            activeOpacity={0.65}
            style={styles.skipBtn}
            onPress={() => {
              void playPrev()
            }}
          >
            <SvgIcon name="skip-prev" size={29} color={palette.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.purePlayBtn}
            onPress={togglePlay}
          >
            <SvgIcon
              name={isPlay ? 'pause-solid' : 'play-solid'}
              size={44}
              color={palette.textPrimary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.65}
            style={styles.skipBtn}
            onPress={() => {
              void playNext()
            }}
          >
            <SvgIcon name="skip-next" size={29} color={palette.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* ③ 底排可自定义快捷工具栏（0–5 项；0 项时不占位隐藏） */}
        {visibleShortcuts.length > 0 ? (
          <View style={styles.shortcutRow}>
            {visibleShortcuts.map(id => {
              const meta = getShortcutMeta(id)
              if (!meta) return null
              const isDesktopLyricOn = id === 'desktop_lyric' && desktopLyricEnabled
              const iconColor = isDesktopLyricOn ? palette.accent : palette.textSecondary
              return (
                <TouchableOpacity
                  key={id}
                  activeOpacity={0.65}
                  style={styles.shortcutBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t(meta.labelKey)}
                  onPress={() => {
                    if (id === 'queue') {
                      onOpenQueue()
                    } else {
                      onRunShortcut(id)
                    }
                  }}
                >
                  {id === 'mode' ? (
                    playModeIcon.startsWith('svg:') ? (
                      <SvgIcon name={playModeIcon.slice(4)} size={20} color={iconColor} />
                    ) : (
                      <Icon name={playModeIcon} size={19} color={iconColor} />
                    )
                  ) : (
                    <SvgIcon name={meta.icon} size={20} color={iconColor} />
                  )}
                </TouchableOpacity>
              )
            })}
          </View>
        ) : null}
      </View>
    )
  },
)

interface StageInternalProps {
  componentId: string
  overlayMode: boolean
  overlayVisible: boolean
  isScreenFocused: boolean
  expandProgress?: Animated.Value
  morphCoverActive: boolean
  musicInfo: LX.Music.MusicInfo | null
  safeWidth: number
  safeHeight: number
  pageIndex: number
  queueVisible: boolean
  pagerX: Animated.Value
  queueTrackY: Animated.Value
  rootPanHandlers: GestureResponderHandlers
  onDismiss: (animated?: boolean) => void
  onOpenQueue: () => void
  onCloseQueue: () => void
  onQueueDragStart: () => void
  onQueueDragMove: (dy: number) => void
  onQueueDragEnd: (dy: number, vy: number) => void
  onOpenSetting: () => void
  onShowMenu: () => void
  onScrubStateChange: (dragging: boolean) => void
  onRunShortcut: (id: PlayDetailShortcutId) => void
  moreBtnRef: React.RefObject<TouchableOpacity>
}

const PlayDetailStage = memo(
  ({
    componentId,
    overlayMode,
    overlayVisible,
    isScreenFocused,
    expandProgress,
    morphCoverActive,
    musicInfo,
    safeWidth,
    safeHeight,
    pageIndex,
    queueVisible,
    pagerX,
    queueTrackY,
    rootPanHandlers,
    onDismiss,
    onOpenQueue,
    onCloseQueue,
    onQueueDragStart,
    onQueueDragMove,
    onQueueDragEnd,
    onOpenSetting,
    onShowMenu,
    onScrubStateChange,
    onRunShortcut,
    moreBtnRef,
  }: StageInternalProps) => {
    const palette = usePlayDetailPalette()
    const statusBarHeight = useStatusbarHeight()
    const coverGeom = useMemo(
      () => computeMorphCoverGeometry(safeWidth, safeHeight, statusBarHeight),
      [safeWidth, safeHeight, statusBarHeight],
    )

    // 错峰淡入：收起与中段只露出纯净流光与变形封面，0.54 -> 0.92 才浮现顶栏与控制区
    const uiOpacity = useMemo(
      () =>
        overlayMode && expandProgress
          ? expandProgress.interpolate({
              inputRange: [0.54, 0.92],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            })
          : 1,
      [overlayMode, expandProgress],
    )
    const uiTranslateY = useMemo(
      () =>
        overlayMode && expandProgress
          ? expandProgress.interpolate({
              inputRange: [0.54, 1],
              outputRange: [20, 0],
              extrapolate: 'clamp',
            })
          : 0,
      [overlayMode, expandProgress],
    )
    const queueOpacity = useMemo(
      () =>
        overlayMode && expandProgress
          ? expandProgress.interpolate({
              inputRange: [0.32, 0.86],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            })
          : 1,
      [overlayMode, expandProgress],
    )

    // 在 CoverBackdrop 内部同步状态栏，确保浅色封面自动切深色图标、深色封面自动切浅色图标
    useEffect(() => {
      if (overlayMode && !overlayVisible) return
      if (!isScreenFocused) return
      const barStyle = palette.immersiveDark ? 'light' : 'dark'
      Navigation.mergeOptions(componentId, {
        statusBar: {
          drawBehind: true,
          visible: true,
          style: barStyle,
          backgroundColor: 'transparent',
        },
      })
      RNStatusBar.setBarStyle(palette.immersiveDark ? 'light-content' : 'dark-content')
    }, [componentId, overlayMode, overlayVisible, isScreenFocused, palette.immersiveDark])

    return (
      <View style={styles.stageViewport}>
        {/* 同画布双屏纵向连续轨道：上屏=主播放页，下屏=同流光画布播放队列 */}
        <Animated.View
          style={[
            styles.vTrack,
            {
              width: safeWidth,
              height: safeHeight * 2,
              transform: [{ translateY: queueTrackY }],
            },
          ]}
        >
          {/* 上屏：主播放页（02a/02b 极简顶栏 + 横向三页） */}
          <View
            style={[styles.vScreen, { width: safeWidth, height: safeHeight }]}
            {...rootPanHandlers}
          >
            {/* 极简顶栏：固定高度对齐 coverGeometry，封面页仅保留左上 ⌄ */}
            <Animated.View
              style={[
                styles.topBar,
                {
                  paddingTop: statusBarHeight,
                  height: statusBarHeight + PLAY_DETAIL_TOP_BAR_INNER_HEIGHT,
                  opacity: uiOpacity,
                },
              ]}
              nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_header}
            >
              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.topBtn}
                onPress={() => onDismiss(true)}
              >
                <SvgIcon name="chevron-down" size={23} color={palette.textPrimary} />
              </TouchableOpacity>

              {pageIndex !== PAGE_COVER ? (
                <View style={styles.compactHeaderTitle}>
                  <Text
                    size={15}
                    color={palette.textPrimary}
                    style={styles.compactTitleText}
                    numberOfLines={1}
                  >
                    {musicInfo?.name || ''}
                  </Text>
                  <Text size={11} color={palette.textSecondary} numberOfLines={1}>
                    {musicInfo?.singer || ''}
                  </Text>
                </View>
              ) : (
                <View style={styles.topSpacer} />
              )}

              {pageIndex !== PAGE_COVER ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={styles.topBtn}
                  onPress={onOpenSetting}
                >
                  <SvgIcon name="sliders" size={19} color={palette.textPrimary} />
                </TouchableOpacity>
              ) : (
                <View style={styles.topBtn} />
              )}
            </Animated.View>

            {/* 横向三页：左=歌曲信息(右划) · 中=02a/02b 封面主屏 · 右=原生光学模糊歌词(左划) */}
            <View style={styles.pagerView}>
              <Animated.View
                style={[
                  styles.pagerTrack,
                  {
                    width: safeWidth * 3,
                    transform: [{ translateX: pagerX }],
                  },
                ]}
              >
                <Animated.View style={[styles.page, { width: safeWidth, opacity: uiOpacity }]}>
                  <InfoPageWrapper activeIndex={pageIndex} onOpenSetting={onOpenSetting} />
                </Animated.View>

                <View style={[styles.coverPage, { width: safeWidth }]}>
                  <View style={[styles.coverArtWrap, { height: coverGeom.coverAreaHeight }]}>
                    <Pic
                      componentId={componentId}
                      coverSize={coverGeom.expanded.size}
                      hidden={Boolean(morphCoverActive && pageIndex === PAGE_COVER && !queueVisible)}
                    />
                  </View>
                  <Animated.View
                    style={[
                      styles.controlsSlot,
                      {
                        opacity: uiOpacity,
                        transform: [{ translateY: uiTranslateY }],
                      },
                    ]}
                  >
                    <CoverPlayerControls
                      componentId={componentId}
                      musicInfo={musicInfo}
                      onOpenQueue={onOpenQueue}
                      onShowMenu={onShowMenu}
                      onScrubStateChange={onScrubStateChange}
                      onRunShortcut={onRunShortcut}
                      moreBtnRef={moreBtnRef}
                    />
                  </Animated.View>
                </View>

                <Animated.View style={[styles.page, { width: safeWidth, opacity: uiOpacity }]}>
                  <LyricPage activeIndex={pageIndex} />
                  <CompactLyricPlayer onScrubStateChange={onScrubStateChange} />
                </Animated.View>
              </Animated.View>
            </View>
          </View>

          {/* 下屏：同画布连续上推极简播放队列 */}
          <Animated.View
            style={[
              styles.vScreen,
              { width: safeWidth, height: safeHeight, opacity: queueOpacity },
            ]}
          >
            <QueueSheet
              visible={queueVisible}
              onClose={onCloseQueue}
              onDragDownStart={onQueueDragStart}
              onDragDownMove={onQueueDragMove}
              onDragDownEnd={onQueueDragEnd}
            />
          </Animated.View>
        </Animated.View>
      </View>
    )
  },
)

export default memo(
  forwardRef<PlayDetailVerticalHandle, PlayDetailVerticalProps>(
    (
      {
        componentId,
        overlayMode = false,
        overlayVisible = true,
        overlayActive = true,
        expandProgress,
        morphCoverActive = false,
        openQueueSignal = 0,
        onOverlayDismissDragStart,
        onOverlayDismissDragMove,
        onOverlayDismissCancel,
        onRequestCloseOverlay,
        onPageIndexChange,
        onQueueVisibleChange,
      },
      ref,
    ) => {
      const statusBarHeight = useStatusbarHeight()
      const { width: winWidth, height: winHeight } = useWindowSize()
      const playMusicInfo = usePlayMusicInfo()
      const downloadEnable = useSettingValue('download.enable')
      const desktopLyricEnabled = useSettingValue('desktopLyric.enable')
      const { cyclePlayMode } = usePlayMode()
      const timeInfo = useTimeInfo()

      const musicInfo = useMemo<LX.Music.MusicInfo | null>(() => {
        const raw = playMusicInfo.musicInfo
        if (!raw) return null
        return 'progress' in raw ? raw.metadata.musicInfo : raw
      }, [playMusicInfo.musicInfo])

      const safeWidth = Math.max(winWidth, 1)
      const safeHeight = Math.max(winHeight, 1)

      const initialPage = useRef(
        settingState.setting['playDetail.lastPage'] === 1 ? PAGE_LYRIC : PAGE_COVER,
      )
      const initialQueueOpen = openQueueSignal > 0
      const [pageIndex, setPageIndex] = useState(initialPage.current)
      const pageIndexRef = useRef(initialPage.current)
      const [queueVisible, setQueueVisible] = useState(initialQueueOpen)
      const queueVisibleRef = useRef(initialQueueOpen)
      queueVisibleRef.current = queueVisible
      const isScrubbingRef = useRef(false)

      const settingPopupRef = useRef<SettingPopupType>(null)
      const menuRef = useRef<PlayDetailMenuType>(null)
      const moreBtnRef = useRef<TouchableOpacity>(null)
      const musicAddModalRef = useRef<MusicAddModalType>(null)
      const musicDownloadModalRef = useRef<MusicDownloadModalType>(null)
      const similarSongsModalRef = useRef<SimilarSongsModalType>(null)
      const songInfoModalRef = useRef<SongInfoModalType>(null)
      const desktopLyricRef = useRef<DesktopLyricEnableType>(null)
      const timeoutModalRef = useRef<TimeoutExitEditModalType>(null)

      const pagerX = useRef(new Animated.Value(-initialPage.current * safeWidth)).current
      const queueTrackY = useRef(new Animated.Value(initialQueueOpen ? -safeHeight : 0)).current
      const internalDismissY = useRef(new Animated.Value(0)).current

      const dismissingRef = useRef(false)
      const [isDraggingDismiss, setIsDraggingDismiss] = useState(false)
      const gestureModeRef = useRef<'horizontal' | 'dismiss' | 'queue' | null>(null)
      const touchStartYRef = useRef(0)
      const showLyricRef = useRef(initialPage.current === PAGE_LYRIC)
      const isScreenFocusedRef = useRef(true)
      const [isScreenFocused, setIsScreenFocused] = useState(true)
      const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active')

      const statusBarHeightRef = useRef(statusBarHeight)
      statusBarHeightRef.current = statusBarHeight
      const winWidthRef = useRef(safeWidth)
      winWidthRef.current = safeWidth
      const winHeightRef = useRef(safeHeight)
      winHeightRef.current = safeHeight
      const overlayModeRef = useRef(overlayMode)
      overlayModeRef.current = overlayMode
      const onOverlayDismissDragStartRef = useRef(onOverlayDismissDragStart)
      onOverlayDismissDragStartRef.current = onOverlayDismissDragStart
      const onOverlayDismissDragMoveRef = useRef(onOverlayDismissDragMove)
      onOverlayDismissDragMoveRef.current = onOverlayDismissDragMove
      const onOverlayDismissCancelRef = useRef(onOverlayDismissCancel)
      onOverlayDismissCancelRef.current = onOverlayDismissCancel
      const onRequestCloseOverlayRef = useRef(onRequestCloseOverlay)
      onRequestCloseOverlayRef.current = onRequestCloseOverlay
      const onPageIndexChangeRef = useRef(onPageIndexChange)
      onPageIndexChangeRef.current = onPageIndexChange
      const onQueueVisibleChangeRef = useRef(onQueueVisibleChange)
      onQueueVisibleChangeRef.current = onQueueVisibleChange

      useEffect(() => {
        onPageIndexChangeRef.current?.(pageIndexRef.current)
        onQueueVisibleChangeRef.current?.(queueVisibleRef.current)
      }, [])

      const updateDraggingDismiss = useCallback((dragging: boolean) => {
        setIsDraggingDismiss(dragging)
      }, [])

      useEffect(() => {
        pagerX.setValue(-pageIndexRef.current * safeWidth)
      }, [safeWidth, pagerX])

      useEffect(() => {
        queueTrackY.setValue(queueVisibleRef.current ? -safeHeight : 0)
      }, [safeHeight, queueTrackY])

      const setQueueState = useCallback(
        (open: boolean) => {
          queueVisibleRef.current = open
          setQueueVisible(open)
          onQueueVisibleChangeRef.current?.(open)
          Animated.timing(queueTrackY, {
            toValue: open ? -winHeightRef.current : 0,
            duration: 280,
            easing: SALT_EASING,
            useNativeDriver: true,
          }).start()
        },
        [queueTrackY],
      )

      const handleOpenQueue = useCallback(() => {
        setQueueState(true)
      }, [setQueueState])

      const handleCloseQueue = useCallback(() => {
        setQueueState(false)
      }, [setQueueState])

      // MiniPlayer 点击队列按钮时，展开后立即推至队列屏（支持中断动画后复用）
      const prevOpenQueueSignalRef = useRef(openQueueSignal)
      useEffect(() => {
        if (openQueueSignal > prevOpenQueueSignalRef.current) {
          setQueueState(true)
        }
        prevOpenQueueSignalRef.current = openQueueSignal
      }, [openQueueSignal, setQueueState])

      // 同层播放页重新打开时确保清除残留拖拽标记
      useEffect(() => {
        if (overlayMode && overlayVisible) {
          dismissingRef.current = false
          updateDraggingDismiss(false)
        }
      }, [overlayMode, overlayVisible, updateDraggingDismiss])

      // 每次关闭同层播放页时重置队列位置，避免下次从 MiniPlayer 打开时停留在队列
      useEffect(() => {
        if (overlayMode && !overlayVisible && !overlayActive) {
          dismissingRef.current = false
          updateDraggingDismiss(false)
          if (queueVisibleRef.current) {
            queueVisibleRef.current = false
            setQueueVisible(false)
            onQueueVisibleChangeRef.current?.(false)
            queueTrackY.setValue(0)
          }
        }
      }, [overlayMode, overlayVisible, overlayActive, queueTrackY, updateDraggingDismiss])

      useImperativeHandle(
        ref,
        () => ({
          handleBackPress() {
            if (queueVisibleRef.current) {
              setQueueState(false)
              return true
            }
            return false
          },
          closeQueue() {
            if (queueVisibleRef.current) {
              setQueueState(false)
            }
          },
        }),
        [setQueueState],
      )

      // 独立页面模式下的队列返回键拦截
      useEffect(() => {
        if (overlayMode || !queueVisible) return
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
          setQueueState(false)
          return true
        })
        return () => sub.remove()
      }, [overlayMode, queueVisible, setQueueState])

      const resetDismissVisual = useCallback(() => {
        dismissingRef.current = false
        updateDraggingDismiss(false)
        internalDismissY.setValue(0)
      }, [internalDismissY, updateDraggingDismiss])

      const handleDismiss = useCallback(
        (animatedSlide = true) => {
          if (overlayModeRef.current) {
            if (queueVisibleRef.current) {
              setQueueState(false)
            }
            updateDraggingDismiss(false)
            onRequestCloseOverlayRef.current?.(animatedSlide)
            return
          }
          if (dismissingRef.current) return
          dismissingRef.current = true
          if (!animatedSlide) {
            void pop(componentId).catch(resetDismissVisual)
            return
          }
          updateDraggingDismiss(true)
          Animated.timing(internalDismissY, {
            toValue: winHeightRef.current,
            duration: 240,
            easing: SALT_EASING,
            useNativeDriver: true,
          }).start(() => {
            void pop(componentId, { animations: { pop: { enabled: false } } }).catch(
              resetDismissVisual,
            )
          })
        },
        [componentId, internalDismissY, resetDismissVisual, setQueueState, updateDraggingDismiss],
      )

      const handleOpenSetting = useCallback(() => {
        settingPopupRef.current?.show()
      }, [])

      const handleScrubStateChange = useCallback((dragging: boolean) => {
        isScrubbingRef.current = dragging
      }, [])

      const commitPage = useCallback(
        (pos: number) => {
          const clamped = Math.max(PAGE_INFO, Math.min(PAGE_LYRIC, pos))
          Animated.timing(pagerX, {
            toValue: -clamped * winWidthRef.current,
            duration: 260,
            easing: SALT_EASING,
            useNativeDriver: true,
          }).start()
          if (clamped !== pageIndexRef.current) {
            pageIndexRef.current = clamped
            setPageIndex(clamped)
            onPageIndexChangeRef.current?.(clamped)
            if (clamped === PAGE_COVER) {
              updateSetting({ 'playDetail.lastPage': 0 })
            } else if (clamped === PAGE_LYRIC) {
              updateSetting({ 'playDetail.lastPage': 1 })
            }
            showLyricRef.current = clamped === PAGE_LYRIC
            if (
              showLyricRef.current &&
              isScreenFocusedRef.current &&
              (!overlayModeRef.current || overlayVisible)
            ) {
              screenkeepAwake()
            } else {
              screenUnkeepAwake()
            }
          }
        },
        [pagerX, overlayVisible],
      )

      const handleRunShortcut = useCallback(
        (id: PlayDetailShortcutId) => {
          const raw = playerState.playMusicInfo.musicInfo
          const current = raw ? ('progress' in raw ? raw.metadata.musicInfo : raw) : null
          switch (id) {
            case 'mode':
              void cyclePlayMode()
              break
            case 'comment': {
              const pushTargetId =
                commonState.componentIds[commonState.componentIds.length - 1]?.id ?? componentId
              navigations.pushCommentScreen(pushTargetId)
              break
            }
            case 'queue':
              setQueueState(true)
              break
            case 'timer':
              timeoutModalRef.current?.show()
              break
            case 'info':
              commitPage(PAGE_INFO)
              break
            case 'lyric':
              commitPage(PAGE_LYRIC)
              break
            case 'download':
              if (current && settingState.setting['download.enable']) {
                musicDownloadModalRef.current?.show(current)
              }
              break
            case 'add':
              if (current && playerState.playMusicInfo.listId) {
                musicAddModalRef.current?.show({
                  musicInfo: current,
                  isMove: false,
                  listId: playerState.playMusicInfo.listId,
                })
              }
              break
            case 'desktop_lyric':
              desktopLyricRef.current?.setEnabled(!desktopLyricEnabled)
              break
          }
        },
        [componentId, cyclePlayMode, setQueueState, commitPage, desktopLyricEnabled],
      )

      // 屏幕常亮与前后台焦点生命周期
      useEffect(() => {
        const shouldKeepAwake =
          showLyricRef.current &&
          isScreenFocusedRef.current &&
          AppState.currentState === 'active' &&
          (!overlayMode || overlayVisible)
        if (shouldKeepAwake) screenkeepAwake()
        else screenUnkeepAwake()
      }, [overlayMode, overlayVisible])

      useEffect(() => {
        const appStateSub = AppState.addEventListener('change', state => {
          const active = state === 'active'
          setIsAppActive(active)
          if (active) {
            if (
              showLyricRef.current &&
              isScreenFocusedRef.current &&
              (!overlayModeRef.current || overlayVisible)
            ) {
              screenkeepAwake()
            }
          } else if (state === 'background') {
            screenUnkeepAwake()
          }
        })
        const appearSub = Navigation.events().registerComponentDidAppearListener(event => {
          if (event.componentId !== componentId) return
          isScreenFocusedRef.current = true
          setIsScreenFocused(true)
          if (
            showLyricRef.current &&
            AppState.currentState === 'active' &&
            (!overlayModeRef.current || overlayVisible)
          ) {
            screenkeepAwake()
          }
        })
        const disappearSub = Navigation.events().registerComponentDidDisappearListener(event => {
          if (event.componentId !== componentId) return
          isScreenFocusedRef.current = false
          setIsScreenFocused(false)
          screenUnkeepAwake()
        })
        return () => {
          appearSub.remove()
          disappearSub.remove()
          appStateSub.remove()
          screenUnkeepAwake()
          if (!overlayModeRef.current) {
            RNStatusBar.setBarStyle(themeState.theme.isDark ? 'light-content' : 'dark-content')
          }
        }
      }, [componentId, overlayVisible])

      // 队列顶部区域下拉：连续把 vTrack 从 -safeHeight 拉回 0
      const handleQueueDragStart = useCallback(() => {
        queueTrackY.stopAnimation()
      }, [queueTrackY])

      const handleQueueDragMove = useCallback(
        (dy: number) => {
          const h = winHeightRef.current
          const next = Math.max(-h, Math.min(0, -h + Math.max(0, dy)))
          queueTrackY.setValue(next)
        },
        [queueTrackY],
      )

      const handleQueueDragEnd = useCallback(
        (dy: number, vy: number) => {
          if (dy > 75 || vy > 0.42) {
            setQueueState(false)
          } else {
            setQueueState(true)
          }
        },
        [setQueueState],
      )

      // 统一四向跟手手势调度器（无 react-native-pager-view，不吞纵向手势）：
      // - 左右划：跟手切换「歌曲信息 / 02a-02b 封面主屏 / 原生光学模糊歌词」；
      // - 下拉（封面全屏任意位置 / 侧页顶栏）：跟手缩小大圆角并直接露出底下实时首页；
      // - 上划（封面全屏任意位置）：同画布连续向上推出播放队列。
      const rootGesturePanResponder = useMemo(
        () =>
          PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onStartShouldSetPanResponderCapture: evt => {
              touchStartYRef.current = evt.nativeEvent.pageY
              return false
            },
            onMoveShouldSetPanResponderCapture: (evt, gs) => {
              if (evt.nativeEvent.touches.length > 1) return false
              if (queueVisibleRef.current || dismissingRef.current || isScrubbingRef.current) {
                return false
              }
              const absDx = Math.abs(gs.dx)
              const absDy = Math.abs(gs.dy)
              if (Math.max(absDx, absDy) < 8) return false

              if (absDx > absDy * 1.15) {
                gestureModeRef.current = 'horizontal'
                return true
              }
              if (absDy > absDx * 1.15) {
                const isCoverPage = pageIndexRef.current === PAGE_COVER
                const inHeaderZone = touchStartYRef.current <= statusBarHeightRef.current + 64
                if (gs.dy > 0 && (isCoverPage || inHeaderZone)) {
                  gestureModeRef.current = 'dismiss'
                  return true
                }
                if (gs.dy < 0 && isCoverPage) {
                  gestureModeRef.current = 'queue'
                  return true
                }
              }
              return false
            },
            onPanResponderTerminationRequest: evt =>
              pageIndexRef.current === PAGE_LYRIC && evt.nativeEvent.touches.length > 1,
            onPanResponderGrant: () => {
              const mode = gestureModeRef.current
              if (mode === 'horizontal') {
                pagerX.stopAnimation()
              } else if (mode === 'dismiss') {
                if (overlayModeRef.current) {
                  onOverlayDismissDragStartRef.current?.()
                } else {
                  internalDismissY.stopAnimation()
                }
                updateDraggingDismiss(true)
              } else if (mode === 'queue') {
                queueTrackY.stopAnimation()
              }
            },
            onPanResponderReject: () => {
              const mode = gestureModeRef.current
              gestureModeRef.current = null
              if (mode === 'dismiss') {
                updateDraggingDismiss(false)
                if (overlayModeRef.current) {
                  onOverlayDismissCancelRef.current?.()
                }
              }
            },
            onPanResponderMove: (evt, gs) => {
              if (evt.nativeEvent.touches.length > 1) return
              const mode = gestureModeRef.current
              if (mode === 'horizontal') {
                const w = winWidthRef.current
                const cur = pageIndexRef.current
                let dx = gs.dx
                if ((cur === PAGE_INFO && dx > 0) || (cur === PAGE_LYRIC && dx < 0)) {
                  dx *= 0.25
                }
                pagerX.setValue(-cur * w + dx)
              } else if (mode === 'dismiss') {
                if (overlayModeRef.current) {
                  onOverlayDismissDragMoveRef.current?.(gs.dy)
                } else {
                  internalDismissY.setValue(Math.max(0, gs.dy))
                }
              } else if (mode === 'queue') {
                const h = winHeightRef.current
                queueTrackY.setValue(Math.max(-h, Math.min(0, gs.dy)))
              }
            },
            onPanResponderRelease: (_evt, gs) => {
              const mode = gestureModeRef.current
              gestureModeRef.current = null
              if (mode === 'horizontal') {
                const w = winWidthRef.current
                let target = pageIndexRef.current
                if ((gs.dx < -w * 0.18 || (gs.vx < -0.38 && gs.dx < -16)) && target < PAGE_LYRIC) {
                  target += 1
                } else if (
                  (gs.dx > w * 0.18 || (gs.vx > 0.38 && gs.dx > 16)) &&
                  target > PAGE_INFO
                ) {
                  target -= 1
                }
                commitPage(target)
              } else if (mode === 'dismiss') {
                if (gs.dy > 80 || gs.vy > 0.42) {
                  handleDismiss(true)
                } else if (overlayModeRef.current) {
                  updateDraggingDismiss(false)
                  onOverlayDismissCancelRef.current?.()
                } else {
                  Animated.timing(internalDismissY, {
                    toValue: 0,
                    duration: 240,
                    easing: SALT_EASING,
                    useNativeDriver: true,
                  }).start(({ finished }) => {
                    if (finished && !dismissingRef.current) updateDraggingDismiss(false)
                  })
                }
              } else if (mode === 'queue') {
                if (gs.dy < -72 || gs.vy < -0.42) {
                  setQueueState(true)
                } else {
                  setQueueState(false)
                }
              }
            },
            onPanResponderTerminate: () => {
              const mode = gestureModeRef.current
              gestureModeRef.current = null
              if (mode === 'horizontal') {
                commitPage(pageIndexRef.current)
              } else if (mode === 'queue') {
                setQueueState(queueVisibleRef.current)
              } else if (mode === 'dismiss') {
                if (overlayModeRef.current) {
                  updateDraggingDismiss(false)
                  onOverlayDismissCancelRef.current?.()
                } else {
                  Animated.timing(internalDismissY, {
                    toValue: 0,
                    duration: 240,
                    easing: SALT_EASING,
                    useNativeDriver: true,
                  }).start(({ finished }) => {
                    if (finished && !dismissingRef.current) updateDraggingDismiss(false)
                  })
                }
              }
            },
          }),
        [commitPage, handleDismiss, internalDismissY, pagerX, queueTrackY, setQueueState, updateDraggingDismiss],
      )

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
          menuRef.current?.show(
            { musicInfo: 'progress' in raw ? raw.metadata.musicInfo : raw },
            position,
          )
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
      const onArtistDetail = useCallback(
        (info: SelectInfo) => {
          if (info.musicInfo.source !== 'local') {
            const pushTargetId =
              commonState.componentIds[commonState.componentIds.length - 1]?.id ?? componentId
            handleShowArtistDetail(pushTargetId, info.musicInfo)
          }
        },
        [componentId],
      )
      const onAlbumDetail = useCallback(
        (info: SelectInfo) => {
          if (info.musicInfo.source !== 'local') {
            const pushTargetId =
              commonState.componentIds[commonState.componentIds.length - 1]?.id ?? componentId
            handleShowAlbumDetail(pushTargetId, info.musicInfo)
          }
        },
        [componentId],
      )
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
        getMvUrl(mvId)
          .then(data => {
            global.app_event.showVideoPlayer(data.url)
          })
          .catch(err => {
            toast(err.message || '获取MV失败')
          })
      }, [])
      const onLike = useCallback((info: SelectInfo) => {
        if (info.musicInfo.source === 'wy') {
          handleLikeMusic(info.musicInfo as LX.Music.MusicInfoOnline)
        }
      }, [])

      const cardScale = useMemo(
        () =>
          internalDismissY.interpolate({
            inputRange: [0, Math.max(safeHeight * 0.72, 1)],
            outputRange: [1, 0.88],
            extrapolate: 'clamp',
          }),
        [internalDismissY, safeHeight],
      )

      const backdropOpacity = useMemo(
        () =>
          overlayMode && expandProgress
            ? expandProgress.interpolate({
                inputRange: [0, 0.18],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              })
            : undefined,
        [overlayMode, expandProgress],
      )

      const shouldPauseFlow =
        !isScreenFocused || !isAppActive || (overlayMode && !overlayActive)

      const stageNode = (
        <CoverBackdrop paused={shouldPauseFlow} backdropOpacity={backdropOpacity}>
          <PlayDetailStage
            componentId={componentId}
            overlayMode={overlayMode}
            overlayVisible={overlayVisible}
            isScreenFocused={isScreenFocused}
            expandProgress={expandProgress}
            morphCoverActive={morphCoverActive}
            musicInfo={musicInfo}
            safeWidth={safeWidth}
            safeHeight={safeHeight}
            pageIndex={pageIndex}
            queueVisible={queueVisible}
            pagerX={pagerX}
            queueTrackY={queueTrackY}
            rootPanHandlers={rootGesturePanResponder.panHandlers}
            onDismiss={handleDismiss}
            onOpenQueue={handleOpenQueue}
            onCloseQueue={handleCloseQueue}
            onQueueDragStart={handleQueueDragStart}
            onQueueDragMove={handleQueueDragMove}
            onQueueDragEnd={handleQueueDragEnd}
            onOpenSetting={handleOpenSetting}
            onShowMenu={handleShowMenu}
            onScrubStateChange={handleScrubStateChange}
            onRunShortcut={handleRunShortcut}
            moreBtnRef={moreBtnRef}
          />
        </CoverBackdrop>
      )

      return (
        <View style={overlayMode ? styles.overlayBackdrop : styles.standaloneBackdrop}>
          {overlayMode ? (
            <View style={styles.overlayShell}>{stageNode}</View>
          ) : (
            <Animated.View
              style={[
                styles.animatedShell,
                isDraggingDismiss ? styles.animatedShellFloating : null,
                {
                  transform: [{ translateY: internalDismissY }, { scale: cardScale }],
                },
              ]}
            >
              {stageNode}
            </Animated.View>
          )}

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
          <DesktopLyricEnable ref={desktopLyricRef} />
          <TimeoutExitEditModal ref={timeoutModalRef} timeInfo={timeInfo} />
        </View>
      )
    },
  ),
)

const styles = createStyle({
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  overlayShell: {
    flex: 1,
    overflow: 'hidden',
  },
  standaloneBackdrop: {
    flex: 1,
    backgroundColor: '#090D16',
  },
  animatedShell: {
    flex: 1,
    overflow: 'hidden',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 28,
  },
  animatedShellFloating: {
    borderRadius: 28,
  },
  stageViewport: {
    flex: 1,
    overflow: 'hidden',
  },
  vTrack: {
    flexDirection: 'column',
  },
  vScreen: {
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    zIndex: 10,
  },
  topBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSpacer: {
    flex: 1,
  },
  compactHeaderTitle: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 1,
  },
  compactTitleText: {
    fontWeight: '600',
  },
  pagerView: {
    flex: 1,
    overflow: 'hidden',
  },
  pagerTrack: {
    flex: 1,
    flexDirection: 'row',
  },
  page: {
    flex: 1,
  },
  coverPage: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  coverArtWrap: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlsSlot: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: 24,
  },
  coverControls: {
    paddingHorizontal: 26,
    gap: 18,
  },
  metaAndProgress: {
    gap: 10,
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  trackMetaLeft: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  trackTitleWrap: {
    height: 30,
    justifyContent: 'center',
  },
  trackTitle: {
    fontWeight: '700',
  },
  artistTouch: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  trackMetaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  metaIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
    marginTop: -2,
  },
  tabularTime: {
    fontVariant: ['tabular-nums'],
  },
  statusInline: {
    flex: 1,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 44,
    paddingVertical: 2,
  },
  skipBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purePlayBtn: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    minHeight: 40,
  },
  shortcutBtn: {
    width: 42,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricFooter: {
    paddingHorizontal: 26,
    paddingTop: 6,
    paddingBottom: 22,
    gap: 6,
  },
  compactControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
    paddingTop: 4,
  },
  compactBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactPlayBtn: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
