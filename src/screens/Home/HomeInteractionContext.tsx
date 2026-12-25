import { createContext, useContext, useLayoutEffect } from 'react'
import { type NAV_ID_Type } from '@/config/constant'
import { type createHomeBack } from './homeBack'

export const HomeInteractionContext = createContext<{
  register: ReturnType<typeof createHomeBack>['register']
  registerQueue: ReturnType<typeof createHomeBack>['registerQueue']
  back: () => boolean
} | null>(null)

export const HomeLeafContext = createContext<{ navId: NAV_ID_Type; active: boolean } | null>(null)

export function useHomeBack(enabled: boolean, handler: () => void) {
  const interaction = useContext(HomeInteractionContext)
  const leaf = useContext(HomeLeafContext)
  useLayoutEffect(() => {
    if (!leaf || !enabled) return
    return interaction?.register(leaf.navId, leaf.active, handler)
  }, [interaction, leaf, enabled, handler])
}
