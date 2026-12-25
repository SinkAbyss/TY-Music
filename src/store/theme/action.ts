import state from './state'

export default {
  setTheme(theme: LX.ActiveTheme) {
    if (state.theme.id === theme.id) return
    state.theme = theme
    global.state_event.themeUpdated(theme)
  },
}
