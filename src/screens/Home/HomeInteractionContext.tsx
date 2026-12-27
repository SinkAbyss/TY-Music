import { createContext, useContext, useLayoutEffect, type Dispatch, type SetStateAction } from 'react'
import { type NAV_ID_Type } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { getSearchScope, isHeaderBackNavId } from './tabs'
import { type createHomeBack } from './homeBack'

export const HomeInteractionContext = createContext<{
  register: ReturnType<typeof createHomeBack>['register']
  registerQueue: ReturnType<typeof createHomeBack>['registerQueue']
  back: () => boolean
  setDetail: Dispatch<SetStateAction<NAV_ID_Type | null>>
  setHeader: Dispatch<SetStateAction<HomeHeader | null>>
} | null>(null)

export const HomeLeafContext = createContext<{ navId: NAV_ID_Type; active: boolean } | null>(null)

export interface HomeHeader {
  navId: NAV_ID_Type
  showBack: boolean
  title?: string
  onSearch?: () => void
}

export const HomeHeaderContext = createContext<HomeHeader | null>(null)

export const HomeDetailContext = createContext<NAV_ID_Type | null>(null)
export const HomeControlContext = createContext<{ current: boolean } | null>(null)

export function useHomeDetail(navId: NAV_ID_Type) {
  const detail = useContext(HomeDetailContext)
  const header = useContext(HomeHeaderContext)
  return isHeaderBackNavId(navId) || detail === navId || (header?.navId === navId && header.showBack)
}

const openSearch = () => setNavActiveId('nav_search')

export function useHeaderState(navId: NAV_ID_Type) {
  const header = useContext(HomeHeaderContext)
  const override = header?.navId === navId ? header : null
  return {
    showBack: useHomeDetail(navId),
    title: override?.title,
    showSearchTypes: navId === 'nav_search' && !override,
    onSearch: override ? override.onSearch : getSearchScope(navId) ? openSearch : undefined,
    back: useContext(HomeInteractionContext)?.back,
  }
}

export function useHomeHeader({ showBack, title, onSearch }: Omit<HomeHeader, 'navId'>) {
  const leaf = useContext(HomeLeafContext)
  const setHeader = useContext(HomeInteractionContext)?.setHeader
  useLayoutEffect(() => {
    if (!leaf?.active || !setHeader) return
    const header = { navId: leaf.navId, showBack, title, onSearch }
    setHeader(header)
    return () => setHeader(current => current === header ? null : current)
  }, [leaf, setHeader, showBack, title, onSearch])
}

export function useHomeBack(enabled: boolean, handler: () => void, filter = false) {
  const interaction = useContext(HomeInteractionContext)
  const leaf = useContext(HomeLeafContext)
  // 内联搜索和设置子页由自身的标题栏状态标记。其余详情与活动页的返回处理同步。
  const detail = enabled && !filter && leaf?.active && leaf.navId !== 'nav_setting' ? leaf.navId : null
  useLayoutEffect(() => {
    if (!detail || !interaction) return
    interaction.setDetail(detail)
    return () => interaction.setDetail(current => current === detail ? null : current)
  }, [detail, interaction])
  useLayoutEffect(() => {
    if (!leaf || !enabled) return
    return interaction?.register(leaf.navId, leaf.active, handler, filter)
  }, [interaction, leaf, enabled, handler, filter])
}
