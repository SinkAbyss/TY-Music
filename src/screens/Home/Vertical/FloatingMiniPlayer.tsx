import { memo, useCallback, useMemo, useRef } from 'react'
import { PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useKeyboard } from '@/utils/hooks'
import { useIsPlay, usePlayerMusicInfo, useProgress, useStatusText } from '@/store/player/hook'
import { togglePlay } from '@/core/player/player'
import { setLoadErrorPicUrl, setMusicInfo } from '@/core/player/playInfo'
import FrostedGlass from '@/components/common/FrostedGlass'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { createStyle } from '@/utils/tools'

export const FLOATING_MINI_PLAYER_HEIGHT = 58
export const FLOATING_MINI_PLAYER_BOTTOM = 14

interface FloatingMiniPlayerProps {
  onOpenPlayer: (openQueue?: boolean) => void
  onDragStart: () => void
  onDragMove: (dy: number) => void
  onDragEnd: (dy: number, vy: number) => void
}

export default memo(
  ({ onOpenPlayer, onDragStart, onDragMove, onDragEnd }: FloatingMiniPlayerProps) => {
    const theme = useTheme()
    const t = useI18n()
    const { keyboardShown } = useKeyboard()
    const musicInfo = usePlayerMusicInfo()
    const isPlay = useIsPlay()
    const statusText = useStatusText()
    const { progress } = useProgress()

    const hasTrack = Boolean(musicInfo.id)
    const hasTrackRef = useRef(hasTrack)
    hasTrackRef.current = hasTrack
    const draggingRef = useRef(false)
    const handlersRef = useRef({ onOpenPlayer, onDragStart, onDragMove, onDragEnd })
    handlersRef.current = { onOpenPlayer, onDragStart, onDragMove, onDragEnd }

    const handlePicError = useCallback((url: string | number) => {
      setLoadErrorPicUrl(url as string)
      setMusicInfo({ pic: null })
    }, [])

    const panResponder = useMemo(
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

    if (keyboardShown) return null

    const progressPct = `${Math.max(0, Math.min(1, progress || 0)) * 100}%` as `${number}%`
    const subtitle = musicInfo.id
      ? musicInfo.singer || statusText || '天依音乐'
      : t('mini_player_idle_tip')

    return (
      <View style={styles.host} pointerEvents="box-none">
        <View style={styles.capsuleWrap} {...panResponder.panHandlers}>
          <FrostedGlass cornerRadius={29} blurRadius={20} style={styles.capsule}>
            {/* 胶囊底部极细播放进度线 */}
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
                    backgroundColor: theme.isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(56,168,232,0.12)',
                  },
                ]}
              >
                {musicInfo.pic ? (
                  <Image
                    url={musicInfo.pic}
                    style={styles.artImg}
                    onError={handlePicError}
                  />
                ) : (
                  <SvgIcon name="album-disc" size={20} color={theme['c-primary-font']} />
                )}
              </View>

              <View style={styles.meta}>
                <Text size={13.5} style={styles.title} numberOfLines={1}>
                  {musicInfo.name || '天依音乐'}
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
          </FrostedGlass>
        </View>
      </View>
    )
  },
)

const styles = createStyle({
  host: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: FLOATING_MINI_PLAYER_BOTTOM,
    zIndex: 25,
  },
  capsuleWrap: {
    height: FLOATING_MINI_PLAYER_HEIGHT,
    borderRadius: 29,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
  },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 9,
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
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImg: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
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
})
