import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  type GestureResponderHandlers,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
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
import { SvgIcon } from '@/components/common/SvgIcon'
import PlayDetailVertical, {
  type PlayDetailVerticalHandle,
} from '@/screens/PlayDetail/Vertical'
import {
  computeMorphCoverGeometry,
  MINI_CAPSULE_BOTTOM,
  MINI_CAPSULE_HEIGHT,
  MINI_CAPSULE_MARGIN_H,
  MINI_CAPSULE_RADIUS,
  MINI_COVER_LEFT_OFFSET,
  MINI_COVER_RADIUS,
  MINI_COVER_SIZE,
  PLAY_DETAIL_COVER_RADIUS,
} from '@/screens/PlayDetail/coverGeometry'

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
  hasTrack: boolean
  coverSource: FastImageSource | null
  coverError: boolean
  showSharedCover: boolean
  playerOpen: boolean
  keyboardHidden: boolean
  placeholderBg: string
  miniContentOpacity: Animated.AnimatedInterpolation<number>
  panHandlers: GestureResponderHandlers
  onOpenPlayer: (openQueue?: boolean) => void
  onPicError: () => void
}

/**
 * 隔离高频播放态（useIsPlay / useStatusText / useProgress）订阅：
 * 避免切播/暂停/缓冲文案刷新触发外层 MorphingPlayerSheet 与原生 MorphClip 重建 AnimatedProps。
 */
const MiniPlayerBar = memo(
  ({
    hasTrack,
    coverSource,
    coverError,
    showSharedCover,
    playerOpen,
    keyboardHidden,
    placeholderBg,
    miniContentOpacity,
    panHandlers,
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
        pointerEvents={playerOpen || keyboardHidden ? 'none' : 'auto'}
        style={[styles.miniAnchored, styles.miniBar, { opacity: miniContentOpacity }]}
        {...panHandlers}
      >
        {!playerOpen && !keyboardHidden ? <MiniCapsuleProgressBar /> : null}

        <TouchableOpacity
          style={styles.mainTouch}
          activeOpacity={0.82}
          onPress={() => {
            if (hasTrack) onOpenPlayer(false)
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
              <SvgIcon name="album-disc" size={20} color={theme['c-primary-font']} />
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
            onPress={togglePlay}
          >
            <SvgIcon
              name={isPlay ? 'pause-solid' : 'play-solid'}
              size={21}
              color={theme['c-font']}
            />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.68}
            style={styles.actionBtn}
            onPress={() => {
              if (hasTrack) onOpenPlayer(true)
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
  expandProgress: Animated.Value
  playerOpen: boolean
  playerDragging: boolean
  playerAnimating: boolean
  playerOverlayDragging: boolean
  openQueueSignal: number
  activePlayPage: number
  playQueueOpen: boolean
  playerOverlayRef: React.RefObject<PlayDetailVerticalHandle>
  onOpenPlayer: (openQueue?: boolean) => void
  onRequestCloseOverlay: (animated?: boolean) => void
  onDragStart: () => void
  onDragMove: (dy: number) => void
  onDragEnd: (dy: number, vy: number) => void
  onOverlayDismissDragStart: () => void
  onOverlayDismissDragMove: (dy: number) => void
  onOverlayDismissCancel: () => void
  onPageIndexChange: (page: number) => void
  onQueueVisibleChange: (visible: boolean) => void
}

/**
 * 一体化形态变形播放容器（MiniPlayer 胶囊 <-> 全屏播放页）：
 * - 全链路采用 StyleSheet.create 原始 raw dp，与原生 MorphClipView 及 coverGeometry 严格 0px 对齐；
 * - 全程由单一 expandProgress (0..1) + useNativeDriver: true 驱动；
 * - 单一共享圆角方形专辑封面常驻预热，原生插值位移/缩放/圆角/阴影，零闪烁交接；
 * - 收起定格态彻底卸载 PlayDetail 与进度订阅，维持零后台开销。
 */
export default memo(
  ({
    componentId,
    expandProgress,
    playerOpen,
    playerDragging,
    playerAnimating,
    playerOverlayDragging,
    openQueueSignal,
    activePlayPage,
    playQueueOpen,
    playerOverlayRef,
    onOpenPlayer,
    onRequestCloseOverlay,
    onDragStart,
    onDragMove,
    onDragEnd,
    onOverlayDismissDragStart,
    onOverlayDismissDragMove,
    onOverlayDismissCancel,
    onPageIndexChange,
    onQueueVisibleChange,
  }: MorphingPlayerSheetProps) => {
    const theme = useTheme()
    const { width: winWidth, height: winHeight } = useWindowSize()
    const statusBarHeight = useStatusbarHeight()
    const { keyboardShown } = useKeyboard()
    const playMusicInfo = usePlayMusicInfo()
    const playerMusicInfo = usePlayerMusicInfo()
    const isCoverSpin = useSettingValue('playDetail.isCoverSpin')

    const rawMusicInfo = playMusicInfo.musicInfo
    const metaPic = rawMusicInfo
      ? 'progress' in rawMusicInfo
        ? rawMusicInfo.metadata.musicInfo.meta?.picUrl
        : rawMusicInfo.meta?.picUrl
      : undefined
    const coverUrl = playerMusicInfo.pic || metaPic || ''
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

    const hasTrackRef = useRef(hasTrack)
    hasTrackRef.current = hasTrack
    const draggingRef = useRef(false)
    const handlersRef = useRef({ onOpenPlayer, onDragStart, onDragMove, onDragEnd })
    handlersRef.current = { onOpenPlayer, onDragStart, onDragMove, onDragEnd }

    const miniPanResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => false,
          onMoveShouldSetPanResponder: (_evt, gs) => {
            if (!hasTrackRef.current) return false
            return gs.dy < -8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.2
          },
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: () => {
            draggingRef.current = true
            handlersRef.current.onDragStart()
          },
          onPanResponderMove: (_evt, gs) => {
            if (!draggingRef.current) return
            handlersRef.current.onDragMove(gs.dy)
          },
          onPanResponderRelease: (_evt, gs) => {
            if (!draggingRef.current) return
            draggingRef.current = false
            handlersRef.current.onDragEnd(gs.dy, gs.vy)
          },
          onPanResponderTerminate: () => {
            if (!draggingRef.current) return
            draggingRef.current = false
            handlersRef.current.onDragEnd(0, 0)
          },
        }),
      [],
    )

    const coverGeom = useMemo(
      () => computeMorphCoverGeometry(winWidth, winHeight, statusBarHeight),
      [winWidth, winHeight, statusBarHeight],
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
    const morphTintOpacity = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 0.03, 0.18, 0.26],
          outputRange: [0, 1, 1, 0],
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
      const endR = isCoverSpin ? coverGeom.expanded.size / 2 : PLAY_DETAIL_COVER_RADIUS
      return expandProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [startR, endR],
        extrapolate: 'clamp',
      })
    }, [expandProgress, coverGeom.expanded.size, coverGeom.minScale, isCoverSpin])

    const coverElevation = useMemo(
      () =>
        expandProgress.interpolate({
          inputRange: [0, 0.35, 1],
          outputRange: [0, 6, 14],
          extrapolate: 'clamp',
        }),
      [expandProgress],
    )

    const overlayActive = playerOpen || playerDragging || playerAnimating
    const isMorphing = playerDragging || playerAnimating || playerOverlayDragging
    const keyboardHidden = keyboardShown && !overlayActive
    const showSharedCover =
      hasTrack &&
      overlayActive &&
      isMorphing &&
      activePlayPage === 1 &&
      !playQueueOpen

    const placeholderBg = theme.isDark
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(56,168,232,0.12)'

    return (
      <MorphClip
        morphProgress={expandProgress}
        collapsedMarginH={MINI_CAPSULE_MARGIN_H}
        collapsedBottom={MINI_CAPSULE_BOTTOM}
        collapsedHeight={MINI_CAPSULE_HEIGHT}
        collapsedRadius={MINI_CAPSULE_RADIUS}
        pointerEvents={keyboardHidden ? 'none' : 'box-none'}
        style={keyboardHidden ? MORPH_STYLE_HIDDEN : MORPH_STYLE_VISIBLE}
      >
        {/* 1. 胶囊 -> 全屏流光的无缝过渡底色层（消除慢拖 0.02..0.16 期间的胶囊边界台阶） */}
        {overlayActive ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: theme.isDark ? '#1A242A' : '#F4F8FA',
                opacity: morphTintOpacity,
              },
            ]}
          />
        ) : null}

        {/* 2. 底部常驻实时毛玻璃胶囊底板（变形/拖拽/展开期暂停 CPU 抓拍，定格回 p=0 自动刷新） */}
        <Animated.View
          pointerEvents="none"
          style={[styles.miniAnchored, { opacity: frostedOpacity }]}
        >
          <FrostedGlass
            cornerRadius={MINI_CAPSULE_RADIUS}
            blurRadius={20}
            paused={keyboardHidden || overlayActive || playerOverlayDragging}
            style={styles.frostedFill}
          />
        </Animated.View>

        {/* 3. 全屏播放页层（收起定格时彻底卸载，零后台订阅） */}
        {overlayActive ? (
          <View
            style={StyleSheet.absoluteFill}
            pointerEvents={playerOpen ? 'auto' : 'none'}
          >
            <PlayDetailVertical
              ref={playerOverlayRef}
              componentId={componentId}
              overlayMode
              overlayVisible={playerOpen}
              overlayActive={overlayActive}
              expandProgress={expandProgress}
              morphCoverActive={showSharedCover}
              openQueueSignal={openQueueSignal}
              onOverlayDismissDragStart={onOverlayDismissDragStart}
              onOverlayDismissDragMove={onOverlayDismissDragMove}
              onOverlayDismissCancel={onOverlayDismissCancel}
              onRequestCloseOverlay={onRequestCloseOverlay}
              onPageIndexChange={onPageIndexChange}
              onQueueVisibleChange={onQueueVisibleChange}
            />
          </View>
        ) : null}

        {/* 4. MiniPlayer 交互内容层（独立订阅播放态，0 -> 0.16 率先淡出） */}
        <MiniPlayerBar
          hasTrack={hasTrack}
          coverSource={coverSource}
          coverError={coverError}
          showSharedCover={showSharedCover}
          playerOpen={playerOpen}
          keyboardHidden={keyboardHidden}
          placeholderBg={placeholderBg}
          miniContentOpacity={miniContentOpacity}
          panHandlers={miniPanResponder.panHandlers}
          onOpenPlayer={onOpenPlayer}
          onPicError={handlePicError}
        />

        {/* 5. 常驻预热的单一共享变形封面层（零重挂闪烁，原生插值位移/缩放/圆角/阴影） */}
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
                opacity: showSharedCover ? 1 : 0,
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
                <SvgIcon name="album-disc" size={56} color={theme['c-primary-font']} />
              )}
            </Animated.View>
          </Animated.View>
        ) : null}
      </MorphClip>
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
  miniAnchored: {
    position: 'absolute',
    left: MINI_CAPSULE_MARGIN_H,
    right: MINI_CAPSULE_MARGIN_H,
    bottom: MINI_CAPSULE_BOTTOM,
    height: MINI_CAPSULE_HEIGHT,
  },
  frostedFill: {
    flex: 1,
  },
  miniBar: {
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
