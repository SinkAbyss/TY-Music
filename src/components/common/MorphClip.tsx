import { memo } from 'react'
import {
  Animated,
  Platform,
  requireNativeComponent,
  UIManager,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native'

interface NativeMorphClipProps extends ViewProps {
  morphProgress?: number | Animated.Value | Animated.AnimatedInterpolation<number>
  collapsedMarginH?: number
  collapsedBottom?: number
  collapsedHeight?: number
  collapsedRadius?: number
}

const NativeMorphClipView =
  Platform.OS === 'android' && UIManager.getViewManagerConfig?.('TYMorphClipView')
    ? requireNativeComponent<NativeMorphClipProps>('TYMorphClipView')
    : null

const AnimatedNativeMorphClipView = NativeMorphClipView
  ? Animated.createAnimatedComponent(NativeMorphClipView)
  : null

export interface MorphClipProps extends ViewProps {
  morphProgress: Animated.Value | Animated.AnimatedInterpolation<number> | number
  collapsedMarginH?: number
  collapsedBottom?: number
  collapsedHeight?: number
  collapsedRadius?: number
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}

/**
 * 原生 120fps 形态变形裁剪容器（支持直接绑定 useNativeDriver: true 的 Animated.Value）。
 */
export default memo(
  ({
    morphProgress,
    collapsedMarginH = 14,
    collapsedBottom = 14,
    collapsedHeight = 58,
    collapsedRadius = 29,
    style,
    children,
    ...rest
  }: MorphClipProps) => {
    if (AnimatedNativeMorphClipView) {
      return (
        <AnimatedNativeMorphClipView
          morphProgress={morphProgress}
          collapsedMarginH={collapsedMarginH}
          collapsedBottom={collapsedBottom}
          collapsedHeight={collapsedHeight}
          collapsedRadius={collapsedRadius}
          style={style}
          {...rest}
        >
          {children}
        </AnimatedNativeMorphClipView>
      )
    }

    return (
      <View style={style} {...rest}>
        {children}
      </View>
    )
  },
)
