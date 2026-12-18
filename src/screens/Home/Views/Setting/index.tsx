import { useCallback, useState } from 'react'
import { useHorizontalMode } from '@/utils/hooks'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import type { SettingScreenIds } from './Main'

export type { SettingScreenIds } from './Main'

export default function Settings() {
  const wide = useHorizontalMode()
  const [selected, select] = useState<SettingScreenIds | null>(null)
  const open = (id: SettingScreenIds) => {
    global.lx.settingActiveId = id
    select(id)
  }
  const back = useCallback(() => {
    if (!wide && selected) select(null)
    else setNavActiveId(commonState.lastNavActiveId)
  }, [wide, selected])

  useBackHandler(useCallback(() => {
    if (commonState.componentIds.length !== 1 || commonState.navActiveId !== 'nav_setting') return false
    back()
    return true
  }, [back]))

  const Layout = wide ? Horizontal : Vertical
  return <Layout selected={selected} onSelect={open} onBack={back} />
}
