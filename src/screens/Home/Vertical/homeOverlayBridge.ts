import { createContext, useContext } from 'react'
import { useSettingValue } from '@/store/setting/hook'
import { type HomeLayers } from '../homeBack'
import { type Animated } from 'react-native'
import { type MiniPlayerGeometry } from '@/screens/PlayDetail/coverGeometry'

export const HomeTopInsetContext = createContext(0)

export function useHeaderTopInset() {
  return useContext(HomeTopInsetContext)
}

export const HomeExpandProgressContext = createContext<Animated.Value | null>(null)

// 竖屏悬浮的「无效果」由外层裁剪，列表顶部留白为零，页头仍随列表滚动。
export function useFloatingHomeHeader() {
  const verticalHome = useContext(HomeExpandProgressContext) !== null
  return useSettingValue('theme.headerStyle') === 'floating' && verticalHome
}

// 只有竖屏首页叠放播放条，横屏和独立详情页由正常布局占位。
export const MiniPlayerContext = createContext<MiniPlayerGeometry | null>(null)

export function useMiniPlayerInset() {
  return useContext(MiniPlayerContext)?.listInset ?? 0
}

interface HomeOverlayHandlers extends HomeLayers {
  openPlayer: (openQueue?: boolean) => void
}

let activeHandlers: HomeOverlayHandlers | null = null

export function registerHomeOverlayHandlers(handlers: HomeOverlayHandlers | null) {
  activeHandlers = handlers
  notifyOverlayChange()
}

export function openHomePlayerOverlay(openQueue = false): boolean {
  if (!activeHandlers) return false
  activeHandlers.openPlayer(openQueue)
  return true
}

// 下载悬浮球和全局搜索建议在 PageContent 外，展开时也要让出触摸层。
const listeners = new Set<() => void>()
export function subscribeOverlay(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function notifyOverlayChange() {
  listeners.forEach(listener => listener())
}

export function getHomeLayers() {
  return activeHandlers
}
