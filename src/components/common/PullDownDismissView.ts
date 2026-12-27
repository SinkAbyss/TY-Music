import { View, Platform, requireNativeComponent, UIManager, type NativeSyntheticEvent, type ViewProps } from 'react-native'

export interface PullDownProps extends ViewProps {
  enabled?: boolean
  onPullStart?: () => void
  onPullMove?: (event: NativeSyntheticEvent<{ dy: number }>) => void
  onPullEnd?: (event: NativeSyntheticEvent<{ dy: number, vy: number }>) => void
  onPullCancel?: () => void
}

export const NativePullDown = Platform.OS === 'android' && UIManager.getViewManagerConfig('TYPullDownDismissView')
  ? requireNativeComponent<PullDownProps>('TYPullDownDismissView')
  : null

export const PullDownDismissView = NativePullDown ?? View
