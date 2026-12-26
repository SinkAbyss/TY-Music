import { useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AppState, useWindowDimensions } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { statusBarDriver } from '@/components/common/StatusBar'
import settingState from '@/store/setting/state'
import themeState from '@/store/theme/state'
import { getNavigationBarInset, screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useSettingValue } from '@/store/setting/hook'
import { computeMiniPlayerGeometry } from '@/screens/PlayDetail/coverGeometry'
import { HOME_SCREEN, PACT_MODAL, SYNC_MODE_MODAL, VERSION_MODAL } from './screenNames'
import {
  createStatusBarScheduler,
  resolveStatusBarPolicy,
  shouldKeepScreenAwake,
  type PlayerWindow,
  type WindowOwner,
} from './windowPolicy'

const statusBar = createStatusBarScheduler(statusBarDriver)
const overlays = new Set([PACT_MODAL, SYNC_MODE_MODAL, VERSION_MODAL])
const stackScreens: WindowOwner[] = []
const activeOverlays: WindowOwner[] = []
const classicMiniPlayers = new Set<string>()
let homeRoot: WindowOwner | undefined
type PlayerWindowState = PlayerWindow & { overlayOwnsStatusBar?: boolean }
const players = new Map<string, { owner: WindowOwner; state: PlayerWindowState; dark?: boolean }>()
const listeners = new Set<() => void>()
let instance = 0
let appActive = AppState.currentState === 'active'
let awake = false

const hideStatusBar = () => Boolean(settingState.setting['common.hideStatusBar'])
export const initialStatusBar = (dark: boolean) => resolveStatusBarPolicy(dark, hideStatusBar())

function focusedScreen() {
  return activeOverlays.at(-1) ?? stackScreens.at(-1) ?? homeRoot
}

export function getFocusedScreenId() {
  return focusedScreen()?.componentId
}

export function registerHomeRoot(componentId: string) {
  const root: WindowOwner = { componentId, instance: ++instance, surface: 'home' }
  homeRoot = root
  focusChanged()
  return () => {
    if (homeRoot !== root) return
    homeRoot = undefined
    removeScreen(stackScreens, componentId)
    focusChanged()
  }
}

export function isScreenFocused(componentId: string) {
  return getFocusedScreenId() === componentId
}

function syncWindow() {
  const screen = focusedScreen()
  const entry = screen && players.get(screen.componentId)
  const player = entry?.state.mode === 'overlay' && !entry.state.overlayOwnsStatusBar ? undefined : entry
  const owner = player?.owner ?? screen ?? null
  const keep = Boolean(player && shouldKeepScreenAwake({
    ...player.state,
    appActive,
    screenFocused: isScreenFocused(player.owner.componentId),
    isCurrentOwner: owner === player.owner,
  }))
  if (keep !== awake) {
    awake = keep
    if (keep) screenkeepAwake()
    else screenUnkeepAwake()
  }
  statusBar.update({
    owner, focused: Boolean(screen), appActive, hide: hideStatusBar(),
    isDark: player?.dark ?? themeState.theme.isDark,
    classic: !!screen && classicMiniPlayers.has(screen.componentId),
  })
}

function focusChanged() {
  syncWindow()
  listeners.forEach(listener => listener())
}

function removeScreen(screens: WindowOwner[], id: string) {
  const index = screens.findIndex(screen => screen.componentId === id)
  if (index >= 0) screens.splice(index, 1)
}

export function initScreenRuntime() {
  const appear = Navigation.events().registerComponentDidAppearListener(event => {
    if (event.componentType !== 'Component') return
    const { componentId, componentName } = event
    const overlay = overlays.has(componentName)
    const screens = overlay ? activeOverlays : stackScreens
    removeScreen(screens, componentId)
    screens.push({
      componentId, instance: ++instance,
      surface: overlay ? 'overlay' : componentName === HOME_SCREEN ? 'home' : 'screen',
    })
    focusChanged()
  })
  const disappear = Navigation.events().registerComponentDidDisappearListener(event => {
    if (event.componentType !== 'Component') return
    removeScreen(overlays.has(event.componentName) ? activeOverlays : stackScreens, event.componentId)
    focusChanged()
  })
  const app = AppState.addEventListener('change', state => {
    appActive = state === 'active'
    focusChanged()
  })
  const onSetting = (keys: Array<keyof LX.AppSetting>) => {
    if (keys.includes('common.hideStatusBar')) syncWindow()
  }
  global.state_event.on('configUpdated', onSetting)
  global.state_event.on('themeUpdated', syncWindow)
  return () => {
    app.remove()
    appear.remove()
    disappear.remove()
    global.state_event.off('configUpdated', onSetting)
    global.state_event.off('themeUpdated', syncWindow)
    stackScreens.length = 0
    activeOverlays.length = 0
    homeRoot = undefined
    players.clear()
    syncWindow()
    statusBar.dispose()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useScreenActive(componentId: string) {
  return useSyncExternalStore(subscribe, () => appActive && isScreenFocused(componentId))
}

// 同层播放页展开时沿用所在页面的窗口，避免动画途中改变可用高度。
export function useMiniPlayerWindow(componentId: string, horizontal = false) {
  const style = useSettingValue('theme.miniPlayerStyle')
  const classic = !horizontal && style === 'classic'
  const active = useScreenActive(componentId)
  const { width, height } = useWindowDimensions()
  const [bottom, setBottom] = useState(0)
  useLayoutEffect(() => {
    if (!classic) return
    classicMiniPlayers.add(componentId)
    syncWindow()
    return () => {
      classicMiniPlayers.delete(componentId)
      syncWindow()
    }
  }, [classic, componentId])
  useLayoutEffect(() => {
    if (!classic || !active) return
    let current = true
    void getNavigationBarInset().then(inset => {
      if (current) setBottom(inset)
    })
    return () => { current = false }
  }, [classic, active, width, height])
  return useMemo(() => computeMiniPlayerGeometry(classic ? 'classic' : 'floating', bottom), [classic, bottom])
}

// 首页和同层播放页共用 RNN componentId。只有当前实例可以撤销自己的窗口归属。
export function usePlayerWindow(componentId: string, state: PlayerWindowState, dark?: boolean) {
  const owner = useMemo<WindowOwner>(() => ({
    componentId, surface: 'player', instance: ++instance,
  }), [componentId])
  useLayoutEffect(() => () => {
    if (players.get(componentId)?.owner !== owner) return
    players.delete(componentId)
    syncWindow()
  }, [componentId, owner])
  useLayoutEffect(() => {
    players.set(componentId, { owner, state, dark })
    syncWindow()
  }, [componentId, owner, state, dark])
}
