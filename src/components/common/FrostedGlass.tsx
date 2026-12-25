import { createContext, memo, useContext } from 'react'
import {
  Platform,
  requireNativeComponent,
  StyleSheet,
  UIManager,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useBgPic } from '@/store/common/hook'

export const FrostedGlassPauseContext = createContext(false)

interface NativeFrostedGlassProps extends ViewProps {
  blurRadius?: number
  cornerRadius?: number
  borderWidth?: number
  downsampleFactor?: number
  tintColor?: string
  borderColor?: string
  highlightIntensity?: number
  isDark?: boolean
  paused?: boolean
}

const NativeFrostedGlassView =
  Platform.OS === 'android' && UIManager.getViewManagerConfig?.('TYFrostedGlassView')
    ? requireNativeComponent<NativeFrostedGlassProps>('TYFrostedGlassView')
    : null

export interface FrostedGlassProps extends ViewProps {
  blurRadius?: number
  cornerRadius?: number
  borderWidth?: number
  downsampleFactor?: number
  tintColor?: string
  borderColor?: string
  highlightIntensity?: number
  paused?: boolean
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}

/**
 * 实时柔光玻璃胶囊容器：
 * - Android 12+ 走原生共享双缓冲快照 + Hardware Bitmap 缩略图回退 + RenderEffect.createBlurEffect；
 * - 默认采用通透玻璃底色（自定义背景启用时进一步提高通透度），让背后封面与滚动文字清晰柔化透过；
 * - 继承 ReactViewGroup 完整保留 Yoga 布局，并支持 FrostedGlassPauseContext 变形/遮挡期自动暂停省电。
 */
export default memo(
  ({
    blurRadius = 4.5,
    cornerRadius = 20,
    borderWidth = 1,
    downsampleFactor = 4,
    tintColor,
    borderColor,
    highlightIntensity,
    paused,
    style,
    children,
    ...rest
  }: FrostedGlassProps) => {
    const theme = useTheme()
    const hasCustomBg = Boolean(useBgPic() || theme['bg-image'])
    const contextPaused = useContext(FrostedGlassPauseContext)
    const effectivePaused = Boolean(paused ?? contextPaused)

    const defaultTint = hasCustomBg
      ? theme.isDark
        ? 'rgba(18, 24, 32, 0.20)'
        : 'rgba(255, 255, 255, 0.12)'
      : theme.isDark
        ? 'rgba(22, 28, 36, 0.24)'
        : 'rgba(255, 255, 255, 0.16)'

    const resolvedTint = tintColor ?? defaultTint
    const defaultHighlight = theme.isDark ? 0.26 : hasCustomBg ? 0.58 : 0.72

    if (NativeFrostedGlassView) {
      return (
        <NativeFrostedGlassView
          blurRadius={blurRadius}
          cornerRadius={cornerRadius}
          borderWidth={borderWidth}
          downsampleFactor={downsampleFactor}
          tintColor={resolvedTint}
          borderColor={borderColor}
          isDark={theme.isDark}
          highlightIntensity={highlightIntensity ?? defaultHighlight}
          paused={effectivePaused}
          style={[styles.base, style]}
          {...rest}
        >
          {children}
        </NativeFrostedGlassView>
      )
    }

    const defaultBorder = hasCustomBg
      ? theme.isDark
        ? 'rgba(255, 255, 255, 0.26)'
        : 'rgba(255, 255, 255, 0.44)'
      : theme.isDark
        ? 'rgba(255, 255, 255, 0.22)'
        : 'rgba(255, 255, 255, 0.80)'

    return (
      <View
        style={[
          styles.base,
          {
            borderRadius: cornerRadius,
            backgroundColor: resolvedTint,
            borderWidth,
            borderColor: borderColor ?? defaultBorder,
          },
          style,
        ]}
        {...rest}
      >
        {children}
      </View>
    )
  },
)

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
})
