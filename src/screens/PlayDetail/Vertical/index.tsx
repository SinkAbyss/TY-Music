import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Animated,
  BackHandler,
  Easing,
  type GestureResponderHandlers,
  PanResponder,
  TouchableOpacity,
  View,
} from 'react-native'
import { isScreenFocused, usePlayerWindow, useScreenActive } from '@/navigation/screenRuntime'
import { type PlayerPhase } from '@/screens/Home/Vertical/playerOverlay'
import {
  createPresentation, PAGE_COVER, PAGE_INFO, PAGE_LYRIC, type PlayerPresentation, type QueuePhase,
} from '../presentation'
import { pop, navigations } from '@/navigation'
import { useStatusbarHeight } from '@/store/common/hook'
import { useIsPlay, usePlayMusicInfo, useProgress, useStatusText } from '@/store/player/hook'
import { useIsWyLiked } from '@/store/user/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { useWindowSize } from '@/utils/hooks'
import { useBufferProgress } from '@/plugins/player'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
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

const SALT_EASING = Easing.bezier(0.18, 0.9, 0.25, 1)

export interface PlayDetailVerticalProps {
  componentId: string
  overlayMode?: boolean
  overlayPhase?: PlayerPhase
  overlayOwnsStatusBar?: boolean
  presentation?: PlayerPresentation
  expandProgress?: Animated.Value
  morphCoverActive?: boolean
  onRequestCloseOverlay?: (animated?: boolean) => void
  onOverlayScrubChange?: (dragging: boolean) => void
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
  ({
    buffered,
    onScrubStateChange,
  }: {
    buffered: number
    onScrubStateChange: (dragging: boolean) => void
  }) => {
    const palette = usePlayDetailPalette()
    const isPlay = useIsPlay()
    const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()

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
    buffered,
    componentId,
    musicInfo,
    onOpenQueue,
    onShowMenu,
    onScrubStateChange,
    onRunShortcut,
    moreBtnRef,
  }: {
    buffered: number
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
  overlayPhase?: PlayerPhase
  overlayOwnsStatusBar?: boolean
  standaloneDismissing: boolean
  expandProgress?: Animated.Value
  morphCoverActive: boolean
  musicInfo: LX.Music.MusicInfo | null
  safeWidth: number
  safeHeight: number
  pageIndex: number
  queuePhase: QueuePhase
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
    overlayPhase,
    overlayOwnsStatusBar,
    standaloneDismissing,
    expandProgress,
    morphCoverActive,
    musicInfo,
    safeWidth,
    safeHeight,
    pageIndex,
    queuePhase,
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
    const queueVisible = queuePhase !== 'hidden'
    const buffered = useBufferProgress()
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

    usePlayerWindow(componentId, {
      mode: overlayMode ? 'overlay' : 'standalone',
      overlayPhase, overlayOwnsStatusBar, standaloneDismissing, pageIndex, queuePhase,
    }, palette.immersiveDark)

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
                      buffered={buffered}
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
                  <CompactLyricPlayer buffered={buffered} onScrubStateChange={onScrubStateChange} />
                </Animated.View>
              </Animated.View>
            </View>
          </View>

          {/* 下屏：同画布连续上推极简播放队列 */}
          <Animated.View
            pointerEvents={queuePhase === 'shown' || queuePhase === 'dragHiding' ? 'auto' : 'none'}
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
  ({
    componentId,
    overlayMode = false,
    overlayPhase,
    overlayOwnsStatusBar,
    presentation: suppliedPresentation,
    expandProgress,
    morphCoverActive = false,
    onRequestCloseOverlay,
    onOverlayScrubChange,
  }: PlayDetailVerticalProps) => {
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

    const [presentation] = useState(() => suppliedPresentation ?? createPresentation(
      settingState.setting['playDetail.lastPage'] === 1 ? PAGE_LYRIC : PAGE_COVER,
    ))
    const snapshot = useSyncExternalStore(presentation.subscribe, presentation.getSnapshot)
    const { pageIndex, queuePhase } = snapshot
    const screenActive = useScreenActive(componentId)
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

    const pagerX = useRef(new Animated.Value(-pageIndex * safeWidth)).current
    const queueTrackY = useRef(new Animated.Value(queuePhase === 'shown' ? -safeHeight : 0)).current
    const pageOffset = useRef(-pageIndex * safeWidth)
    const pageDragStart = useRef(pageOffset.current)
    const queueOffset = useRef(queuePhase === 'shown' ? -safeHeight : 0)
    const internalDismissY = useRef(new Animated.Value(0)).current

    const dismissingRef = useRef(false)
    const [isDraggingDismiss, updateDraggingDismiss] = useState(false)
    const gestureModeRef = useRef<'horizontal' | 'dismiss' | 'queue' | null>(null)
    const touchStartYRef = useRef(0)
    const statusBarHeightRef = useRef(statusBarHeight)
    statusBarHeightRef.current = statusBarHeight
    const winWidthRef = useRef(safeWidth)
    winWidthRef.current = safeWidth
    const winHeightRef = useRef(safeHeight)
    winHeightRef.current = safeHeight

    useLayoutEffect(() => {
      const pageListener = pagerX.addListener(({ value }) => { pageOffset.current = value })
      const queueListener = queueTrackY.addListener(({ value }) => { queueOffset.current = value })
      return () => {
        pagerX.removeListener(pageListener)
        queueTrackY.removeListener(queueListener)
      }
    }, [pagerX, queueTrackY])

    useLayoutEffect(() => {
      pageOffset.current = -presentation.getSnapshot().pageIndex * safeWidth
      pagerX.setValue(pageOffset.current)
    }, [safeWidth, pagerX, presentation])

    useLayoutEffect(() => {
      if (queuePhase === 'hidden' || queuePhase === 'shown') {
        queueOffset.current = queuePhase === 'shown' ? -safeHeight : 0
        queueTrackY.setValue(queueOffset.current)
        return
      }
      if (queuePhase !== 'showing' && queuePhase !== 'hiding') return
      const toValue = queuePhase === 'showing' ? -safeHeight : 0
      const remaining = Math.min(1, Math.abs(toValue - queueOffset.current) / safeHeight)
      const animation = Animated.timing(queueTrackY, {
        toValue,
        duration: 280 + Math.round(110 * remaining),
        easing: SALT_EASING,
        useNativeDriver: true,
      })
      animation.start(({ finished }) => {
        if (presentation.getSnapshot() !== snapshot) return
        if (!finished) queueTrackY.setValue(toValue)
        presentation.finishQueueAnimation(snapshot)
      })
      return () => animation.stop()
    }, [safeHeight, queueTrackY, queuePhase, presentation, snapshot])

    const setQueueState = presentation.setQueue
    const handleOpenQueue = useCallback(() => setQueueState(true), [setQueueState])
    const handleCloseQueue = useCallback(() => setQueueState(false), [setQueueState])

    useEffect(() => {
      if (overlayMode) return
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!isScreenFocused(componentId)) return false
        return presentation.handleQueueBack()
      })
      return () => sub.remove()
    }, [componentId, overlayMode, presentation])

    const resetDismissVisual = useCallback(() => {
      dismissingRef.current = false
      updateDraggingDismiss(false)
      internalDismissY.setValue(0)
    }, [internalDismissY, updateDraggingDismiss])

    const handleDismiss = useCallback(
      (animatedSlide = true) => {
        if (overlayMode) {
          onRequestCloseOverlay?.(animatedSlide)
          return
        }
        if (dismissingRef.current) return
        dismissingRef.current = true
        updateDraggingDismiss(true)
        if (!animatedSlide) {
          void pop(componentId).catch(resetDismissVisual)
          return
        }
        Animated.timing(internalDismissY, {
          toValue: winHeightRef.current,
          duration: 360,
          easing: SALT_EASING,
          useNativeDriver: true,
        }).start(() => {
          void pop(componentId, { animations: { pop: { enabled: false } } }).catch(
            resetDismissVisual,
          )
        })
      },
      [componentId, internalDismissY, resetDismissVisual, overlayMode, onRequestCloseOverlay, updateDraggingDismiss],
    )

    const handleOpenSetting = useCallback(() => {
      settingPopupRef.current?.show()
    }, [])

    const handleScrubStateChange = useCallback((dragging: boolean) => {
      isScrubbingRef.current = dragging
      onOverlayScrubChange?.(dragging)
    }, [onOverlayScrubChange])

    const commitPage = useCallback(
      (pos: number) => {
        const clamped = Math.max(PAGE_INFO, Math.min(PAGE_LYRIC, pos))
        const toValue = -clamped * winWidthRef.current
        const remaining = Math.min(1, Math.abs(toValue - pageOffset.current) / winWidthRef.current)
        Animated.timing(pagerX, {
          toValue,
          duration: 300 + Math.round(80 * remaining),
          easing: SALT_EASING,
          useNativeDriver: true,
        }).start()
        if (clamped !== presentation.getSnapshot().pageIndex) {
          presentation.setPage(clamped)
          if (clamped === PAGE_COVER) {
            updateSetting({ 'playDetail.lastPage': 0 })
          } else if (clamped === PAGE_LYRIC) {
            updateSetting({ 'playDetail.lastPage': 1 })
          }
        }
      },
      [pagerX, presentation],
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

    // 队列下拉：连续把 vTrack 从 -safeHeight 拉回 0
    const handleQueueDragStart = useCallback(() => {
      presentation.startQueueDrag(false)
    }, [presentation])

    const handleQueueDragMove = useCallback(
      (dy: number) => {
        if (presentation.getSnapshot().queuePhase !== 'dragHiding') return
        const h = winHeightRef.current
        const next = Math.max(-h, Math.min(0, -h + Math.max(0, dy)))
        queueOffset.current = next
        queueTrackY.setValue(next)
      },
      [presentation, queueTrackY],
    )

    const handleQueueDragEnd = useCallback(
      (dy: number, vy: number) => {
        if (presentation.getSnapshot().queuePhase !== 'dragHiding') return
        setQueueState(!(dy > 75 || vy > 0.42))
      },
      [presentation, setQueueState],
    )

    // 统一四向跟手手势调度器（无 react-native-pager-view，不吞纵向手势）：
    // - 左右划：跟手切换「歌曲信息 / 02a-02b 封面主屏 / 原生光学模糊歌词」；
    // - 仅独立导航页在这里下拉关闭，同层模式交由常驻 GestureHost 处理；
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
            if (presentation.getSnapshot().queuePhase !== 'hidden' || dismissingRef.current || isScrubbingRef.current) {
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
              const isCoverPage = presentation.getSnapshot().pageIndex === PAGE_COVER
              const inHeaderZone = touchStartYRef.current <= statusBarHeightRef.current + 64
              if (!overlayMode && gs.dy > 0 && (isCoverPage || inHeaderZone)) {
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
            presentation.getSnapshot().pageIndex === PAGE_LYRIC && evt.nativeEvent.touches.length > 1,
          onPanResponderGrant: () => {
            const mode = gestureModeRef.current
            if (mode === 'horizontal') {
              pagerX.stopAnimation()
              pageDragStart.current = pageOffset.current
            } else if (mode === 'dismiss') {
              internalDismissY.stopAnimation()
              updateDraggingDismiss(true)
            } else if (mode === 'queue') {
              presentation.startQueueDrag(true)
            }
          },
          onPanResponderReject: () => {
            const mode = gestureModeRef.current
            gestureModeRef.current = null
            if (mode === 'dismiss') updateDraggingDismiss(false)
            if (mode === 'queue' && presentation.getSnapshot().queuePhase === 'dragShowing') {
              setQueueState(false)
            }
          },
          onPanResponderMove: (evt, gs) => {
            if (evt.nativeEvent.touches.length > 1) return
            const mode = gestureModeRef.current
            if (mode === 'horizontal') {
              const w = winWidthRef.current
              const x = pageDragStart.current + gs.dx
              const clamped = Math.max(-PAGE_LYRIC * w, Math.min(-PAGE_INFO * w, x))
              pageOffset.current = clamped + (x - clamped) * 0.25
              pagerX.setValue(pageOffset.current)
            } else if (mode === 'dismiss') {
              internalDismissY.setValue(Math.max(0, gs.dy))
            } else if (mode === 'queue' && presentation.getSnapshot().queuePhase === 'dragShowing') {
              const h = winHeightRef.current
              queueOffset.current = Math.max(-h, Math.min(0, gs.dy))
              queueTrackY.setValue(queueOffset.current)
            }
          },
          onPanResponderRelease: (_evt, gs) => {
            const mode = gestureModeRef.current
            gestureModeRef.current = null
            if (mode === 'horizontal') {
              const w = winWidthRef.current
              let target = presentation.getSnapshot().pageIndex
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
              } else {
                Animated.timing(internalDismissY, {
                  toValue: 0,
                  duration: 320,
                  easing: SALT_EASING,
                  useNativeDriver: true,
                }).start(({ finished }) => {
                  if (finished && !dismissingRef.current) updateDraggingDismiss(false)
                })
              }
            } else if (mode === 'queue') {
              if (presentation.getSnapshot().queuePhase === 'dragShowing') {
                setQueueState(gs.dy < -72 || gs.vy < -0.42)
              }
            }
          },
          onPanResponderTerminate: () => {
            const mode = gestureModeRef.current
            gestureModeRef.current = null
            if (mode === 'horizontal') {
              commitPage(presentation.getSnapshot().pageIndex)
            } else if (mode === 'queue') {
              if (presentation.getSnapshot().queuePhase === 'dragShowing') setQueueState(false)
            } else if (mode === 'dismiss') {
              Animated.timing(internalDismissY, {
                toValue: 0,
                duration: 320,
                easing: SALT_EASING,
                useNativeDriver: true,
              }).start(({ finished }) => {
                if (finished && !dismissingRef.current) updateDraggingDismiss(false)
              })
            }
          },
        }),
      [commitPage, handleDismiss, internalDismissY, pagerX, queueTrackY, setQueueState, updateDraggingDismiss, overlayMode, presentation],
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

    const shouldPauseFlow = !screenActive

    const stageNode = (
      <CoverBackdrop paused={shouldPauseFlow} backdropOpacity={backdropOpacity}>
        <PlayDetailStage
          componentId={componentId}
          overlayMode={overlayMode}
          overlayPhase={overlayPhase}
          overlayOwnsStatusBar={overlayOwnsStatusBar}
          standaloneDismissing={isDraggingDismiss}
          expandProgress={expandProgress}
          morphCoverActive={morphCoverActive}
          musicInfo={musicInfo}
          safeWidth={safeWidth}
          safeHeight={safeHeight}
          pageIndex={pageIndex}
          queuePhase={queuePhase}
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
