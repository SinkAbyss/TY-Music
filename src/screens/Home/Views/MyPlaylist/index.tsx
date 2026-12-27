import { useHeaderTopInset, useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import commonState from '@/store/common/state'
import liveSetting from '@/store/setting/state'
import { memo, useMemo, useEffect, useState, useCallback, useRef } from 'react'
import {View, FlatList, RefreshControl, StyleSheet, TouchableOpacity, Keyboard} from 'react-native'
import ListItem from './ListItem'
import { findLikedPlaylist } from '../../Tabs/LikedSongsView'
import wyApi from '@/utils/musicSdk/wy/user'
import wyDailyRecApi from '@/utils/musicSdk/wy/dailyRec'
import wyMusicDetailApi from '@/utils/musicSdk/wy/musicDetail'
import { playOnlineList } from '@/core/list'
import { MUSIC_TOGGLE_MODE } from '@/config/constant'
import { SvgIcon } from '@/components/common/SvgIcon'
import { setNavActiveId, updateSetting } from '@/core/common'
import { useWySubscribedPlaylists, useWyUid } from '@/store/user/hook.ts'
import userState from '@/store/user/state'
import { useSettingValue } from '@/store/setting/hook'
import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import SonglistDetail from '../../../SonglistDetail'
import { type ListInfoItem } from '@/store/songlist/state'
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'
import listState from '@/store/list/state'
import { refreshWyPlaylists, reloadWyAccount } from '@/core/wyAccount'
import MusicInfoOnline = LX.Music.MusicInfoOnline;

export default memo(() => {
  const paddingTop = useHeaderTopInset()
  const paddingBottom = useMiniPlayerInset()
  const playlists = useWySubscribedPlaylists()
  const uid = useWyUid()
  const [loading, setLoading] = useState(true)
  const cookie = useSettingValue('common.wy_cookie')
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  const liked = findLikedPlaylist(playlists, uid)
  const [group, setGroup] = useState<'created' | 'saved'>('created')
  const groups = useMemo(() => {
    const created: typeof playlists = []
    const saved: typeof playlists = []
    for (const item of playlists) {
      if (item === liked) continue
      if (String(item.userId) === String(uid)) created.push(item)
      else saved.push(item)
    }
    return { created, saved }
  }, [playlists, liked, uid])
  const [selectedPlaylist, setSelectedPlaylist] = useState<ListInfoItem | null>(null)
  const [scrollToMusicInfo, setScrollToMusicInfo] = useState<MusicInfoOnline | null>(null)

  useEffect(() => {
    const handleJumpPosition = async () => {
      if (commonState.navActiveId !== 'nav_my_playlist') return
      let listId = playerState.playMusicInfo.listId
      if (listId === LIST_IDS.TEMP) listId = listState.tempListMeta.id
      if (!listId?.startsWith('wy__')) return

      const playlistId = listId.replace('wy__', '')
      const targetPlaylist: (typeof playlists)[number] & {
        creator?: { nickname?: string }
        playCount?: string
      } | undefined = playlists.find(p => String(p.id) === playlistId)

      if (targetPlaylist) {
        if (targetPlaylist !== liked) setGroup(String(targetPlaylist.userId) === String(uid) ? 'created' : 'saved')
        const playlistInfo: ListInfoItem = {
          id: String(targetPlaylist.id),
          name: targetPlaylist.name,
          author: targetPlaylist.creator?.nickname ?? '',
          img: targetPlaylist.coverImgUrl,
          play_count: targetPlaylist.playCount,
          desc: targetPlaylist.description,
          source: 'wy',
          userId: targetPlaylist.userId,
          total: targetPlaylist.trackCount,
        }
        const raw = playerState.playMusicInfo.musicInfo
        const musicInfo = raw && 'progress' in raw ? raw.metadata.musicInfo : raw
        if (musicInfo) setScrollToMusicInfo(musicInfo as MusicInfoOnline)
        setSelectedPlaylist(playlistInfo)
      }
    }

    global.app_event.on('jumpListPosition', handleJumpPosition)
    return () => {
      global.app_event.off('jumpListPosition', handleJumpPosition)
    }
  }, [playlists, liked, uid])

  const refreshRevision = useRef(0)
  const onRefresh = useCallback(() => {
    if (!cookie) return
    const revision = ++refreshRevision.current
    const valid = () => revision === refreshRevision.current && liveSetting.setting['common.wy_cookie'] === cookie
    setLoading(true)
    const task = uid && userState.wy_uid === uid ? refreshWyPlaylists(uid, cookie) : reloadWyAccount(cookie)
    void task.catch(() => {
      if (valid()) toast('获取歌单失败，请检查网络和网易云登录状态')
    }).finally(() => {
      if (valid()) setLoading(false)
    })
  }, [cookie, uid])

  useEffect(() => {
    setGroup('created')
    setSelectedPlaylist(null)
    setScrollToMusicInfo(null)
    if (cookie && uid && !userState.wy_subscribed_playlists.length) onRefresh()
    else setLoading(false)
    return () => { refreshRevision.current++ }
  }, [cookie, uid, onRefresh])

  // 定义点击列表项的事件
  const handleItemPress = useCallback((playlistInfo: ListInfoItem) => {
    setSelectedPlaylist(playlistInfo)
  }, [])

  const handleHeartbeatPress = useCallback(async () => {
    if (!cookie || !uid || !liked) return
    try {
      toast('正在开启心动模式...')
      let ids = Array.from(userState.wy_liked_song_ids)
      if (!ids || !ids.length) {
        ids = (await wyApi.getLikedSongList(uid, cookie)).map(String)
      }

      if (!ids || !ids.length) {
        toast('没有喜欢的歌曲')
        return
      }

      const randomSongId = ids[Math.floor(Math.random() * ids.length)]
      const musicInfoRes = await wyMusicDetailApi.getList([randomSongId])
      const mInfo = musicInfoRes.list[0]

      if (!mInfo) {
        toast('获取歌曲详情失败')
        return
      }

      const res = await wyDailyRecApi.getHeartbeatModeList(cookie, String(liked.id), randomSongId)
      const heartbeatList = [mInfo, ...res.list].filter(Boolean) as any[]

      updateSetting({ 'player.togglePlayMethod': MUSIC_TOGGLE_MODE.heartbeat })
      playOnlineList('heartbeat', heartbeatList, 0, false)
      toast('心动模式已开启')
    } catch (err: any) {
      toast(`开启心动模式失败: ${err.message}`)
    }
  }, [cookie, uid, liked])

  const handleBack = useCallback(() => {
    setSelectedPlaylist(null)
    setScrollToMusicInfo(null)
  }, [])
  useHomeBack(Boolean(cookie && selectedPlaylist), handleBack)

  if (!cookie) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>{t('wy_sign_in_first')}</Text>
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={[{ flex: 1 }, selectedPlaylist ? { opacity: 0 } : null]} pointerEvents={selectedPlaylist ? 'none' : 'auto'}>
        <FlatList
          contentContainerStyle={{ paddingTop, paddingBottom }}
          onScrollBeginDrag={Keyboard.dismiss}
          data={groups[group]}
          ListHeaderComponent={
            <View style={[styles.card, { backgroundColor: surface }]}>
              <TouchableOpacity
                style={[styles.rose, { backgroundColor: theme.isMonochrome ? theme['c-primary-background'] : theme.isDark ? '#FF668521' : '#FF668516' }]}
                onPress={() => setNavActiveId('nav_liked_songs')}
                accessibilityRole="button"
              >
                <View style={styles.open}>
                  <View style={[styles.heart, theme.isMonochrome && { backgroundColor: theme['c-primary'] }]}>
                    <SvgIcon name="heart-filled" size={28} color={theme.isMonochrome ? theme['c-on-primary'] : '#fff'} />
                  </View>
                  <View style={styles.title}>
                    <Text size={17} style={styles.bold} numberOfLines={1} adjustsFontSizeToFit>
                      {t('nav_liked_songs')}
                    </Text>
                    <Text size={12} color={theme['c-font-label']}>
                      {liked ? t('track_total', { count: liked.trackCount }) : t('mine_likes')}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={!liked}
                  onPress={handleHeartbeatPress}
                  style={[styles.heartbeat, { backgroundColor: surface, opacity: liked ? 1 : 0.5 }]}
                >
                  <SvgIcon name="heartbeat" size={18} color={theme['c-liked']} />
                  <Text size={12} numberOfLines={1} adjustsFontSizeToFit style={styles.mode}>{t('play_heartbeat')}</Text>
                </TouchableOpacity>
                <View style={styles.arrow}>
                  <SvgIcon name="chevron-right" size={17} color={theme['c-font-label']} />
                </View>
              </TouchableOpacity>
              <View style={styles.segments}>
                {(['created', 'saved'] as const).map(id => (
                  <TouchableOpacity
                    key={id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: group === id }}
                    onPress={() => setGroup(id)}
                    style={[styles.segment, group === id && { backgroundColor: theme['c-primary-background-active'] }]}
                  >
                    <Text size={14} numberOfLines={1} adjustsFontSizeToFit
                      style={group === id && styles.bold}
                      color={theme[group === id ? 'c-primary-font' : 'c-font-label']}>
                      {t(id === 'created' ? 'playlist_created' : 'playlist_saved')} ({groups[id].length})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={<Text style={{ padding: 20 }}>{loading ? t('list_loading') : t('wy_empty_lists')}</Text>}
          renderItem={({ item }) => <ListItem item={item} onPress={handleItemPress} />}
          keyExtractor={item => String(item.id)}
          refreshControl={
            <RefreshControl
              progressViewOffset={paddingTop}
              colors={[theme['c-primary']]}
              refreshing={loading}
              onRefresh={onRefresh}
            />
          }
        />
      </View>
      {selectedPlaylist && (
        <View style={StyleSheet.absoluteFill}>
          <SonglistDetail info={selectedPlaylist} onBack={handleBack} initialScrollToInfo={scrollToMusicInfo} />
        </View>
      )}
    </View>
  )
})

const styles = StyleSheet.create({
  card: { marginHorizontal: 14, marginVertical: 8, borderRadius: 22, overflow: 'hidden' },
  segments: { flexDirection: 'row', padding: 5, gap: 4 },
  segment: { flex: 1, minHeight: 42, borderRadius: 16, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5 },
  rose: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingVertical: 18 },
  open: { flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' },
  title: { flex: 1, gap: 5 },
  bold: { fontWeight: '700' },
  heart: { width: 54, height: 54, borderRadius: 17, backgroundColor: '#E75071', alignItems: 'center', justifyContent: 'center' },
  heartbeat: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 38, borderRadius: 19, maxWidth: '36%' },
  mode: { flexShrink: 1, fontWeight: '600' },
  arrow: { paddingHorizontal: 8, paddingVertical: 12 },
})
