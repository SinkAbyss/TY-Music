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

type HeaderBackdropMode = Exclude<LX.AppSetting['theme.headerBackdrop'], 'none'>

interface NativeFrostedGlassProps extends ViewProps {
  headerBackdrop?: HeaderBackdropMode | 'toolbar'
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

export function HeaderBackdrop(props: { mode: HeaderBackdropMode; height: number } | { mode: 'toolbar'; blur: boolean }) {
  const theme = useTheme()
  const paused = useContext(FrostedGlassPauseContext)
  if (!NativeFrostedGlassView) return null
  return (
    <NativeFrostedGlassView
      pointerEvents="none"
      headerBackdrop={props.mode}
      cornerRadius={0}
      borderWidth={0}
      blurRadius={props.mode === 'toolbar' && !props.blur ? 0 : 9}
      tintColor={theme['c-main-background']}
      paused={paused}
      style={props.mode === 'toolbar'
        ? styles.toolbarBackdrop
        : { position: 'absolute', top: 0, left: 0, right: 0, height: props.height, zIndex: 17 }}
    />
  )
}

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
 * - Android 12+ 共享双缓冲快照并柔焦，Android 13+ 叠加 AGSL 边缘折射与色散；
 * - 默认采用通透玻璃底色（自定义背景启用时进一步提高通透度），让背后封面与滚动文字清晰柔化透过；
 * - 继承 ReactViewGroup 完整保留 Yoga 布局，并支持 FrostedGlassPauseContext 变形/遮挡期自动暂停省电。
 */
export default memo(
  ({
    blurRadius = 2.5,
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
        ? 'rgba(16, 22, 30, 0.14)'
        : 'rgba(255, 255, 255, 0.06)'
      : theme.isDark
        ? 'rgba(20, 26, 34, 0.18)'
        : 'rgba(255, 255, 255, 0.08)'

    const resolvedTint = tintColor ?? defaultTint
    const defaultHighlight = theme.isDark ? 0.25 : hasCustomBg ? 0.58 : 0.70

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
  // 上沿与顶栏羽化区交叠，下沿只伸入下一行的间距，不盖住嵌套工具栏的文字。
  toolbarBackdrop: { position: 'absolute', top: -14, bottom: -4, left: 0, right: 0, zIndex: -1 },
  base: {
    overflow: 'hidden',
  },
})
