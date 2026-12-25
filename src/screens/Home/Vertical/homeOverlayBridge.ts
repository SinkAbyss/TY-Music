import { createContext } from 'react'
import { type HomeLayers } from '../homeBack'
import { type Animated } from 'react-native'

export const HomeExpandProgressContext = createContext<Animated.Value | null>(null)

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
