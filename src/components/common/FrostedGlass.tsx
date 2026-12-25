import { createContext, memo, useContext } from 'react'
import {
  Platform,
  processColor,
  requireNativeComponent,
  StyleSheet,
  UIManager,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { useTheme } from '@/store/theme/hook'

export const FrostedGlassPauseContext = createContext(false)

interface NativeFrostedGlassProps extends ViewProps {
  blurRadius?: number
  cornerRadius?: number
  borderWidth?: number
  downsampleFactor?: number
  tintColor?: ReturnType<typeof processColor>
  borderColor?: ReturnType<typeof processColor>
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
  paused?: boolean
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}

/**
 * 实时毛玻璃胶囊容器：
 * - Android 12+ 走原生 RenderNode + RenderEffect.createBlurEffect 实时虚化背后滚动内容；
 * - 继承 ReactViewGroup 完整保留 Yoga 布局，且支持 FrostedGlassPauseContext 在顶层遮挡时自动暂停省电；
 * - 其他环境退化为干净的半透明玻璃底色与细高光描边。
 */
export default memo(
  ({
    blurRadius = 18,
    cornerRadius = 20,
    borderWidth = 1,
    downsampleFactor = 2.5,
    tintColor,
    borderColor,
    paused,
    style,
    children,
    ...rest
  }: FrostedGlassProps) => {
    const theme = useTheme()
    const contextPaused = useContext(FrostedGlassPauseContext)
    const effectivePaused = Boolean(paused ?? contextPaused)
    const resolvedTint =
      tintColor ?? (theme.isDark ? 'rgba(26, 36, 42, 0.68)' : 'rgba(255, 255, 255, 0.72)')
    const resolvedBorder =
      borderColor ?? (theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.90)')

    if (NativeFrostedGlassView) {
      return (
        <NativeFrostedGlassView
          blurRadius={blurRadius}
          cornerRadius={cornerRadius}
          borderWidth={borderWidth}
          downsampleFactor={downsampleFactor}
          tintColor={processColor(resolvedTint)}
          borderColor={processColor(resolvedBorder)}
          paused={effectivePaused}
          style={[styles.base, style]}
          {...rest}
        >
          {children}
        </NativeFrostedGlassView>
      )
    }

    return (
      <View
        style={[
          styles.base,
          {
            borderRadius: cornerRadius,
            backgroundColor: resolvedTint,
            borderWidth,
            borderColor: resolvedBorder,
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
