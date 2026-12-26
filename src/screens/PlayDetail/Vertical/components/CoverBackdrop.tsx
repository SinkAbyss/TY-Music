import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  Image,
  Platform,
  requireNativeComponent,
  StyleSheet,
  UIManager,
  View,
  type ViewProps,
} from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayMusicInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { useWindowSize } from '@/utils/hooks'
import { defaultHeaders } from '@/components/common/Image'
import { extractCoverColors, type ExtractedCoverColors } from '@/utils/nativeModules/utils'

interface FlowBackgroundNativeProps extends ViewProps {
  colors: string[]
  paused?: boolean
  isLight?: boolean
}

const NativeFlowBackgroundView =
  Platform.OS === 'android' && UIManager.getViewManagerConfig?.('TYFlowBackgroundView')
    ? requireNativeComponent<FlowBackgroundNativeProps>('TYFlowBackgroundView')
    : null

let backdropSvgSeq = 0
const extractedColorCache = new Map<string, ExtractedCoverColors>()
const CoverColorsContext = createContext<ExtractedCoverColors | null>(null)

export interface PlayDetailPalette {
  isLightCover: boolean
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
  heartColor: string
  starColor: string
}

const VIVID_FALLBACK_PALETTES: readonly ExtractedCoverColors[] = [
  {
    primary: '#1E6F9F',
    secondary: '#4A3F9E',
    accent: '#46C7FF',
    deep: '#0C1F33',
    highlight: '#7CD8FF',
    inkPrimary: '#EEF6FF',
    isLight: false,
  },
  {
    primary: '#9E3E67',
    secondary: '#4D3B96',
    accent: '#FF75A0',
    deep: '#241022',
    highlight: '#FF9EC0',
    inkPrimary: '#FFF0F6',
    isLight: false,
  },
  {
    primary: '#B55A2F',
    secondary: '#7C2F5A',
    accent: '#FFA25B',
    deep: '#27130D',
    highlight: '#FFC28A',
    inkPrimary: '#FFF5EE',
    isLight: false,
  },
  {
    primary: '#1B7B6F',
    secondary: '#265694',
    accent: '#4CE0C6',
    deep: '#0B2224',
    highlight: '#7CEEE0',
    inkPrimary: '#ECFFF9',
    isLight: false,
  },
  {
    primary: '#5C43A8',
    secondary: '#2B6E9B',
    accent: '#9E82FF',
    deep: '#17112B',
    highlight: '#C2B0FF',
    inkPrimary: '#F3F0FF',
    isLight: false,
  },
] as const

const pickFallbackPalette = (seed: string): ExtractedCoverColors => {
  if (!seed) return VIVID_FALLBACK_PALETTES[0]
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return VIVID_FALLBACK_PALETTES[hash % VIVID_FALLBACK_PALETTES.length]
}

const hexToRgba = (hex: string, alpha: number, fallback = 'rgba(20, 26, 38, 1)'): string => {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return fallback
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return fallback
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export const usePlayDetailPalette = (): PlayDetailPalette => {
  const theme = useTheme()
  const coverColors = useContext(CoverColorsContext)

  return useMemo<PlayDetailPalette>(() => {
    if (coverColors) {
      const isLightCover = Boolean(coverColors?.isLight)
      if (isLightCover) {
        const ink = coverColors?.inkPrimary || '#261C3D'
        const fill = coverColors?.highlight || '#5A4A8A'
        const base = coverColors?.deep || '#EAE3F4'
        return {
          isLightCover: true,
          immersiveDark: false,
          baseBg: base,
          textPrimary: ink,
          textSecondary: hexToRgba(ink, 0.62, 'rgba(38, 28, 61, 0.62)'),
          textMuted: hexToRgba(ink, 0.42, 'rgba(38, 28, 61, 0.42)'),
          accent: fill,
          surfaceGlass: hexToRgba(ink, 0.065, 'rgba(38, 28, 61, 0.065)'),
          surfaceGlassStrong: hexToRgba(ink, 0.13, 'rgba(38, 28, 61, 0.13)'),
          borderGlass: hexToRgba(ink, 0.10, 'rgba(38, 28, 61, 0.10)'),
          trackBg: hexToRgba(ink, 0.15, 'rgba(38, 28, 61, 0.15)'),
          trackBuffered: hexToRgba(ink, 0.25, 'rgba(38, 28, 61, 0.25)'),
          trackFill: fill,
          heartColor: '#D6336C',
          starColor: '#D97706',
        }
      }

      const deep = coverColors?.deep || '#0D1B2C'
      const ink = coverColors?.inkPrimary || '#EEF6FF'
      const highlight = coverColors?.highlight || '#7CD8FF'
      return {
        isLightCover: false,
        immersiveDark: true,
        baseBg: deep,
        textPrimary: ink,
        textSecondary: hexToRgba(ink, 0.72, 'rgba(238, 246, 255, 0.72)'),
        textMuted: hexToRgba(ink, 0.44, 'rgba(238, 246, 255, 0.44)'),
        accent: highlight,
        surfaceGlass: 'rgba(255, 255, 255, 0.095)',
        surfaceGlassStrong: 'rgba(255, 255, 255, 0.17)',
        borderGlass: 'rgba(255, 255, 255, 0.14)',
        trackBg: 'rgba(255, 255, 255, 0.18)',
        trackBuffered: 'rgba(255, 255, 255, 0.30)',
        trackFill: highlight,
        heartColor: '#FF5C8D',
        starColor: '#F5B942',
      }
    }

    if (theme.isDark) {
      return {
        isLightCover: false,
        immersiveDark: true,
        baseBg: theme['c-content-background'],
        textPrimary: theme['c-font'],
        textSecondary: theme['c-font-label'],
        textMuted: 'rgba(255, 255, 255, 0.42)',
        accent: theme['c-primary'],
        surfaceGlass: 'rgba(255, 255, 255, 0.08)',
        surfaceGlassStrong: 'rgba(255, 255, 255, 0.15)',
        borderGlass: theme['c-border-background'],
        trackBg: 'rgba(255, 255, 255, 0.18)',
        trackBuffered: 'rgba(255, 255, 255, 0.30)',
        trackFill: theme['c-primary'],
        heartColor: '#FF5C8D',
        starColor: '#F5B942',
      }
    }

    return {
      isLightCover: true,
      immersiveDark: false,
      baseBg: theme['c-main-background'],
      textPrimary: theme['c-font'],
      textSecondary: theme['c-font-label'],
      textMuted: theme['c-450'],
      accent: theme['c-primary'],
      surfaceGlass: 'rgba(24, 35, 39, 0.06)',
      surfaceGlassStrong: 'rgba(24, 35, 39, 0.12)',
      borderGlass: theme['c-border-background'],
      trackBg: theme['c-primary-light-300-alpha-800'],
      trackBuffered: theme['c-primary-light-400-alpha-700'],
      trackFill: theme['c-primary'],
      heartColor: '#D6336C',
      starColor: '#D97706',
    }
  }, [theme, coverColors])
}

// 原生取色返回匹配封面明暗的整套颜色。强制切换基调时同时调整底色、文字和进度条。
function tint(color: string, light: boolean, amount: number) {
  const rgb = parseInt(color.slice(1), 16)
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
  return '#' + channels.map(channel =>
    Math.round(channel * (1 - amount) + (light ? 255 : 0) * amount).toString(16).padStart(2, '0')
  ).join('')
}

// 按光斑分配亮度和色差，等比缩放 RGB 与原亮度的距离，保留封面色相。
function flowColor(color: string, brightness: number, chroma: number) {
  const rgb = parseInt(color.slice(1), 16)
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
  const luma = channels[0] * 0.299 + channels[1] * 0.587 + channels[2] * 0.114
  const low = Math.min(...channels)
  const high = Math.max(...channels)
  const scale = high === low ? 0 : Math.min(
    chroma / (high - low),
    brightness / (luma - low),
    (255 - brightness) / (high - luma),
  )
  return '#' + channels.map(channel =>
    Math.round(brightness + (channel - luma) * scale).toString(16).padStart(2, '0')
  ).join('')
}

function toneColors(colors: ExtractedCoverColors, light: boolean): ExtractedCoverColors {
  const sameTone = colors.isLight === light
  return {
    isLight: light,
    primary: light ? flowColor(colors.primary, 188, 94) : flowColor(colors.primary, 88, 128),
    secondary: light ? flowColor(colors.secondary, 160, 100) : flowColor(colors.secondary, 56, 104),
    accent: light ? flowColor(colors.accent, 211, 86) : flowColor(colors.accent, 124, 148),
    deep: light ? flowColor(colors.deep, 235, 34) : flowColor(colors.deep, 24, 40),
    highlight: sameTone ? colors.highlight : tint(colors.primary, !light, light ? 0.36 : 0.45),
    inkPrimary: sameTone ? colors.inkPrimary : tint(colors.primary, !light, light ? 0.78 : 0.87),
  }
}

export function usesImmersiveBackdropCover(
  style: LX.AppSetting['playDetail.style'],
  background: LX.AppSetting['theme.playerBackground'],
  playerBgPicPath: string,
  coverUrl: string | null | undefined,
) {
  return style === 'immersive' && !(background === 'custom' && playerBgPicPath) && !!coverUrl
}

// 同一页的预览共用一次封面取色。
export function usePlayerArtwork() {
  const background = useSettingValue('theme.playerBackground')
  const playerBgPath = useSettingValue('theme.playerBgPicPath')
  const customBgPicPath = background === 'custom' ? playerBgPath : ''
  const useAmbientCover = !customBgPicPath
  const playMusicInfo = usePlayMusicInfo()
  const playerMusicInfo = usePlayerMusicInfo()
  const musicInfo = playMusicInfo.musicInfo
    ? ('progress' in playMusicInfo.musicInfo ? playMusicInfo.musicInfo.metadata.musicInfo : playMusicInfo.musicInfo)
    : null
  const coverUrl = playerMusicInfo.pic || musicInfo?.meta?.picUrl || ''
  const fallbackPalette = useMemo(
    () => pickFallbackPalette(musicInfo?.id || musicInfo?.name || ''),
    [musicInfo?.id, musicInfo?.name],
  )

  const [extractedColors, setExtractedColors] = useState<ExtractedCoverColors | null>(() =>
    coverUrl ? extractedColorCache.get(coverUrl) ?? null : null,
  )

  useEffect(() => {
    if (!useAmbientCover || !coverUrl) {
      setExtractedColors(null)
      return
    }
    const cached = extractedColorCache.get(coverUrl)
    if (cached) {
      setExtractedColors(cached)
      return
    }
    let cancelled = false
    void extractCoverColors(coverUrl).then(res => {
      if (cancelled) return
      if (!res) {
        setExtractedColors(null)
        return
      }
      if (extractedColorCache.size >= 64) {
        const firstKey = extractedColorCache.keys().next().value
        if (firstKey) extractedColorCache.delete(firstKey)
      }
      extractedColorCache.set(coverUrl, res)
      setExtractedColors(res)
    })
    return () => {
      cancelled = true
    }
  }, [useAmbientCover, coverUrl])

  return { musicInfo, coverUrl, background, customBgPicPath, extractedColors, fallbackPalette }
}

interface BackdropProps {
  children: React.ReactNode
  paused?: boolean
  backdropOpacity?: Animated.AnimatedInterpolation<number> | Animated.Value
}

export default memo((props: BackdropProps) => {
  const artwork = usePlayerArtwork()
  const style = useSettingValue('playDetail.style')
  const { width, height } = useWindowSize()
  return <PlayerBackdrop {...props} artwork={artwork} style={style} width={width} height={height} />
})

export function PlayerBackdrop({
  children, artwork, style, width, height, paused = false, backdropOpacity,
  dynamicFlow, immersiveAutoTone,
}: BackdropProps & {
  artwork: ReturnType<typeof usePlayerArtwork>
  style: LX.AppSetting['playDetail.style']
  width: number
  height: number
  dynamicFlow?: boolean
  immersiveAutoTone?: boolean
}) {
  const theme = useTheme()
  const { background, customBgPicPath, coverUrl, extractedColors, fallbackPalette } = artwork
  const useAmbientCover = !customBgPicPath
  const picOpacity = useSettingValue('theme.playerPicOpacity')
  const blur = useSettingValue('theme.playerBlur')
  const savedFlow = useSettingValue('playDetail.dynamicFlow')
  const savedAutoTone = useSettingValue('playDetail.immersiveAutoTone')
  const immersive = usesImmersiveBackdropCover(style, background, customBgPicPath, coverUrl)
  const flowPaused = paused || !(dynamicFlow ?? savedFlow)
  const autoTone = immersiveAutoTone ?? savedAutoTone
  const lightFlow = background === 'lightFlow' || (background !== 'darkFlow' && !theme.isDark)
  const isLightCover = immersive && autoTone ? extractedColors?.isLight ?? lightFlow : lightFlow
  const activeColors = useMemo(
    () => toneColors(extractedColors ?? fallbackPalette, isLightCover),
    [extractedColors, fallbackPalette, isLightCover],
  )

  const svgIds = useRef<null | {
    base: string
    orb1: string
    orb2: string
    orb3: string
    edges: string
    scrim: string
  }>(null)
  if (!svgIds.current) {
    const seq = ++backdropSvgSeq
    svgIds.current = {
      base: `pdBaseGrad_${seq}`,
      orb1: `pdOrb1_${seq}`,
      orb2: `pdOrb2_${seq}`,
      orb3: `pdOrb3_${seq}`,
      edges: `pdEdges_${seq}`,
      scrim: `pdScrim_${seq}`,
    }
  }

  // JS SVG 兜底动效（仅在原生 AGSL Shader 不可用时运行）
  const driftAnim = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!useAmbientCover || NativeFlowBackgroundView || flowPaused) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(driftAnim, {
          toValue: 1,
          duration: 4200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(driftAnim, {
          toValue: 0,
          duration: 4200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [useAmbientCover, flowPaused, driftAnim])

  const orbTranslateX = driftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-42, 42],
  })
  const orbTranslateY = driftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-34, 38],
  })
  const orbScale = driftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.02, 1.12],
  })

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

  const rootBg = useAmbientCover
    ? activeColors.deep
    : theme.isDark
      ? theme['c-content-background']
      : theme['c-main-background']

  const flowColors = useMemo(
    () => [activeColors.primary, activeColors.secondary, activeColors.accent, activeColors.deep],
    [activeColors.primary, activeColors.secondary, activeColors.accent, activeColors.deep],
  )

  return (
    <CoverColorsContext.Provider value={useAmbientCover ? activeColors : null}>
      <View style={[styles.root, backdropOpacity ? null : { backgroundColor: rootBg }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: rootBg },
            backdropOpacity ? { opacity: backdropOpacity } : null,
          ]}
        >
          {useAmbientCover ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {NativeFlowBackgroundView ? (
                <>
                  {/* 1. 原生 Android 13+ AGSL 自适应明暗液态流光 Shader */}
                  <NativeFlowBackgroundView
                    colors={flowColors}
                    isLight={isLightCover}
                    paused={flowPaused}
                    style={StyleSheet.absoluteFill}
                  />
                  {/* 2. 极轻柔封面散景融合层：浅色封面柔和通透，深色封面丰富光影 */}
                  {imageSource ? (
                    <Image
                      source={imageSource}
                      blurRadius={26}
                      resizeMode="cover"
                      style={[
                        isLightCover ? styles.ambientCoverVeilLight : styles.ambientCoverVeilDark,
                        {
                          width: width * 1.4,
                          height: height * 1.15,
                          left: -width * 0.2,
                          top: -height * 0.08,
                        },
                      ]}
                    />
                  ) : null}
                  {/* 3. 仅深色封面底部轻度同色系柔和过渡，浅色封面彻底不压暗 */}
                  {!isLightCover ? (
                    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                      <Defs>
                        <LinearGradient id={svgIds.current.scrim} x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0" stopColor={activeColors.deep} stopOpacity="0.04" />
                          <Stop offset="0.58" stopColor={activeColors.deep} stopOpacity="0.12" />
                          <Stop offset="1" stopColor={activeColors.deep} stopOpacity="0.34" />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.scrim})`} />
                    </Svg>
                  ) : null}
                </>
              ) : (
                <>
                  <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                    <Defs>
                      <LinearGradient id={svgIds.current.base} x1="0" y1="0" x2="0.85" y2="1">
                        <Stop offset="0" stopColor={activeColors.primary} stopOpacity="0.96" />
                        <Stop offset="0.52" stopColor={activeColors.secondary} stopOpacity="0.90" />
                        <Stop offset="1" stopColor={activeColors.deep} stopOpacity="1" />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.base})`} />
                  </Svg>
                  <Animated.View
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        transform: [
                          { translateX: orbTranslateX },
                          { translateY: orbTranslateY },
                          { scale: orbScale },
                        ],
                      },
                    ]}
                  >
                    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                      <Defs>
                        <RadialGradient id={svgIds.current.orb1} cx="18%" cy="22%" r="68%">
                          <Stop offset="0" stopColor={activeColors.primary} stopOpacity="0.72" />
                          <Stop offset="0.55" stopColor={activeColors.primary} stopOpacity="0.26" />
                          <Stop offset="1" stopColor={activeColors.primary} stopOpacity="0" />
                        </RadialGradient>
                        <RadialGradient id={svgIds.current.orb2} cx="86%" cy="54%" r="66%">
                          <Stop offset="0" stopColor={activeColors.secondary} stopOpacity="0.68" />
                          <Stop offset="0.55" stopColor={activeColors.secondary} stopOpacity="0.24" />
                          <Stop offset="1" stopColor={activeColors.secondary} stopOpacity="0" />
                        </RadialGradient>
                        <RadialGradient id={svgIds.current.orb3} cx="32%" cy="82%" r="60%">
                          <Stop offset="0" stopColor={activeColors.accent} stopOpacity="0.46" />
                          <Stop offset="0.6" stopColor={activeColors.accent} stopOpacity="0.14" />
                          <Stop offset="1" stopColor={activeColors.accent} stopOpacity="0" />
                        </RadialGradient>
                      </Defs>
                      <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.orb1})`} />
                      <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.orb2})`} />
                      <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.orb3})`} />
                    </Svg>
                  </Animated.View>
                </>
              )}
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
          {immersive && imageSource && (
            <>
              <Image
                source={imageSource}
                resizeMode="cover"
                blurRadius={1}
                style={{ width, height: height * 0.58 }}
              />
              <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient id={svgIds.current.edges} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={rootBg} stopOpacity="0.92" />
                    <Stop offset="0.08" stopColor={rootBg} stopOpacity="0.62" />
                    <Stop offset="0.21" stopColor={rootBg} stopOpacity="0" />
                    <Stop offset="0.35" stopColor={rootBg} stopOpacity="0" />
                    <Stop offset="0.47" stopColor={rootBg} stopOpacity="0.36" />
                    <Stop offset="0.55" stopColor={rootBg} stopOpacity="0.94" />
                    <Stop offset="0.58" stopColor={rootBg} stopOpacity="1" />
                    <Stop offset="0.78" stopColor={rootBg} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect width={width} height={height} fill={`url(#${svgIds.current.edges})`} />
              </Svg>
            </>
          )}
        </Animated.View>
        {children}
      </View>
    </CoverColorsContext.Provider>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  ambientCoverVeilDark: {
    position: 'absolute',
    opacity: 0.22,
  },
  ambientCoverVeilLight: {
    position: 'absolute',
    opacity: 0.11,
  },
})
