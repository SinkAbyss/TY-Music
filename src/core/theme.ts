import settingState from '@/store/setting/state'
import themeActions from '@/store/theme/action'
import { buildAccentTheme } from '@/theme/themes'
import { getSystemAccent } from '@/utils/nativeModules/utils'
import { getAppearance } from '@/utils/tools'

let revision = 0

export const refreshTheme = async () => {
  const current = ++revision
  const settings = settingState.setting
  const mode = settings['theme.mode']
  const dark = mode === 'dark' || (mode === 'system' && getAppearance() === 'dark')
  const systemColor = settings['theme.colorSource'] === 'system'
    ? await getSystemAccent(dark)
    : null
  // 原生取色返回时，用户可能已切回自选色或另一个明暗模式。
  if (current !== revision) return
  themeActions.setTheme(buildAccentTheme(systemColor ?? settings['theme.accentColor'], dark))
}
