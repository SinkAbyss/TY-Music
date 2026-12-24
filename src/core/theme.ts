import themeActions from '@/store/theme/action'
import { getAllThemes, getTheme } from '@/theme/themes'
import { updateSetting } from './common'
import themeState from '@/store/theme/state'
import settingState from '@/store/setting/state'

export const setShouldUseDarkColors = (shouldUseDarkColors: boolean) => {
  themeActions.setShouldUseDarkColors(shouldUseDarkColors)
}

export const applyTheme = (theme: LX.Theme) => {
  themeActions.setTheme(theme)
}

export const setTheme = (id: string) => {
  void getAllThemes().then(async ({ themes, userThemes }) => {
    const picked = themes.find((t) => t.id == id) ?? userThemes.find((t) => t.id == id)
    if (settingState.setting['common.isAutoTheme'] && themeState.shouldUseDarkColors) {
      if (picked?.isDark) {
        updateSetting({ 'theme.darkId': id })
      } else {
        // 系统处于深色模式但用户主动选择了浅色主题：关闭自动切换让用户选择立即生效。
        updateSetting({ 'common.isAutoTheme': false, 'theme.id': id })
      }
    } else {
      updateSetting({ 'theme.id': id })
    }
    const theme = await getTheme()
    if (theme.id == themeState.theme.id) return
    applyTheme(theme)
  })
}
