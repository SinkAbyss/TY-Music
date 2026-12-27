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
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'

export const FrostedGlassPauseContext = createContext(false)

type HeaderBackdropMode = Exclude<LX.AppSetting['theme.headerBackdrop'], 'none'>

interface NativeFrostedGlassProps extends ViewProps {
  surfaceMaterial?: LX.AppSetting['theme.surfaceMaterial']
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

export function HeaderBackdrop(props: { mode: HeaderBackdropMode; height: number } | { mode: 'toolbar' }) {
  const theme = useTheme()
  const surface = useCardSurface()
  const paused = useContext(FrostedGlassPauseContext)
  if (!NativeFrostedGlassView) return null
  const mode = 'height' in props
    ? props.mode === 'mask' ? 'mask' : 'progressive'
    : 'toolbar'
  return (
    <NativeFrostedGlassView
      pointerEvents="none"
      headerBackdrop={mode}
      cornerRadius={0}
      borderWidth={0}
      blurRadius={mode === 'mask' ? 8 : 9}
      tintColor={mode === 'toolbar' && surface !== theme['c-content-background'] ? surface : theme['c-main-background']}
      paused={paused}
      style={'height' in props
        ? { position: 'absolute', top: 0, left: 0, right: 0, height: props.height, zIndex: 17 }
        : styles.toolbarBackdrop}
    />
  )
}

export interface FrostedGlassProps extends ViewProps {
  cornerRadius?: number
  paused?: boolean
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}

// SaltUI 的底色与白点按顺序合成一次：0x4DFFFFFF + 20% 白，0x3D666666 + 5% 白。
const regularLight = '#FFFFFF71'
const regularDark = '#82828247'

export default memo(
  ({
    cornerRadius = 20,
    paused,
    style,
    children,
    ...rest
  }: FrostedGlassProps) => {
    const theme = useTheme()
    const value = useSettingValue('theme.surfaceMaterial')
    const material = value === 'solid' || value === 'blur' || value === 'regular' ? value : 'transparent'
    const contextPaused = useContext(FrostedGlassPauseContext)
    const glass = material === 'regular' || material === 'transparent'
    const tint = material === 'solid'
      ? theme['c-content-background']
      : material === 'transparent'
        ? 'transparent'
        : theme.isDark ? regularDark : regularLight
    const border = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.09)'

    if (NativeFrostedGlassView && Number(Platform.Version) >= 31) {
      return (
        <NativeFrostedGlassView
          cornerRadius={cornerRadius}
          borderWidth={1}
          tintColor={tint}
          borderColor={glass ? undefined : border}
          isDark={theme.isDark}
          paused={paused ?? contextPaused}
          style={[styles.base, style]}
          {...rest}
          surfaceMaterial={material}
          headerBackdrop={undefined}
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
            backgroundColor: material === 'transparent'
              ? theme.isDark ? 'rgba(20,26,34,0.18)' : 'rgba(255,255,255,0.08)'
              : tint,
            borderWidth: 1,
            borderColor: border,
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
