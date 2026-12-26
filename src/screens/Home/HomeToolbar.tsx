import { useState, type ReactNode } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { HeaderBackdrop } from '@/components/common/FrostedGlass'
import { useSettingValue } from '@/store/setting/hook'
import { HomeTopInsetContext, useHeaderTopInset } from './Vertical/homeOverlayBridge'

// 悬浮模式下逐层累加工具栏实高，列表始终占满舞台。经典和横屏仍按正常文档流布局。
export function useHomeToolbar() {
  const top = useHeaderTopInset()
  const backdrop = useSettingValue('theme.headerBackdrop')
  const [height, setHeight] = useState(0)
  const onLayout = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout
    if (height > 0) setHeight(height)
  }
  return {
    contentInset: top && height ? top + height : 0,
    toolbarBackdrop: top && height ? <HeaderBackdrop mode="toolbar" blur={backdrop !== 'none'} /> : null,
    toolbarProps: top ? {
      nativeID: 'ty-header-foreground',
      onLayout,
      // 初次测量时先按正常布局占位，避免首帧标签和首行叠在一起。
      style: height ? {
        position: 'absolute' as const,
        top,
        left: 0,
        right: 0,
        zIndex: 5,
      } : { marginTop: top },
    } : {},
  }
}

export function HomeToolbar({ bar, children }: { bar: ReactNode, children: ReactNode }) {
  const { toolbarProps, toolbarBackdrop, contentInset } = useHomeToolbar()
  return (
    <>
      <View {...toolbarProps}>{toolbarBackdrop}{bar}</View>
      <HomeTopInsetContext.Provider value={contentInset}>{children}</HomeTopInsetContext.Provider>
    </>
  )
}
