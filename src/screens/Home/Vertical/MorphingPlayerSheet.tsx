import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  Animated,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import { isModalVisible } from '@/components/common/Modal'
import FastImage, { type Source as FastImageSource } from '@d11/react-native-fast-image'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useKeyboard, useWindowSize } from '@/utils/hooks'
import { useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import {
  useIsPlay,
  usePlayMusicInfo,
  usePlayerMusicInfo,
  useProgress,
  useStatusText,
} from '@/store/player/hook'
import { togglePlay } from '@/core/player/player'
import { setLoadErrorPicUrl, setMusicInfo } from '@/core/player/playInfo'
import { defaultHeaders } from '@/components/common/Image'
import FrostedGlass from '@/components/common/FrostedGlass'
import MorphClip from '@/components/common/MorphClip'
import Text from '@/components/common/Text'
import { SvgIcon, TyMark } from '@/components/common/SvgIcon'
import PlayDetailVertical from '@/screens/PlayDetail/Vertical'
import { usesImmersiveBackdropCover } from '@/screens/PlayDetail/Vertical/components/CoverBackdrop'
import { PAGE_COVER, type PlayerPresentation } from '@/screens/PlayDetail/presentation'
import {
  derivePlayerView, type PlayerPhase, type PlayerOverlay, type DragHandle, type DragKind,
} from './playerOverlay'
import {
  computeMorphCoverGeometry,
  MINI_CAPSULE_HEIGHT,
  type MiniPlayerGeometry,
  MINI_COVER_LEFT_OFFSET,
  MINI_COVER_RADIUS,
  MINI_COVER_SIZE,
  PLAY_DETAIL_COVER_RADIUS,
} from '@/screens/PlayDetail/coverGeometry'

const GestureHost = View

const MiniCapsuleProgressBar = memo(() => {
  const theme = useTheme()
  const { progress } = useProgress()
  const progressPct = `${Math.max(0, Math.min(1, progress || 0)) * 100}%` as `${number}%`
  return (
    <View
      pointerEvents="none"
      style={[
        styles.progressTrack,
        {
          backgroundColor: theme.isDark
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(18,36,42,0.06)',
        },
      ]}
    >
      <View
        style={[
          styles.progressFill,
          { width: progressPct, backgroundColor: theme['c-primary'] },
        ]}
      />
    </View>
  )
})

interface MiniPlayerBarProps {
  mini: MiniPlayerGeometry
  hasTrack: boolean
  coverSource: FastImageSource | null
  coverError: boolean
  showSharedCover: boolean
  player: PlayerOverlay
  pointerEvents: 'auto' | 'none'
  placeholderBg: string
  miniContentOpacity: Animated.AnimatedInterpolation<number>
  onOpenPlayer: (openQueue?: boolean) => void
  onPicError: () => void
}

/**
 * 隔离高频播放态（useIsPlay / useStatusText / useProgress）订阅：
 * 避免切播/暂停/缓冲文案刷新触发外层 MorphingPlayerSheet 与原生 MorphClip 重建 AnimatedProps。
 */
const MiniPlayerBar = memo(
  ({
    mini,
    hasTrack,
    coverSource,
    coverError,
    showSharedCover,
    player,
    pointerEvents,
    placeholderBg,
    miniContentOpacity,
    onOpenPlayer,
    onPicError,
  }: MiniPlayerBarProps) => {
    const theme = useTheme()
    const t = useI18n()
    const playerMusicInfo = usePlayerMusicInfo()
    const isPlay = useIsPlay()
    const statusText = useStatusText()

    const subtitle = hasTrack
      ? playerMusicInfo.singer || statusText || '天依音乐'
      : t('mini_player_idle_tip')

    return (
      <Animated.View
        pointerEvents={pointerEvents}
        style={[styles.miniBar, {
          left: mini.marginH, right: mini.marginH, bottom: mini.bottom + mini.safeBottom,
          opacity: miniContentOpacity,
        }]}
      >
        {pointerEvents === 'auto' ? <MiniCapsuleProgressBar /> : null}

        <TouchableOpacity
          style={styles.mainTouch}
          activeOpacity={0.82}
          onPress={() => {
            if (player.phase === 'closed' && hasTrack) onOpenPlayer(false)
          }}
        >
          <View
            style={[
              styles.artWrap,
              {
                backgroundColor: placeholderBg,
                opacity: showSharedCover ? 0 : 1,
              },
            ]}
          >
            {coverSource && !coverError ? (
              <FastImage
                source={coverSource}
                transition="none"
                resizeMode={FastImage.resizeMode.cover}
                style={styles.artImg}
                onError={onPicError}
              />
            ) : (
              <TyMark size={20} color={theme['c-primary-font']} />
            )}
          </View>

          <View style={styles.meta}>
            <Text size={13.5} style={styles.title} numberOfLines={1}>
              {playerMusicInfo.name || '天依音乐'}
            </Text>
            <Text size={11} color={theme['c-font-label']} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.actions}>
          <TouchableOpacity
            activeOpacity={0.68}
            style={styles.actionBtn}
            onPress={() => {
              if (player.phase === 'closed') void togglePlay()
            }}
          >
            <SvgIcon
              name={isPlay ? 'pause-solid' : 'play-solid'}
              size={23}
              color={theme['c-font']}
            />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.68}
            style={styles.actionBtn}
            onPress={() => {
              if (player.phase === 'closed' && hasTrack) onOpenPlayer(true)
            }}
          >
            <SvgIcon name="queue-list" size={20} color={theme['c-font-label']} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    )
  },
)

export interface MorphingPlayerSheetProps {
  componentId: string
  mini: MiniPlayerGeometry
  height: number
  expandProgress: Animated.Value
  player: PlayerOverlay
  phase: PlayerPhase
  presentation: PlayerPresentation
  onOpenPlayer: (openQueue?: boolean) => void
  onPreparePlayer: (openQueue: boolean) => void
}

/**
 * 一体化形态变形播放容器（迷你播放条 <-> 全屏播放页）：
 * - 全链路采用 StyleSheet.create 原始 raw dp，与原生 MorphClipView 及 coverGeometry 严格 0px 对齐；
 * - 全程由单一 expandProgress (0..1) + useNativeDriver: true 驱动；
 * - 单一共享圆角方形专辑封面常驻预热，原生插值位移/缩放/圆角/阴影，零闪烁交接；
 * - 收起定格态彻底卸载 PlayDetail 与进度订阅，维持零后台开销。
 */
export default memo(
  ({
    componentId,
    mini,
    height: winHeight,
    expandProgress,
    player,
    phase,
    presentation,
    onOpenPlayer,
    onPreparePlayer,
  }: MorphingPlayerSheetProps) => {
    const theme = useTheme()
    const { width: winWidth } = useWindowSize()
    const statusBarHeight = useStatusbarHeight()
    const { keyboardShown } = useKeyboard()
    const playMusicInfo = usePlayMusicInfo()
    const playerMusicInfo = usePlayerMusicInfo()
    const playerStyle = useSettingValue('playDetail.style')
    const background = useSettingValue('theme.playerBackground')
    const playerBgPicPath = useSettingValue('theme.playerBgPicPath')

    const rawMusicInfo = playMusicInfo.musicInfo
    const metaPic = rawMusicInfo
      ? 'progress' in rawMusicInfo
        ? rawMusicInfo.metadata.musicInfo.meta?.picUrl
        : rawMusicInfo.meta?.picUrl
      : undefined
    const coverUrl = playerMusicInfo.pic || metaPic || ''
    const immersive = usesImmersiveBackdropCover(playerStyle, background, playerBgPicPath, coverUrl)
    const hasTrack = Boolean(playerMusicInfo.id || rawMusicInfo)

    const [coverError, setCoverError] = useState(false)
    useEffect(() => {
      setCoverError(false)
    }, [coverUrl])

    const coverUri = useMemo(() => {
      if (!coverUrl) return ''
      return coverUrl.startsWith('/') ? `file://${coverUrl}` : coverUrl
    }, [coverUrl])

    const coverSource = useMemo<FastImageSource | null>(
      () =>
        coverUri
          ? {
              uri: coverUri,
              headers: defaultHeaders,
              priority: FastImage.priority.high,
              cache: FastImage.cacheControl.immutable,
            }
          : null,
      [coverUri],
    )

    const handlePicError = useCallback(() => {
      setCoverError(true)
      if (playerMusicInfo.pic) {
        setLoadErrorPicUrl(playerMusicInfo.pic)
        setMusicInfo({ pic: null })
      }
    }, [playerMusicInfo.pic])

    const snapshot = useSyncExternalStore(presentation.subscribe, presentation.getSnapshot)
    const { overlayActive, mountPlayDetail, pointerEvents, showSharedCover } =
      derivePlayerView(phase, keyboardShown, hasTrack, snapshot)
    const keyboardHidden = keyboardShown && !overlayActive
    const canPullMini = useRef(false)
    canPullMini.current = hasTrack && !keyboardShown
    const headerBottom = useRef(0)
    headerBottom.current = statusBarHeight + 64
    const scrubbing = useRef(false)
    const onScrubStateChange = useCallback((value: boolean) => {
      scrubbing.current = value
    }, [])

    // 响应器始终留在裁剪层外。返回键抢占后，后续事件仍携带旧手指的句柄。
    const gesture = useMemo(() => {
      let handle: DragHandle | null = null
      let kind: DragKind
      let startY = 0
      let initialDy = 0
      let multiTouch = false
      const terminate = () => {
        if (handle) player.terminateDrag(handle)
        handle = null
      }
      return PanResponder.create({
        onStartShouldSetPanResponderCapture: evt => {
          if (isModalVisible()) return false
          multiTouch = evt.nativeEvent.touches.length !== 1
          if (multiTouch) return false
          startY = evt.nativeEvent.pageY
          initialDy = 0
          if (!derivePlayerView(player.phase).isAnimating) return false
          kind = 'interrupt'
          return true
        },
        onMoveShouldSetPanResponderCapture: (evt, gs) => {
          if (isModalVisible()) return false
          if (evt.nativeEvent.touches.length !== 1) multiTouch = true
          if (multiTouch || scrubbing.current) return false
          const { pageIndex, queuePhase } = presentation.getSnapshot()
          if (player.phase === 'closed') {
            if (!canPullMini.current || gs.dy >= -8 || -gs.dy <= Math.abs(gs.dx) * 1.2) return false
            kind = 'mini'
          } else if (player.phase === 'open') {
            if (queuePhase !== 'hidden' || gs.dy < 8 || gs.dy <= Math.abs(gs.dx) * 1.15) return false
            if (pageIndex !== PAGE_COVER && startY > headerBottom.current) return false
            kind = 'dismiss'
          } else return false
          // RN 在 Grant 时将 dy 归零，保留捕获前的位移。
          initialDy = gs.dy
          return true
        },
        onPanResponderGrant: () => {
          if (kind === 'mini' && player.phase === 'closed') onPreparePlayer(false)
          handle = player.startDrag(kind)
          if (handle && initialDy) player.moveDrag(handle, initialDy)
        },
        onPanResponderStart: evt => {
          if (evt.nativeEvent.touches.length > 1) terminate()
        },
        onPanResponderTerminationRequest: evt => evt.nativeEvent.touches.length > 1,
        onPanResponderMove: (evt, gs) => {
          if (!handle || evt.nativeEvent.touches.length !== 1) return
          player.moveDrag(handle, initialDy + gs.dy)
        },
        onPanResponderRelease: (_evt, gs) => {
          if (!handle) return
          player.releaseDrag(handle, initialDy + gs.dy, gs.vy)
          handle = null
        },
        onPanResponderTerminate: terminate,
        onPanResponderReject: terminate,
      })
    }, [player, presentation, onPreparePlayer])

    const coverGeom = useMemo(
      () => computeMorphCoverGeometry(winWidth, winHeight, statusBarHeight, mini),
      [winWidth, winHeight, statusBarHeight, mini],
    )

    // 错峰透明与共享封面几何/圆角/阴影原生插值（全链路 useNativeDriver: true）
    const frostedOpacity = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 0.08],
          outputRange: [1, 0],
          extrapolate: 'clamp',
        }),
      [expandProgress],
    )
    const miniContentOpacity = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 0.16],
          outputRange: [1, 0],
          extrapolate: 'clamp',
        }),
      [expandProgress],
    )
    const coverTranslateX = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [coverGeom.deltaX, 0],
          extrapolate: 'clamp',
        }),
      [expandProgress, coverGeom.deltaX],
    )
    const coverTranslateY = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [coverGeom.deltaY, 0],
          extrapolate: 'clamp',
        }),
      [expandProgress, coverGeom.deltaY],
    )
    const coverScale = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [coverGeom.minScale, 1],
          extrapolate: 'clamp',
        }),
      [expandProgress, coverGeom.minScale],
    )
    // 原生 borderRadius 补偿缩放比：收起端缩放后严格呈现 9dp，展开端平滑过渡至 20dp（或正圆）
    const coverBorderRadius = useMemo(() => {
      const startR = Math.min(
        coverGeom.expanded.size / 2,
        MINI_COVER_RADIUS / Math.max(coverGeom.minScale, 0.01),
      )
      const endR = playerStyle === 'circle' ? coverGeom.expanded.size / 2 : PLAY_DETAIL_COVER_RADIUS
      return expandProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [startR, endR],
        extrapolate: 'clamp',
      })
    }, [expandProgress, coverGeom.expanded.size, coverGeom.minScale, playerStyle])

    const coverOpacity = useMemo(() => {
      if (!showSharedCover) return 0
      if (!immersive) return 1
      return expandProgress.interpolate({
        inputRange: [0, 0.18, 0.72],
        outputRange: [1, 1, 0],
        extrapolate: 'clamp',
      })
    }, [showSharedCover, immersive, expandProgress])

    const coverElevation = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 0.35, 1],
          outputRange: [0, 6, 14],
          extrapolate: 'clamp',
        }),
      [expandProgress],
    )

    const placeholderBg = theme.isDark
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(56,168,232,0.12)'

    return (
      <GestureHost
        collapsable={false}
        style={StyleSheet.absoluteFill}
        pointerEvents={pointerEvents.gestureHost}
        {...gesture.panHandlers}
      >
        <MorphClip
          morphProgress={expandProgress}
          collapsedMarginH={mini.marginH}
          collapsedBottom={mini.bottom}
          collapsedHeight={mini.height}
          collapsedRadius={mini.radius}
          pointerEvents={pointerEvents.morphClip}
          style={keyboardHidden ? MORPH_STYLE_HIDDEN : MORPH_STYLE_VISIBLE}
        >
          {/* 1. 底板覆盖导航区，交互行单独避让系统手势。 */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute', left: mini.marginH, right: mini.marginH,
              bottom: mini.bottom, height: mini.height, opacity: frostedOpacity,
            }}
          >
            <FrostedGlass
              cornerRadius={mini.radius}
              paused={keyboardHidden || overlayActive}
              style={styles.frostedFill}
            />
          </Animated.View>

          {/* 2. 全屏播放页层（收起定格时彻底卸载，零后台订阅） */}
          {mountPlayDetail ? (
            <View
              style={StyleSheet.absoluteFill}
              pointerEvents={pointerEvents.playDetail}
            >
              <PlayDetailVertical
                componentId={componentId}
                overlayMode
                overlayHeight={winHeight - mini.safeBottom}
                overlayPhase={phase}
                overlayOwnsStatusBar={player.ownsStatusBar}
                presentation={presentation}
                expandProgress={expandProgress}
                morphCoverActive={showSharedCover}
                onRequestCloseOverlay={player.close}
                onOverlayScrubChange={onScrubStateChange}
              />
            </View>
          ) : null}

          {/* 3. MiniPlayer 交互内容层（独立订阅播放态，0 -> 0.16 率先淡出） */}
          <MiniPlayerBar
            mini={mini}
            hasTrack={hasTrack}
            coverSource={coverSource}
            coverError={coverError}
            showSharedCover={showSharedCover}
            player={player}
            pointerEvents={pointerEvents.mini}
            placeholderBg={placeholderBg}
            miniContentOpacity={miniContentOpacity}
            onOpenPlayer={onOpenPlayer}
            onPicError={handlePicError}
          />

          {/* 4. 常驻预热的单一共享变形封面层（零重挂闪烁，原生插值位移/缩放/圆角/阴影） */}
          {hasTrack ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sharedCover,
                {
                  left: coverGeom.expanded.left,
                  top: coverGeom.expanded.top,
                  width: coverGeom.expanded.size,
                  height: coverGeom.expanded.size,
                  borderRadius: coverBorderRadius,
                  opacity: coverOpacity,
                  elevation: showSharedCover ? coverElevation : 0,
                  shadowOpacity: showSharedCover ? 0.36 : 0,
                  transform: [
                    { translateX: coverTranslateX },
                    { translateY: coverTranslateY },
                    { scale: coverScale },
                  ],
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.sharedCoverClip,
                  {
                    borderRadius: coverBorderRadius,
                    backgroundColor: placeholderBg,
                  },
                ]}
              >
                {coverSource && !coverError ? (
                  <FastImage
                    source={coverSource}
                    transition="none"
                    resizeMode={FastImage.resizeMode.cover}
                    style={styles.sharedCoverImg}
                  />
                ) : (
                  <TyMark size={56} color={theme['c-primary-font']} />
                )}
              </Animated.View>
            </Animated.View>
          ) : null}
        </MorphClip>
      </GestureHost>
    )
  },
)

// 严格使用 StyleSheet.create 原始 raw dp，避免 createStyle 缩放导致与 MorphClipView / coverGeometry 错位
const styles = StyleSheet.create({
  morphHost: {
    zIndex: 40,
    elevation: 6,
  },
  hiddenHost: {
    opacity: 0,
    elevation: 0,
  },
  frostedFill: {
    flex: 1,
  },
  miniBar: {
    position: 'absolute',
    height: MINI_CAPSULE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: MINI_COVER_LEFT_OFFSET,
    paddingRight: 8,
  },
  progressTrack: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 0,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 1,
  },
  mainTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    height: '100%',
  },
  artWrap: {
    width: MINI_COVER_SIZE,
    height: MINI_COVER_SIZE,
    borderRadius: MINI_COVER_RADIUS,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImg: {
    width: '100%',
    height: '100%',
    borderRadius: MINI_COVER_RADIUS,
  },
  meta: {
    flex: 1,
    justifyContent: 'center',
    gap: 1,
  },
  title: {
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    width: 38,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharedCover: {
    position: 'absolute',
    backgroundColor: 'rgba(18, 24, 36, 0.35)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 20,
    zIndex: 60,
  },
  sharedCoverClip: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharedCoverImg: {
    width: '100%',
    height: '100%',
  },
})

const MORPH_STYLE_VISIBLE = [StyleSheet.absoluteFill, styles.morphHost]
const MORPH_STYLE_HIDDEN = [StyleSheet.absoluteFill, styles.morphHost, styles.hiddenHost]
