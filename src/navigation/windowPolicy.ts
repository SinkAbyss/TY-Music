import { PAGE_LYRIC, type Presentation } from '../screens/PlayDetail/presentation'
import { type PlayerPhase } from '../screens/Home/Vertical/playerOverlay'

export type PlayerWindow = { mode: 'horizontal' } | (Presentation & {
  mode: 'overlay' | 'standalone'
  overlayPhase?: PlayerPhase
  standaloneDismissing: boolean
})

export function shouldKeepScreenAwake(state: PlayerWindow & {
  appActive: boolean
  screenFocused: boolean
  isCurrentOwner: boolean
}) {
  if (!state.appActive || !state.screenFocused || !state.isCurrentOwner) return false
  if (state.mode === 'horizontal') return true
  return state.pageIndex === PAGE_LYRIC && state.queuePhase === 'hidden' &&
    !state.standaloneDismissing && (state.mode === 'standalone' || state.overlayPhase === 'open')
}

export interface WindowOwner {
  componentId: string
  surface: 'home' | 'player' | 'screen' | 'overlay'
  instance: number
}

export function resolveStatusBarPolicy(isDark: boolean, hide: boolean) {
  return {
    drawBehind: true,
    visible: !hide,
    style: isDark ? 'light' : 'dark',
    backgroundColor: 'transparent',
  } as const
}

interface StatusBarState {
  owner: WindowOwner | null
  focused: boolean
  appActive: boolean
  hide: boolean
  isDark: boolean
}

export function createStatusBarScheduler(driver: {
  apply: (componentId: string, policy: ReturnType<typeof resolveStatusBarPolicy>) => void
  setImmersiveStatusBar: (hide: boolean) => void
  requestFrame: (callback: () => void) => number
  cancelFrame: (id: number) => void
}) {
  let revision = 0
  let frame: number | null = null
  let current: StatusBarState | null = null

  function invalidate() {
    revision++
    if (frame !== null) driver.cancelFrame(frame)
    frame = null
  }

  function update(next: StatusBarState) {
    const { owner, focused, appActive, hide, isDark } = next
    if (current && current.owner === owner && current.focused === focused &&
        current.appActive === appActive && current.hide === hide && current.isDark === isDark) return
    invalidate()
    current = next
    if (!owner || !focused || !appActive) {
      if (!hide) driver.setImmersiveStatusBar(false)
      return
    }

    driver.apply(owner.componentId, resolveStatusBarPolicy(isDark, hide))
    driver.setImmersiveStatusBar(hide)
    if (!hide) return
    const capturedRevision = revision
    frame = driver.requestFrame(() => {
      if (revision !== capturedRevision || current?.owner !== owner ||
          current.hide !== true || !current.focused || !current.appActive) return
      frame = null
      driver.setImmersiveStatusBar(true)
    })
  }

  return {
    update,
    dispose() {
      invalidate()
      current = null
    },
  }
}
