import { createContext, useContext, useLayoutEffect, type Dispatch, type SetStateAction } from 'react'
import { type NAV_ID_Type } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { getSearchScope, isHeaderBackNavId } from './tabs'
import { type createHomeBack } from './homeBack'

export const HomeInteractionContext = createContext<{
  register: ReturnType<typeof createHomeBack>['register']
  registerQueue: ReturnType<typeof createHomeBack>['registerQueue']
  back: () => boolean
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

const openSearch = () => setNavActiveId('nav_search')

export function useHeaderState(navId: NAV_ID_Type) {
  const header = useContext(HomeHeaderContext)
  const override = header?.navId === navId ? header : null
  return {
    showBack: override?.showBack ?? isHeaderBackNavId(navId),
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
  useLayoutEffect(() => {
    if (!leaf || !enabled) return
    return interaction?.register(leaf.navId, leaf.active, handler, filter)
  }, [interaction, leaf, enabled, handler, filter])
}
