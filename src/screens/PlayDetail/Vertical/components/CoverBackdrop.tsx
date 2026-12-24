import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, Image, Platform, requireNativeComponent, StyleSheet, UIManager, View, type ViewProps } from 'react-native'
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
}

const NativeFlowBackgroundView =
  Platform.OS === 'android' && UIManager.getViewManagerConfig?.('TYFlowBackgroundView')
    ? requireNativeComponent<FlowBackgroundNativeProps>('TYFlowBackgroundView')
    : null

let backdropSvgSeq = 0
const extractedColorCache = new Map<string, ExtractedCoverColors>()
const CoverColorsContext = createContext<ExtractedCoverColors | null>(null)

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

// 兜底高质感宝石色流光（当无封面或原生提色未完成时使用，避免发灰平淡）
const VIVID_FALLBACK_PALETTES: readonly ExtractedCoverColors[] = [
  {
    primary: '#1E6F9F',
    secondary: '#4A3F9E',
    accent: '#46C7FF',
    deep: '#0C1F33',
    highlight: '#7CD8FF',
  },
  {
    primary: '#9E3E67',
    secondary: '#4D3B96',
    accent: '#FF75A0',
    deep: '#241022',
    highlight: '#FF9EC0',
  },
  {
    primary: '#B55A2F',
    secondary: '#7C2F5A',
    accent: '#FFA25B',
    deep: '#27130D',
    highlight: '#FFC28A',
  },
  {
    primary: '#1B7B6F',
    secondary: '#265694',
    accent: '#4CE0C6',
    deep: '#0B2224',
    highlight: '#7CEEE0',
  },
  {
    primary: '#5C43A8',
    secondary: '#2B6E9B',
    accent: '#9E82FF',
    deep: '#17112B',
    highlight: '#C2B0FF',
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

const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return `rgba(14, 20, 32, ${alpha})`
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(14, 20, 32, ${alpha})`
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export const usePlayDetailPalette = (): PlayDetailPalette => {
  const theme = useTheme()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const customBgPicPath = useSettingValue('theme.customBgPicPath')
  const coverColors = useContext(CoverColorsContext)

  return useMemo<PlayDetailPalette>(() => {
    const useImmersiveDark = dynamicBg && !customBgPicPath
    if (useImmersiveDark) {
      const deep = coverColors?.deep || '#0d1b2c'
      const highlight = coverColors?.highlight || '#7cd8ff'
      return {
        immersiveDark: true,
        baseBg: deep,
        textPrimary: 'rgba(255, 255, 255, 0.97)',
        textSecondary: 'rgba(255, 255, 255, 0.76)',
        textMuted: 'rgba(255, 255, 255, 0.50)',
        accent: highlight,
        surfaceGlass: 'rgba(255, 255, 255, 0.12)',
        surfaceGlassStrong: 'rgba(255, 255, 255, 0.21)',
        borderGlass: 'rgba(255, 255, 255, 0.18)',
        trackBg: 'rgba(255, 255, 255, 0.24)',
        trackBuffered: 'rgba(255, 255, 255, 0.38)',
        trackFill: 'rgba(255, 255, 255, 0.96)',
        playBtnBg: 'rgba(255, 255, 255, 0.96)',
        playBtnIcon: deep,
        queueBg: hexToRgba(deep, 0.94),
      }
    }

    if (theme.isDark) {
      return {
        immersiveDark: true,
        baseBg: theme['c-content-background'],
        textPrimary: theme['c-font'],
        textSecondary: theme['c-font-label'],
        textMuted: 'rgba(255, 255, 255, 0.42)',
        accent: theme['c-primary'],
        surfaceGlass: 'rgba(255, 255, 255, 0.09)',
        surfaceGlassStrong: 'rgba(255, 255, 255, 0.15)',
        borderGlass: theme['c-border-background'],
        trackBg: 'rgba(255, 255, 255, 0.18)',
        trackBuffered: 'rgba(255, 255, 255, 0.30)',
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
      surfaceGlass: 'rgba(255, 255, 255, 0.74)',
      surfaceGlassStrong: 'rgba(255, 255, 255, 0.92)',
      borderGlass: theme['c-border-background'],
      trackBg: theme['c-primary-light-300-alpha-800'],
      trackBuffered: theme['c-primary-light-400-alpha-700'],
      trackFill: theme['c-primary'],
      playBtnBg: theme['c-primary'],
      playBtnIcon: '#ffffff',
      queueBg: 'rgba(249, 251, 253, 0.97)',
    }
  }, [dynamicBg, customBgPicPath, theme, coverColors])
}

export default memo(({ children, paused = false }: { children: React.ReactNode; paused?: boolean }) => {
  const theme = useTheme()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const customBgPicPath = useSettingValue('theme.customBgPicPath')
  const picOpacity = useSettingValue('theme.picOpacity')
  const blur = useSettingValue('theme.blur')
  const playMusicInfo = usePlayMusicInfo()
  const playerMusicInfo = usePlayerMusicInfo()
  const { width, height } = useWindowSize()

  const svgIds = useRef<null | {
    base: string
    orb1: string
    orb2: string
    orb3: string
    scrim: string
  }>(null)
  if (!svgIds.current) {
    const seq = ++backdropSvgSeq
    svgIds.current = {
      base: `pdBaseGrad_${seq}`,
      orb1: `pdOrb1_${seq}`,
      orb2: `pdOrb2_${seq}`,
      orb3: `pdOrb3_${seq}`,
      scrim: `pdScrim_${seq}`,
    }
  }

  const musicInfo = playMusicInfo.musicInfo
    ? ('progress' in playMusicInfo.musicInfo ? playMusicInfo.musicInfo.metadata.musicInfo : playMusicInfo.musicInfo)
    : null
  const coverUrl = playerMusicInfo.pic || musicInfo?.meta?.picUrl || ''
  const useAmbientCover = dynamicBg && !customBgPicPath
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
    void extractCoverColors(coverUrl).then((res) => {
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

  const activeColors = extractedColors ?? fallbackPalette

  // 缓慢呼吸流光动效（仅在 JS SVG 兜底分支运行；原生 AGSL Shader 由 GPU 自主驱动）
  const driftAnim = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!useAmbientCover || NativeFlowBackgroundView || paused) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(driftAnim, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(driftAnim, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [useAmbientCover, paused, driftAnim])

  const orbTranslateX = driftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 18],
  })
  const orbTranslateY = driftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 16],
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
      <View style={[styles.root, { backgroundColor: rootBg }]}>
        {useAmbientCover ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {NativeFlowBackgroundView ? (
              <>
                {/* 1. 原生 Android GPU 液态流光 Shader（AGSL 域扭曲四色融合，切歌自动平滑过渡） */}
                <NativeFlowBackgroundView colors={flowColors} paused={paused} style={StyleSheet.absoluteFill} />
                {/* 2. 轻度封面散景纹理融合层，保留专辑封面真实光影质感而不发灰 */}
                {imageSource ? (
                  <Image
                    source={imageSource}
                    blurRadius={24}
                    resizeMode="cover"
                    style={[
                      styles.ambientCoverVeil,
                      {
                        width: width * 1.4,
                        height: height * 1.15,
                        left: -width * 0.2,
                        top: -height * 0.08,
                      },
                    ]}
                  />
                ) : null}
                {/* 3. 底部轻度同色系压暗，确保歌词与底部播控清晰可读 */}
                <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <LinearGradient id={svgIds.current.scrim} x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={activeColors.deep} stopOpacity="0.06" />
                      <Stop offset="0.52" stopColor={activeColors.deep} stopOpacity="0.14" />
                      <Stop offset="0.86" stopColor={activeColors.deep} stopOpacity="0.34" />
                      <Stop offset="1" stopColor={activeColors.deep} stopOpacity="0.48" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.scrim})`} />
                </Svg>
              </>
            ) : (
              <>
                {/* JS SVG 兜底：封面主题色基底层 + 双层封面柔光 + 三层流光光斑 */}
                <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <LinearGradient id={svgIds.current.base} x1="0" y1="0" x2="0.85" y2="1">
                      <Stop offset="0" stopColor={activeColors.primary} stopOpacity="0.92" />
                      <Stop offset="0.48" stopColor={activeColors.secondary} stopOpacity="0.82" />
                      <Stop offset="1" stopColor={activeColors.deep} stopOpacity="1" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.base})`} />
                </Svg>
                {imageSource ? (
                  <>
                    <Image
                      source={imageSource}
                      blurRadius={20}
                      resizeMode="cover"
                      style={[
                        styles.ambientCoverMain,
                        {
                          width: width * 1.45,
                          height: height * 1.18,
                          left: -width * 0.22,
                          top: -height * 0.10,
                        },
                      ]}
                    />
                    <Image
                      source={imageSource}
                      blurRadius={28}
                      resizeMode="cover"
                      style={[
                        styles.ambientCoverMirror,
                        {
                          width: width * 1.5,
                          height: height * 1.1,
                          left: -width * 0.25,
                          top: height * 0.08,
                        },
                      ]}
                    />
                  </>
                ) : null}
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
                <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <LinearGradient id={svgIds.current.scrim} x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={activeColors.deep} stopOpacity="0.12" />
                      <Stop offset="0.48" stopColor={activeColors.deep} stopOpacity="0.22" />
                      <Stop offset="0.84" stopColor={activeColors.deep} stopOpacity="0.44" />
                      <Stop offset="1" stopColor={activeColors.deep} stopOpacity="0.56" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width={width} height={height} fill={`url(#${svgIds.current.scrim})`} />
                </Svg>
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
        {children}
      </View>
    </CoverColorsContext.Provider>
  )
})

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  ambientCoverVeil: {
    position: 'absolute',
    opacity: 0.24,
  },
  ambientCoverMain: {
    position: 'absolute',
    opacity: 0.72,
  },
  ambientCoverMirror: {
    position: 'absolute',
    opacity: 0.36,
    transform: [{ scaleX: -1 }, { scaleY: -1 }],
  },
})
