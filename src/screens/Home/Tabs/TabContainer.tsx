import { HomeToolbar } from '@/screens/Home/HomeToolbar'
import { memo, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { MiniPlayerContext } from '../Vertical/homeOverlayBridge'
import { Keyboard, StyleSheet, View } from 'react-native'
import { useBgPic, useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { type NAV_ID_Type } from '@/config/constant'
import { HomeLeafContext } from '../HomeInteractionContext'
import SubTabBar, { type SubTabItem } from './SubTabBar'
import LikedSongsView from './LikedSongsView'
import DownloadPanel from './DownloadPanel'
import ListeningMemories from './ListeningMemories'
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
import commonState from '@/store/common/state'
import { getPrimaryTabForNavId, getSearchScope, isOverlayNavId, type PrimaryTabId } from '../tabs'

const LazyPane = memo(({ active, navId, children }: {
  active: boolean
  navId?: NAV_ID_Type
  children: JSX.Element
}) => {
  const leaf = useMemo(() => navId ? { navId, active } : null, [navId, active])
  const [mounted, setMounted] = useState(active)
  useEffect(() => {
    if (active && !mounted) setMounted(true)
  }, [active, mounted])

  if (!mounted) return null
  return (
    <View style={[styles.pane, !active ? styles.hidden : null]} pointerEvents={active ? 'auto' : 'none'}>
      <HomeLeafContext.Provider value={leaf}>{children}</HomeLeafContext.Provider>
    </View>
  )
})

export default memo(() => {
  const navActiveId = useNavActiveId()
  const mini = useContext(MiniPlayerContext)
  const theme = useTheme()
  const hasPageBg = Boolean(useBgPic() || theme['bg-image'])
  const overlayBg = hasPageBg ? 'transparent' : theme['c-content-background']
  const t = useI18n()

  const activePrimaryTab = getPrimaryTabForNavId(navActiveId)
  const lastTabRef = useRef<PrimaryTabId>('discover')
  if (activePrimaryTab) lastTabRef.current = activePrimaryTab

  const [reportMonth, setReportMonth] = useState('')
  const [discoverSub, setDiscoverSub] = useState<'nav_daily_rec' | 'nav_songlist' | 'nav_top'>('nav_daily_rec')
  const [neteaseSub, setNeteaseSub] = useState<'nav_my_playlist' | 'nav_followed_artists' | 'nav_subscribed_albums'>('nav_my_playlist')
  const [librarySub, setLibrarySub] = useState<'nav_local_music' | 'nav_love' | 'nav_download'>('nav_local_music')

  useEffect(() => {
    if (navActiveId === 'nav_daily_rec' || navActiveId === 'nav_songlist' || navActiveId === 'nav_top') {
      setDiscoverSub(navActiveId)
    } else if (
      navActiveId === 'nav_my_playlist'
      || navActiveId === 'nav_followed_artists'
      || navActiveId === 'nav_subscribed_albums'
    ) {
      setNeteaseSub(navActiveId)
    } else if (navActiveId === 'nav_liked_songs') {
      setNeteaseSub('nav_my_playlist')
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
    ReadonlyArray<SubTabItem<'nav_my_playlist' | 'nav_followed_artists' | 'nav_subscribed_albums'>>
  >(
    () => [
      { id: 'nav_my_playlist', label: t('nav_my_playlist') },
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

  return (
    <View style={styles.container}>
      <View style={styles.viewport}>
      <LazyPane active={!isOverlay && visibleTab === 'discover'}>
        <HomeToolbar bar={<SubTabBar items={discoverItems} activeId={discoverSub} onChange={handleSelectSub} />}>
          <View style={styles.content}>
            <LazyPane navId="nav_daily_rec" active={navActiveId === 'nav_daily_rec'}>
              <DailyRec />
            </LazyPane>
            <LazyPane navId="nav_songlist" active={navActiveId === 'nav_songlist'}>
              <SongList />
            </LazyPane>
            <LazyPane navId="nav_top" active={navActiveId === 'nav_top'}>
              <Leaderboard />
            </LazyPane>
          </View>
        </HomeToolbar>
      </LazyPane>

      <LazyPane active={!isOverlay && visibleTab === 'netease'}>
        <HomeToolbar bar={<SubTabBar items={neteaseItems} activeId={neteaseSub} onChange={handleSelectSub} />}>
          <View style={styles.content}>
            <LazyPane navId="nav_my_playlist" active={navActiveId === 'nav_my_playlist'}>
              <MyPlaylist />
            </LazyPane>
            {navActiveId === 'nav_liked_songs' && (
              <HomeLeafContext.Provider value={{ navId: navActiveId, active: true }}>
                <LikedSongsView />
              </HomeLeafContext.Provider>
            )}
            <LazyPane navId="nav_followed_artists" active={navActiveId === 'nav_followed_artists'}>
              <FollowedArtists />
            </LazyPane>
            <LazyPane navId="nav_subscribed_albums" active={navActiveId === 'nav_subscribed_albums'}>
              <SubscribedAlbums />
            </LazyPane>
          </View>
        </HomeToolbar>
      </LazyPane>

      <LazyPane active={!isOverlay && visibleTab === 'library'}>
        <HomeToolbar bar={<SubTabBar items={libraryItems} activeId={librarySub} onChange={handleSelectSub} />}>
          <View style={styles.content}>
            <LazyPane navId="nav_local_music" active={navActiveId === 'nav_local_music'}>
              <LocalMusic />
            </LazyPane>
            <LazyPane navId="nav_love" active={navActiveId === 'nav_love'}>
              <Mylist />
            </LazyPane>
            <LazyPane navId="nav_download" active={navActiveId === 'nav_download'}>
              <DownloadPanel />
            </LazyPane>
          </View>
        </HomeToolbar>
      </LazyPane>

      <LazyPane navId="nav_mine" active={navActiveId === 'nav_mine'}>
        <MineTab onReportMonth={setReportMonth} />
      </LazyPane>

      {navActiveId === 'nav_search' ? (
        <View style={[styles.overlay, { backgroundColor: overlayBg }]}>
          <HomeLeafContext.Provider value={{ navId: navActiveId, active: true }}>
            <Search neteaseOnly={getSearchScope(commonState.lastNavActiveId) === 'netease'} />
          </HomeLeafContext.Provider>
        </View>
      ) : null}

      {navActiveId === 'nav_setting' ? (
        <View style={[styles.overlay, { backgroundColor: overlayBg, paddingBottom: mini?.safeBottom }]}>
          <HomeLeafContext.Provider value={{ navId: navActiveId, active: true }}>
            <Setting />
          </HomeLeafContext.Provider>
        </View>
      ) : null}

      {navActiveId === 'nav_month' || navActiveId === 'nav_year' || navActiveId === 'nav_today' ? (
        <View style={[styles.overlay, { backgroundColor: overlayBg }]}>
          <HomeLeafContext.Provider value={{ navId: navActiveId, active: true }}>
            <ListeningMemories page={navActiveId} month={reportMonth} />
          </HomeLeafContext.Provider>
        </View>
      ) : null}

      {navActiveId === 'nav_listening_rank' ? (
        <View style={[styles.overlay, { backgroundColor: overlayBg }]}>
          <HomeLeafContext.Provider value={{ navId: navActiveId, active: true }}>
            <ListeningRank />
          </HomeLeafContext.Provider>
        </View>
      ) : null}

      {navActiveId === 'nav_play_history' ? (
        <View style={[styles.overlay, { backgroundColor: overlayBg }]}>
          <HomeLeafContext.Provider value={{ navId: navActiveId, active: true }}>
            <PlayHistory />
          </HomeLeafContext.Provider>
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
