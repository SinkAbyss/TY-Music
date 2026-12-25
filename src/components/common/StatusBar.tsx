import { StatusBar as RNStatusBar } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { type resolveStatusBarPolicy } from '@/navigation/windowPolicy'
import { setImmersiveStatusBar } from '@/utils/nativeModules/utils'

export const statusBarDriver = {
  apply(componentId: string, statusBar: ReturnType<typeof resolveStatusBarPolicy>) {
    Navigation.mergeOptions(componentId, { statusBar })
    RNStatusBar.setBarStyle(statusBar.style === 'light' ? 'light-content' : 'dark-content')
  },
  setImmersiveStatusBar,
  requestFrame: (callback: () => void) => requestAnimationFrame(callback),
  cancelFrame: (id: number) => cancelAnimationFrame(id),
}
