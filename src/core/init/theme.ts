import { AppState } from 'react-native'
import { refreshTheme } from '@/core/theme'
import settingState from '@/store/setting/state'
import { onAppearanceChange } from '@/utils/tools'

const themeKeys: Array<keyof LX.AppSetting> = ['theme.mode', 'theme.colorSource', 'theme.accentColor']

export default () => {
  global.state_event.on('configUpdated', keys => {
    if (keys.some(key => themeKeys.includes(key))) void refreshTheme()
  })
  onAppearanceChange(() => {
    if (settingState.setting['theme.mode'] === 'system') void refreshTheme()
  })
  // 壁纸或系统色盘变化不一定伴随亮暗切换。
  AppState.addEventListener('change', state => {
    if (state === 'active' && settingState.setting['theme.colorSource'] === 'system') void refreshTheme()
  })
  return refreshTheme()
}
