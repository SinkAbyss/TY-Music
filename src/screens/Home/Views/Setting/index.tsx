import { useI18n } from '@/lang'
import { useHomeBack, useHomeHeader } from '@/screens/Home/HomeInteractionContext'
import { useCallback, useLayoutEffect, useState } from 'react'
import { useHorizontalMode } from '@/utils/hooks'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import { getBackTargetNavId } from '@/screens/Home/tabs'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import { pages, type SettingScreenIds } from './Main'

export type { SettingScreenIds } from './Main'

let pendingSettingScreen: SettingScreenIds | null = null
let selectMountedScreen: ((id: SettingScreenIds) => void) | null = null

export const setPendingSettingScreen = (id: SettingScreenIds | null) => {
  if (id && commonState.navActiveId === 'nav_setting' && selectMountedScreen) {
    pendingSettingScreen = null
    selectMountedScreen(id)
    return
  }
  pendingSettingScreen = id
}

export default function Settings() {
  const wide = useHorizontalMode()
  const [selected, select] = useState<SettingScreenIds | null>(() => {
    const preset = pendingSettingScreen
    return commonState.navActiveId === 'nav_setting' && preset && pages[preset] ? preset : null
  })
  useLayoutEffect(() => {
    pendingSettingScreen = null
    selectMountedScreen = select
    return () => {
      selectMountedScreen = null
    }
  }, [])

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

  const t = useI18n()
  useHomeHeader({ showBack: selected !== null, title: selected ? t(`setting_${selected}`) : undefined })
  useHomeBack(true, back)

  const Layout = wide ? Horizontal : Vertical
  return <Layout selected={selected} onSelect={open} onBack={back} />
}
