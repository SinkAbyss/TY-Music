import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { HomeLeafContext } from './HomeInteractionContext'
import { HomeTopInsetContext, useHeaderTopInset } from './Vertical/homeOverlayBridge'

// 各层上报相对屏幕顶端的下沿，内层的 top 已包含外层高度。
export const ToolbarBottomContext = createContext<((bottom: number) => () => void) | null>(null)

// 只有内容滚入标题栏时才逐层累加工具栏实高。无效果、经典和横屏按正常布局排列。
export function useHomeToolbar(visible = true) {
  const top = useHeaderTopInset()
  const [height, setHeight] = useState(0)
  const report = useContext(ToolbarBottomContext)
  const active = useContext(HomeLeafContext)?.active ?? true
  const contentInset = top && height ? top + height : 0
  useLayoutEffect(() => {
    if (visible && active && contentInset) return report?.(contentInset)
  }, [report, visible, active, contentInset])

  const onLayout = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout
    if (height > 0) setHeight(height)
  }
  return {
    contentInset,
    toolbarProps: top ? {
      nativeID: 'ty-toolbar-foreground',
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

export function HomeToolbar({ bar, children, visible = true }: { bar: ReactNode, children: ReactNode, visible?: boolean }) {
  const { toolbarProps, contentInset } = useHomeToolbar(visible)
  return (
    <>
      <View {...toolbarProps}>{bar}</View>
      <HomeTopInsetContext.Provider value={contentInset}>{children}</HomeTopInsetContext.Provider>
    </>
  )
}
