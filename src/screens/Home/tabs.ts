import { type NAV_ID_Type } from '@/config/constant'

export type PrimaryTabId = 'discover' | 'netease' | 'library' | 'mine'
export type DrawerCategoryId = PrimaryTabId | 'setting'
export type StartupTabSetting = 'last' | PrimaryTabId

export interface PrimaryTabConfig {
  id: PrimaryTabId
  labelKey: 'tab_discover' | 'tab_netease' | 'tab_library' | 'tab_mine'
  icon: 'svg:tab-discover' | 'svg:tab-netease' | 'svg:tab-library' | 'svg:tab-mine'
  defaultNavId: NAV_ID_Type
  navIds: readonly NAV_ID_Type[]
}

export interface DrawerCategoryConfig {
  id: DrawerCategoryId
  group: 'main' | 'secondary'
  labelKey: 'tab_discover' | 'tab_netease' | 'tab_library' | 'tab_mine' | 'tab_setting'
  icon: 'tab-discover' | 'tab-netease' | 'tab-library' | 'tab-mine' | 'settings-gear'
  accentColor: string
  defaultNavId: NAV_ID_Type
  navIds: readonly NAV_ID_Type[]
}

export const PRIMARY_TABS: readonly PrimaryTabConfig[] = [
  {
    id: 'discover',
    labelKey: 'tab_discover',
    icon: 'svg:tab-discover',
    defaultNavId: 'nav_daily_rec',
    navIds: ['nav_daily_rec', 'nav_songlist', 'nav_top'],
  },
  {
    id: 'netease',
    labelKey: 'tab_netease',
    icon: 'svg:tab-netease',
    defaultNavId: 'nav_my_playlist',
    navIds: ['nav_my_playlist', 'nav_followed_artists', 'nav_subscribed_albums'],
  },
  {
    id: 'library',
    labelKey: 'tab_library',
    icon: 'svg:tab-library',
    defaultNavId: 'nav_local_music',
    navIds: ['nav_local_music', 'nav_love', 'nav_download'],
  },
  {
    id: 'mine',
    labelKey: 'tab_mine',
    icon: 'svg:tab-mine',
    defaultNavId: 'nav_mine',
    navIds: ['nav_mine'],
  },
] as const

export const DRAWER_CATEGORIES: readonly DrawerCategoryConfig[] = [
  {
    id: 'discover',
    group: 'main',
    labelKey: 'tab_discover',
    icon: 'tab-discover',
    accentColor: '#2EB872',
    defaultNavId: 'nav_daily_rec',
    navIds: ['nav_daily_rec', 'nav_songlist', 'nav_top'],
  },
  {
    id: 'netease',
    group: 'main',
    labelKey: 'tab_netease',
    icon: 'tab-netease',
    accentColor: '#E54D42',
    defaultNavId: 'nav_my_playlist',
    navIds: ['nav_my_playlist', 'nav_followed_artists', 'nav_subscribed_albums'],
  },
  {
    id: 'library',
    group: 'main',
    labelKey: 'tab_library',
    icon: 'tab-library',
    accentColor: '#3B82F6',
    defaultNavId: 'nav_local_music',
    navIds: ['nav_local_music', 'nav_love', 'nav_download'],
  },
  {
    id: 'mine',
    group: 'secondary',
    labelKey: 'tab_mine',
    icon: 'tab-mine',
    accentColor: '#F59E0B',
    defaultNavId: 'nav_mine',
    navIds: ['nav_mine'],
  },
  {
    id: 'setting',
    group: 'secondary',
    labelKey: 'tab_setting',
    icon: 'settings-gear',
    accentColor: '#10B981',
    defaultNavId: 'nav_setting',
    navIds: ['nav_setting'],
  },
] as const

const MINE_OVERLAY_IDS = new Set<NAV_ID_Type>([
  'nav_listening_rank',
  'nav_play_history',
  'nav_month',
  'nav_year',
  'nav_today',
])

export const OVERLAY_NAV_IDS = new Set<NAV_ID_Type>([
  'nav_search',
  'nav_setting',
  ...MINE_OVERLAY_IDS,
])

export const HEADER_BACK_NAV_IDS = new Set<NAV_ID_Type>([
  'nav_songlist',
  'nav_top',
  'nav_liked_songs',
  'nav_followed_artists',
  'nav_subscribed_albums',
  'nav_love',
  'nav_download',
  'nav_search',
  ...MINE_OVERLAY_IDS,
])

const NAV_TO_TAB = new Map<NAV_ID_Type, PrimaryTabId>()
const TAB_MAP = new Map<PrimaryTabId, PrimaryTabConfig>()
const NAV_TO_DRAWER = new Map<NAV_ID_Type, DrawerCategoryId>()
const DRAWER_MAP = new Map<DrawerCategoryId, DrawerCategoryConfig>()

for (const tab of PRIMARY_TABS) {
  TAB_MAP.set(tab.id, tab)
  for (const navId of tab.navIds) {
    NAV_TO_TAB.set(navId, tab.id)
  }
}

for (const cat of DRAWER_CATEGORIES) {
  DRAWER_MAP.set(cat.id, cat)
  for (const navId of cat.navIds) {
    NAV_TO_DRAWER.set(navId, cat.id)
  }
}

// 红心歌单是「我的歌单」的详情页，保留旧路由和上次启动位置。
NAV_TO_TAB.set('nav_liked_songs', 'netease')
NAV_TO_DRAWER.set('nav_liked_songs', 'netease')

export function isOverlayNavId(id: NAV_ID_Type): boolean {
  return OVERLAY_NAV_IDS.has(id)
}

export function isHeaderBackNavId(id: NAV_ID_Type): boolean {
  return HEADER_BACK_NAV_IDS.has(id)
}

export function getPrimaryTabForNavId(id: NAV_ID_Type): PrimaryTabId | null {
  return NAV_TO_TAB.get(id) ?? null
}

export function getDrawerCategoryForNavId(id: NAV_ID_Type): DrawerCategoryId | null {
  return NAV_TO_DRAWER.get(id) ?? null
}

export function getDefaultNavIdForTab(tab: PrimaryTabId): NAV_ID_Type {
  return (TAB_MAP.get(tab) ?? PRIMARY_TABS[0]).defaultNavId
}

export function getDefaultNavIdForCategory(category: DrawerCategoryId): NAV_ID_Type {
  return (DRAWER_MAP.get(category) ?? DRAWER_CATEGORIES[0]).defaultNavId
}

export function normalizePrimaryNavId(id: string | null | undefined): NAV_ID_Type {
  if (!id) return PRIMARY_TABS[0].defaultNavId
  if (NAV_TO_TAB.has(id as NAV_ID_Type)) return id as NAV_ID_Type
  if (MINE_OVERLAY_IDS.has(id as NAV_ID_Type)) return 'nav_mine'
  return PRIMARY_TABS[0].defaultNavId
}

export function resolveStartupNavId(
  startupTab: StartupTabSetting | undefined,
  prevNavId?: string | null,
): NAV_ID_Type {
  if (startupTab && startupTab !== 'last' && TAB_MAP.has(startupTab)) {
    return getDefaultNavIdForTab(startupTab)
  }
  return normalizePrimaryNavId(prevNavId)
}

export function getSearchScope(id: NAV_ID_Type) {
  const tab = getPrimaryTabForNavId(id)
  if (tab === 'discover') return 'discover'
  if (tab === 'netease' && id !== 'nav_liked_songs') return 'netease'
  return null
}

export function getBackTargetNavId(
  activeId: NAV_ID_Type,
  lastTabNavId: NAV_ID_Type,
): NAV_ID_Type | null {
  if (!isOverlayNavId(activeId)) {
    const tab = getPrimaryTabForNavId(activeId)
    return tab && isHeaderBackNavId(activeId) ? getDefaultNavIdForTab(tab) : null
  }
  if (MINE_OVERLAY_IDS.has(activeId)) return 'nav_mine'
  return normalizePrimaryNavId(lastTabNavId)
}
