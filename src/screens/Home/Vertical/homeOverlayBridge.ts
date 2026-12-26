import { createContext, useContext } from 'react'
import { type HomeLayers } from '../homeBack'
import { type Animated } from 'react-native'

export const HomeTopInsetContext = createContext(0)

export function useHeaderTopInset() {
  return useContext(HomeTopInsetContext)
}

export const HomeExpandProgressContext = createContext<Animated.Value | null>(null)

// 只有竖屏首页提供展开进度，横屏和独立详情页不需要为胶囊留白。
export function useMiniPlayerInset() {
  return useContext(HomeExpandProgressContext) ? 96 : 0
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
