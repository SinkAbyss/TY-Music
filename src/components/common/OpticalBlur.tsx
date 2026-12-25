import { memo } from 'react'
import {
  Platform,
  requireNativeComponent,
  UIManager,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native'

interface NativeOpticalBlurProps extends ViewProps {
  blurRadius?: number
}

const NativeOpticalBlurView =
  Platform.OS === 'android' && UIManager.getViewManagerConfig?.('TYOpticalBlurView')
    ? requireNativeComponent<NativeOpticalBlurProps>('TYOpticalBlurView')
    : null

export interface OpticalBlurProps extends ViewProps {
  blurRadius?: number
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}

/**
 * Android 12+ 原生逐行光学高斯模糊容器（RenderEffect.createBlurEffect）。
 * blurRadius 为 0 时原生侧零开销直接渲染。
 */
export default memo(({ blurRadius = 0, style, children, ...rest }: OpticalBlurProps) => {
  if (NativeOpticalBlurView) {
    return (
      <NativeOpticalBlurView blurRadius={blurRadius} style={style} {...rest}>
        {children}
      </NativeOpticalBlurView>
    )
  }
  return (
    <View style={style} {...rest}>
      {children}
    </View>
  )
})
