import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Keyboard, StyleSheet, View } from 'react-native'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useHorizontalMode } from '@/utils/hooks'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { type NAV_ID_Type } from '@/config/constant'
import SubTabBar, { type SubTabItem } from './SubTabBar'
import LikedSongsView from './LikedSongsView'
import DownloadPanel from './DownloadPanel'
import MineTab from './MineTab'
import DailyRec from '../Views/DailyRec'
import SongList from '../Views/SongList'
import Leaderboard from '../Views/Leaderboard'
import MyPlaylist from '../Views/MyPlaylist'
import FollowedArtists from '../Views/FollowedArtists'
import SubscribedAlbums from '../Views/SubscribedAlbums'
import LocalMusic from '../Views/LocalMusic'
import Mylist from '../Views/Mylist'
import Search from '../Views/Search'
import Setting from '../Views/Setting'
import ListeningRank from '../Views/ListeningRank'
import PlayHistory from '../Views/PlayHistory'
import { getPrimaryTabForNavId, isOverlayNavId, type PrimaryTabId } from '../tabs'

const LazyPane = memo(({ active, children }: { active: boolean; children: JSX.Element }) => {
  const [mounted, setMounted] = useState(active)
  useEffect(() => {
    if (active && !mounted) setMounted(true)
  }, [active, mounted])

  if (!mounted) return null
  return (
    <View style={[styles.pane, !active ? styles.hidden : null]} pointerEvents={active ? 'auto' : 'none'}>
      {children}
    </View>
  )
})

const FULL_BLEED_NAV_IDS = new Set<NAV_ID_Type>([
  'nav_local_music',
  'nav_mine',
  'nav_setting',
])
const FLOATING_MINI_PLAYER_INSET = 78

export default memo(() => {
  const navActiveId = useNavActiveId()
  const theme = useTheme()
  const isHorizontal = useHorizontalMode()
  const t = useI18n()

  const activePrimaryTab = getPrimaryTabForNavId(navActiveId)
  const lastTabRef = useRef<PrimaryTabId>('discover')
  if (activePrimaryTab) lastTabRef.current = activePrimaryTab

  const [discoverSub, setDiscoverSub] = useState<'nav_daily_rec' | 'nav_songlist' | 'nav_top'>('nav_daily_rec')
  const [neteaseSub, setNeteaseSub] = useState<'nav_my_playlist' | 'nav_liked_songs' | 'nav_followed_artists' | 'nav_subscribed_albums'>('nav_my_playlist')
  const [librarySub, setLibrarySub] = useState<'nav_local_music' | 'nav_love' | 'nav_download'>('nav_local_music')

  useEffect(() => {
    if (navActiveId === 'nav_daily_rec' || navActiveId === 'nav_songlist' || navActiveId === 'nav_top') {
      setDiscoverSub(navActiveId)
    } else if (
      navActiveId === 'nav_my_playlist'
      || navActiveId === 'nav_liked_songs'
      || navActiveId === 'nav_followed_artists'
      || navActiveId === 'nav_subscribed_albums'
    ) {
      setNeteaseSub(navActiveId)
    } else if (navActiveId === 'nav_local_music' || navActiveId === 'nav_love' || navActiveId === 'nav_download') {
      setLibrarySub(navActiveId)
    }
    if (navActiveId !== 'nav_search') {
      Keyboard.dismiss()
    }
  }, [navActiveId])

  const discoverItems = useMemo<ReadonlyArray<SubTabItem<'nav_daily_rec' | 'nav_songlist' | 'nav_top'>>>(
    () => [
      { id: 'nav_daily_rec', label: t('nav_daily_rec') },
      { id: 'nav_songlist', label: t('nav_songlist') },
      { id: 'nav_top', label: t('nav_top') },
    ],
    [t],
  )

  const neteaseItems = useMemo<
    ReadonlyArray<SubTabItem<'nav_my_playlist' | 'nav_liked_songs' | 'nav_followed_artists' | 'nav_subscribed_albums'>>
  >(
    () => [
      { id: 'nav_my_playlist', label: t('nav_my_playlist') },
      { id: 'nav_liked_songs', label: t('nav_liked_songs') },
      { id: 'nav_followed_artists', label: t('nav_followed_artists') },
      { id: 'nav_subscribed_albums', label: t('nav_subscribed_albums') },
    ],
    [t],
  )

  const libraryItems = useMemo<ReadonlyArray<SubTabItem<'nav_local_music' | 'nav_love' | 'nav_download'>>>(
    () => [
      { id: 'nav_local_music', label: t('nav_local_music') },
      { id: 'nav_love', label: t('nav_love') },
      { id: 'nav_download', label: t('nav_download') },
    ],
    [t],
  )

  const handleSelectSub = (id: NAV_ID_Type) => {
    setNavActiveId(id)
  }

  const isOverlay = isOverlayNavId(navActiveId)
  const visibleTab = activePrimaryTab ?? lastTabRef.current
  // 竖屏下为未内置透底滚动留白的页面预留底部悬浮 MiniPlayer 安全区，防止末项被遮挡；
  // 本地音乐、我的、设置已内置 96dp 底部留白，允许滚动内容从毛玻璃胶囊下方穿过。
  const bottomInset =
    !isHorizontal && !FULL_BLEED_NAV_IDS.has(navActiveId) ? FLOATING_MINI_PLAYER_INSET : 0

  return (
    <View style={styles.container}>
      <View style={[styles.viewport, bottomInset ? { marginBottom: bottomInset } : null]}>
        <LazyPane active={!isOverlay && visibleTab === 'discover'}>
        <View style={styles.tabBody}>
          <SubTabBar items={discoverItems} activeId={discoverSub} onChange={handleSelectSub} />
          <View style={styles.content}>
            <LazyPane active={!isOverlay && visibleTab === 'discover' && discoverSub === 'nav_daily_rec'}>
              <DailyRec />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'discover' && discoverSub === 'nav_songlist'}>
              <SongList />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'discover' && discoverSub === 'nav_top'}>
              <Leaderboard />
            </LazyPane>
          </View>
        </View>
      </LazyPane>

      <LazyPane active={!isOverlay && visibleTab === 'netease'}>
        <View style={styles.tabBody}>
          <SubTabBar items={neteaseItems} activeId={neteaseSub} onChange={handleSelectSub} />
          <View style={styles.content}>
            <LazyPane active={!isOverlay && visibleTab === 'netease' && neteaseSub === 'nav_my_playlist'}>
              <MyPlaylist />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'netease' && neteaseSub === 'nav_liked_songs'}>
              <LikedSongsView />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'netease' && neteaseSub === 'nav_followed_artists'}>
              <FollowedArtists />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'netease' && neteaseSub === 'nav_subscribed_albums'}>
              <SubscribedAlbums />
            </LazyPane>
          </View>
        </View>
      </LazyPane>

      <LazyPane active={!isOverlay && visibleTab === 'library'}>
        <View style={styles.tabBody}>
          <SubTabBar items={libraryItems} activeId={librarySub} onChange={handleSelectSub} />
          <View style={styles.content}>
            <LazyPane active={!isOverlay && visibleTab === 'library' && librarySub === 'nav_local_music'}>
              <LocalMusic />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'library' && librarySub === 'nav_love'}>
              <Mylist />
            </LazyPane>
            <LazyPane active={!isOverlay && visibleTab === 'library' && librarySub === 'nav_download'}>
              <DownloadPanel />
            </LazyPane>
          </View>
        </View>
      </LazyPane>

      <LazyPane active={!isOverlay && visibleTab === 'mine'}>
        <MineTab />
      </LazyPane>

      <LazyPane active={navActiveId === 'nav_search'}>
        <View style={[styles.overlay, { backgroundColor: theme['c-content-background'] }]}>
          <Search />
        </View>
      </LazyPane>

      {navActiveId === 'nav_setting' ? (
        <View style={[styles.overlay, { backgroundColor: theme['c-content-background'] }]}>
          <Setting />
        </View>
      ) : null}

      {navActiveId === 'nav_listening_rank' ? (
        <View style={[styles.overlay, { backgroundColor: theme['c-content-background'] }]}>
          <ListeningRank />
        </View>
      ) : null}

      {navActiveId === 'nav_play_history' ? (
        <View style={[styles.overlay, { backgroundColor: theme['c-content-background'] }]}>
          <PlayHistory />
        </View>
      ) : null}
      </View>
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  viewport: {
    flex: 1,
    position: 'relative',
  },
  tabBody: {
    flex: 1,
  },
  content: {
    flex: 1,
    position: 'relative',
  },
  pane: {
    ...StyleSheet.absoluteFillObject,
  },
  hidden: {
    display: 'none',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
  },
})
