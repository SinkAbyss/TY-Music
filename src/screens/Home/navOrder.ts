import { NAV_MENUS, type NAV_ID_Type } from '@/config/constant'

export const group = 'nav_my_netease'
export type MenuId = NAV_ID_Type | typeof group
export const neteaseIds = new Set<NAV_ID_Type>([
  'nav_daily_rec', 'nav_listening_rank', 'nav_followed_artists', 'nav_subscribed_albums', 'nav_my_playlist',
])

export const locked = (id: MenuId) => id === 'nav_search' || id === 'nav_setting'

function restore<T extends string>(defaults: T[], saved: string[]) {
  const remaining = new Set(defaults)
  const ordered = saved.filter((id): id is T => remaining.delete(id as T))
  return [...ordered, ...remaining]
}

export function readOrder(value: string) {
  const ids = NAV_MENUS.map(menu => menu.id).filter(id => id !== 'nav_play_history')
  const top = [...new Set<MenuId>(ids.map(id => neteaseIds.has(id) ? group : id))]
  const saved = typeof value === 'string' ? value.split(',') : []
  return {
    top: restore(top, saved),
    children: restore<NAV_ID_Type>(ids.filter(id => neteaseIds.has(id)), saved),
  }
}

export function move<T>(items: T[], from: number, to: number) {
  if (from === to || from < 0 || from >= items.length || to < 0 || to >= items.length) return items
  const next = items.slice()
  next.splice(to, 0, next.splice(from, 1)[0])
  return next
}

export function visibleMenus(order: string, status: LX.AppSetting['common.navStatus'], hideGroup: boolean) {
  const { top, children } = readOrder(order)
  const menus = new Map<NAV_ID_Type, (typeof NAV_MENUS)[number]>(NAV_MENUS.map(menu => [menu.id, menu] as const))
  const ids: NAV_ID_Type[] = []
  for (const id of top) {
    if (id === group) {
      if (!hideGroup) ids.push(...children)
    } else ids.push(id)
  }
  return ids.filter(id => locked(id) || status[id] !== false).map(id => menus.get(id)!)
}
