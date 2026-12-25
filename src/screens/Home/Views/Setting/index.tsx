import { useCallback, useState } from 'react'
import { useHorizontalMode } from '@/utils/hooks'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import { getBackTargetNavId } from '@/screens/Home/tabs'
import { handleHomeOverlayBackPress } from '@/screens/Home/Vertical/homeOverlayBridge'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import { pages, type SettingScreenIds } from './Main'

export type { SettingScreenIds } from './Main'

let pendingSettingScreen: SettingScreenIds | null = null

export const setPendingSettingScreen = (id: SettingScreenIds | null) => {
  pendingSettingScreen = id
}

export default function Settings() {
  const wide = useHorizontalMode()
  const [selected, select] = useState<SettingScreenIds | null>(() => {
    const preset = pendingSettingScreen
    pendingSettingScreen = null
    return preset && pages[preset] ? preset : null
  })
  const open = (id: SettingScreenIds) => {
    global.lx.settingActiveId = id
    select(id)
  }
  const back = useCallback(() => {
    if (!wide && selected) {
      select(null)
    } else {
      const target = getBackTargetNavId('nav_setting', commonState.lastNavActiveId) ?? 'nav_mine'
      setNavActiveId(target)
    }
  }, [wide, selected])

  useBackHandler(useCallback(() => {
    if (commonState.componentIds.length !== 1 || commonState.navActiveId !== 'nav_setting') return false
    if (handleHomeOverlayBackPress()) return true
    back()
    return true
  }, [back]))

  const Layout = wide ? Horizontal : Vertical
  return <Layout selected={selected} onSelect={open} onBack={back} />
}
