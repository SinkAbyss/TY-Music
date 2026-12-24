import { memo, useMemo, useRef } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayMusicInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { useWindowSize } from '@/utils/hooks'
import { defaultHeaders } from '@/components/common/Image'

let backdropSvgSeq = 0

export interface PlayDetailPalette {
  immersiveDark: boolean
  baseBg: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  accent: string
  surfaceGlass: string
  surfaceGlassStrong: string
  borderGlass: string
  trackBg: string
  trackBuffered: string
  trackFill: string
  playBtnBg: string
  playBtnIcon: string
  queueBg: string
}

const FALLBACK_GRADIENTS = [
  ['#16263a', '#101826', '#0a0e16'],
  ['#1b2438', '#13192a', '#0a0d16'],
  ['#132a35', '#0e1d26', '#091016'],
  ['#221f36', '#151424', '#0b0a14'],
  ['#182a2c', '#101d20', '#091012'],
] as const

const pickFallbackGradient = (seed: string) => {
  if (!seed) return FALLBACK_GRADIENTS[0]
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length]
}

export const usePlayDetailPalette = (): PlayDetailPalette => {
  const theme = useTheme()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const customBgPicPath = useSettingValue('theme.customBgPicPath')

  return useMemo<PlayDetailPalette>(() => {
    // 动态封面柔光背景默认采用沉浸深色柔光遮罩，保证亮/暗封面下文字始终高对比清晰。
    const useImmersiveDark = dynamicBg && !customBgPicPath
    if (useImmersiveDark) {
      return {
        immersiveDark: true,
        baseBg: '#0c111a',
        textPrimary: 'rgba(255, 255, 255, 0.96)',
        textSecondary: 'rgba(255, 255, 255, 0.68)',
        textMuted: 'rgba(255, 255, 255, 0.44)',
        accent: '#66ccff',
        surfaceGlass: 'rgba(255, 255, 255, 0.10)',
        surfaceGlassStrong: 'rgba(255, 255, 255, 0.17)',
        borderGlass: 'rgba(255, 255, 255, 0.15)',
        trackBg: 'rgba(255, 255, 255, 0.20)',
        trackBuffered: 'rgba(255, 255, 255, 0.34)',
        trackFill: 'rgba(255, 255, 255, 0.95)',
        playBtnBg: 'rgba(255, 255, 255, 0.96)',
        playBtnIcon: '#0e1420',
        queueBg: 'rgba(12, 16, 24, 0.92)',
      }
    }

    if (theme.isDark) {
      return {
        immersiveDark: true,
        baseBg: theme['c-content-background'],
        textPrimary: theme['c-font'],
        textSecondary: theme['c-font-label'],
        textMuted: 'rgba(255, 255, 255, 0.40)',
        accent: theme['c-primary'],
        surfaceGlass: 'rgba(255, 255, 255, 0.08)',
        surfaceGlassStrong: 'rgba(255, 255, 255, 0.14)',
        borderGlass: theme['c-border-background'],
        trackBg: 'rgba(255, 255, 255, 0.16)',
        trackBuffered: 'rgba(255, 255, 255, 0.28)',
        trackFill: theme['c-primary'],
        playBtnBg: theme['c-primary'],
        playBtnIcon: '#0c111a',
        queueBg: 'rgba(15, 19, 27, 0.96)',
      }
    }

    return {
      immersiveDark: false,
      baseBg: theme['c-main-background'],
      textPrimary: theme['c-font'],
      textSecondary: theme['c-font-label'],
      textMuted: theme['c-450'],
      accent: theme['c-primary'],
      surfaceGlass: 'rgba(255, 255, 255, 0.72)',
      surfaceGlassStrong: 'rgba(255, 255, 255, 0.90)',
      borderGlass: theme['c-border-background'],
      trackBg: theme['c-primary-light-300-alpha-800'],
      trackBuffered: theme['c-primary-light-400-alpha-700'],
      trackFill: theme['c-primary'],
      playBtnBg: theme['c-primary'],
      playBtnIcon: '#ffffff',
      queueBg: 'rgba(249, 251, 253, 0.97)',
    }
  }, [dynamicBg, customBgPicPath, theme])
}

export default memo(({ children }: { children: React.ReactNode }) => {
  const theme = useTheme()
  const palette = usePlayDetailPalette()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const customBgPicPath = useSettingValue('theme.customBgPicPath')
  const picOpacity = useSettingValue('theme.picOpacity')
  const blur = useSettingValue('theme.blur')
  const playMusicInfo = usePlayMusicInfo()
  const playerMusicInfo = usePlayerMusicInfo()
  const { width, height } = useWindowSize()
  const svgIds = useRef<null | { base: string; glow: string; scrim: string }>(null)
  if (!svgIds.current) {
    const seq = ++backdropSvgSeq
    svgIds.current = {
      base: `pdBaseGrad_${seq}`,
      glow: `pdGlow_${seq}`,
      scrim: `pdScrim_${seq}`,
    }
  }

  const musicInfo = playMusicInfo.musicInfo
    ? ('progress' in playMusicInfo.musicInfo ? playMusicInfo.musicInfo.metadata.musicInfo : playMusicInfo.musicInfo)
    : null
  const coverUrl = playerMusicInfo.pic || musicInfo?.meta?.picUrl || ''
  const useAmbientCover = dynamicBg && !customBgPicPath
  const fallbackColors = useMemo(
    () => pickFallbackGradient(musicInfo?.id || musicInfo?.name || ''),
    [musicInfo?.id, musicInfo?.name],
  )

  const imageSource = useMemo(() => {
    if (customBgPicPath) {
      return {
        uri: customBgPicPath.startsWith('/') ? `file://${customBgPicPath}` : customBgPicPath,
      }
    }
    if (!useAmbientCover || !coverUrl) return null
    if (coverUrl.startsWith('/')) return { uri: `file://${coverUrl}` }
    return { uri: coverUrl, headers: defaultHeaders }
  }, [customBgPicPath, useAmbientCover, coverUrl])

  return (
    <View style={[styles.root, { backgroundColor: palette.baseBg }]}>
      {useAmbientCover ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={svgIds.current.base} x1="0" y1="0" x2="0.4" y2="1">
                <Stop offset="0" stopColor={fallbackColors[0]} stopOpacity="1" />
                <Stop offset="0.52" stopColor={fallbackColors[1]} stopOpacity="1" />
                <Stop offset="1" stopColor={fallbackColors[2]} stopOpacity="1" />
              </LinearGradient>
              <RadialGradient id={svgIds.current.glow} cx="50%" cy="28%" r="62%">
                <Stop offset="0" stopColor={theme['c-primary']} stopOpacity="0.22" />
                <Stop offset="1" stopColor={theme['c-primary']} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.base})`} />
            <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.glow})`} />
          </Svg>
          {imageSource ? (
            <Image
              source={imageSource}
              blurRadius={46}
              resizeMode="cover"
              style={[
                styles.ambientImage,
                { width: width * 1.28, height: height * 1.28, left: -width * 0.14, top: -height * 0.14 },
              ]}
            />
          ) : null}
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={svgIds.current.scrim} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#080c14" stopOpacity="0.34" />
                <Stop offset="0.48" stopColor="#080c14" stopOpacity="0.54" />
                <Stop offset="1" stopColor="#060910" stopOpacity="0.86" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.scrim})`} />
          </Svg>
        </View>
      ) : imageSource ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image
            source={imageSource}
            blurRadius={blur}
            resizeMode="cover"
            style={{ width, height }}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme['c-content-background'], opacity: picOpacity / 100 },
            ]}
          />
        </View>
      ) : null}
      {children}
    </View>
  )
})

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  ambientImage: {
    position: 'absolute',
    opacity: 0.78,
  },
})
