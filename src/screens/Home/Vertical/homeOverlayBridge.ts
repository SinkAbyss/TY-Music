interface HomeOverlayHandlers {
  openPlayer: (openQueue?: boolean) => void
  handleBackPress: () => boolean
}

let activeHandlers: HomeOverlayHandlers | null = null

export function registerHomeOverlayHandlers(handlers: HomeOverlayHandlers | null) {
  activeHandlers = handlers
}

export function openHomePlayerOverlay(openQueue = false): boolean {
  if (!activeHandlers) return false
  activeHandlers.openPlayer(openQueue)
  return true
}

export function handleHomeOverlayBackPress(): boolean {
  if (!activeHandlers) return false
  return activeHandlers.handleBackPress()
}
