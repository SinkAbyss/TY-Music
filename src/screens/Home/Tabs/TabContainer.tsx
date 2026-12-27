import { HomeToolbar } from '@/screens/Home/HomeToolbar'
import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MiniPlayerContext } from '../Vertical/homeOverlayBridge'
import { Animated, Keyboard, requireNativeComponent, StyleSheet, View, type ViewProps } from 'react-native'
import PagerView from 'react-native-pager-view'
import { DRAWER_EDGE } from '../homeGesture'
import { useBgPic, useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { type NAV_ID_Type } from '@/config/constant'
import { HomeLeafContext, useHomeDetail } from '../HomeInteractionContext'
import SubTabBar from './SubTabBar'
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
import { PRIMARY_TABS, getSearchScope, type PrimaryTabConfig } from '../tabs'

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

const HomePagerPage = requireNativeComponent<ViewProps & { drawerRegion: number }>('TYHomePagerPage')
const pagedTabs = PRIMARY_TABS.filter(tab => tab.navIds.length > 1)
const pages: Partial<Record<NAV_ID_Type, React.ComponentType>> = {
  nav_daily_rec: DailyRec,
  nav_songlist: SongList,
  nav_top: Leaderboard,
  nav_my_playlist: MyPlaylist,
  nav_liked_songs: LikedSongsView,
  nav_followed_artists: FollowedArtists,
  nav_subscribed_albums: SubscribedAlbums,
  nav_local_music: LocalMusic,
  nav_love: Mylist,
  nav_download: DownloadPanel,
}

const PagerLeaf = memo(({ navId, active }: { navId: NAV_ID_Type; active: boolean }) => {
  const Page = pages[navId]!
  const leaf = useMemo(() => ({ navId, active }), [navId, active])
  return <HomeLeafContext.Provider value={leaf}><Page /></HomeLeafContext.Provider>
})

function SiblingPager({ tab, navId }: { tab: PrimaryTabConfig; navId: NAV_ID_Type }) {
  const t = useI18n()
  const vertical = !!useContext(MiniPlayerContext)
  const { navIds } = tab
  const liked = tab.id === 'netease' && navId === 'nav_liked_songs'
  const index = liked ? 0 : navIds.indexOf(navId)
  const detail = useHomeDetail(navId)
  const pager = useRef<PagerView>(null)
  const current = useRef(Math.max(0, index))
  const dragging = useRef(false)
  const [visited, setVisited] = useState(() => [current.current])
  const [progress] = useState(() => new Animated.Value(current.current))
  const items = useMemo(() => navIds.map(id => ({ id, label: t(id as Parameters<typeof t>[0]) })), [navIds, t])

  // 点击、系统返回和定位共用导航状态。原生滑动已到达目标时无需再发 setPage。
  useLayoutEffect(() => {
    if (index < 0 || liked) {
      dragging.current = false
      return
    }
    setVisited(previous => previous.includes(index) ? previous : [...previous, index])
    if (current.current === index) return
    dragging.current = false
    current.current = index
    pager.current?.setPage(index)
  }, [index, liked])

  const scrollEnabled = index >= 0 && !liked && !detail
  return (
    <HomeToolbar visible={index >= 0} bar={
      <SubTabBar items={items} activeId={navIds[index] ?? navIds[current.current]}
        progress={progress} onChange={setNavActiveId} />
    }>
      <PagerView
        ref={pager}
        style={[styles.content, liked && styles.hidden]}
        initialPage={current.current}
        offscreenPageLimit={navIds.length - 1}
        scrollEnabled={scrollEnabled}
        onPageScroll={({ nativeEvent }) => {
          progress.setValue(nativeEvent.position + nativeEvent.offset)
          // 只在相邻页首次露出时挂载，避免启动在排行榜时提前请求日推。
          const adjacent = nativeEvent.position < current.current ? nativeEvent.position : nativeEvent.position + 1
          if (nativeEvent.offset > 0 && adjacent < navIds.length && !visited.includes(adjacent)) {
            setVisited(previous => previous.includes(adjacent) ? previous : [...previous, adjacent])
          }
        }}
        onPageScrollStateChanged={({ nativeEvent }) => {
          if (nativeEvent.pageScrollState === 'dragging') dragging.current = true
          if (nativeEvent.pageScrollState === 'idle') {
            dragging.current = false
            progress.setValue(current.current)
          }
        }}
        onPageSelected={({ nativeEvent: { position } }) => {
          if (!dragging.current || !navIds.includes(commonState.navActiveId)) return
          current.current = position
          setNavActiveId(navIds[position])
        }}
      >
        {navIds.map((id, i) => (
          <HomePagerPage key={id} collapsable={false}
            drawerRegion={vertical && scrollEnabled ? (i === 0 ? -1 : DRAWER_EDGE) : 0}>
            {(navId === id || visited.includes(i)) && <PagerLeaf navId={id} active={navId === id} />}
          </HomePagerPage>
        ))}
      </PagerView>
      {liked && <PagerLeaf navId="nav_liked_songs" active />}
    </HomeToolbar>
  )
}

export default memo(() => {
  const navActiveId = useNavActiveId()
  const mini = useContext(MiniPlayerContext)
  const theme = useTheme()
  const hasPageBg = Boolean(useBgPic() || theme['bg-image'])
  const overlayBg = hasPageBg ? 'transparent' : theme['c-content-background']
  const [reportMonth, setReportMonth] = useState('')

  useEffect(() => {
    if (navActiveId !== 'nav_search') Keyboard.dismiss()
  }, [navActiveId])

  return (
    <View style={styles.container}>
      <View style={styles.viewport}>
      {pagedTabs.map(tab => (
        <LazyPane key={tab.id} active={tab.navIds.includes(navActiveId) ||
          (tab.id === 'netease' && navActiveId === 'nav_liked_songs')}>
          <SiblingPager tab={tab} navId={navActiveId} />
        </LazyPane>
      ))}

      <LazyPane navId="nav_mine" active={navActiveId === 'nav_mine'}>
        <HomePagerPage style={styles.content} drawerRegion={mini ? -1 : 0}>
          <MineTab onReportMonth={setReportMonth} />
        </HomePagerPage>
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
