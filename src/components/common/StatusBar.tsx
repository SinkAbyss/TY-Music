import { StatusBar as RNStatusBar } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { type resolveStatusBarPolicy } from '@/navigation/windowPolicy'
import themeState from '@/store/theme/state'
import { setImmersiveStatusBar } from '@/utils/nativeModules/utils'

export const statusBarDriver = {
  apply(
    componentId: string,
    statusBar: ReturnType<typeof resolveStatusBarPolicy>,
    miniStyle?: LX.AppSetting['theme.miniPlayerStyle']
  ) {
    // RNN 在配置变化时会重新应用页面保存的导航栏底色。
    const navigationBar = miniStyle && {
      backgroundColor: miniStyle === 'classic' ? 'transparent' : themeState.theme['c-content-background'],
    }
    Navigation.mergeOptions(componentId, { statusBar, navigationBar })
    RNStatusBar.setBarStyle(statusBar.style === 'light' ? 'light-content' : 'dark-content')
  },
  setImmersiveStatusBar,
  requestFrame: (callback: () => void) => requestAnimationFrame(callback),
  cancelFrame: (id: number) => cancelAnimationFrame(id),
}
