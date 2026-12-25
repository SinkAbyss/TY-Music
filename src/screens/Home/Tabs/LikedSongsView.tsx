import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useWySubscribedPlaylists, useWyUid } from '@/store/user/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import userState from '@/store/user/state'
import { refreshWyPlaylists, reloadWyAccount } from '@/core/wyAccount'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import SonglistDetail from '@/screens/SonglistDetail'
import { type ListInfoItem } from '@/store/songlist/state'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { createStyle, toast } from '@/utils/tools'

export default memo(() => {
  const theme = useTheme()
  const cookie = useSettingValue('common.wy_cookie')
  const uid = useWyUid()
  const playlists = useWySubscribedPlaylists()
  const [loading, setLoading] = useState(false)

  const loadPlaylists = useCallback(() => {
    if (!cookie || loading) return
    setLoading(true)
    const task = uid && userState.wy_uid === uid
      ? refreshWyPlaylists(uid, cookie)
      : reloadWyAccount(cookie)
    void task
      .catch(() => toast('获取红心歌单失败，请检查网络和网易云登录状态'))
      .finally(() => setLoading(false))
  }, [cookie, uid, loading])

  useEffect(() => {
    if (cookie && !playlists.length) {
      loadPlaylists()
    }
  }, [cookie, playlists.length, loadPlaylists])

  const likedPlaylistInfo = useMemo<ListInfoItem | null>(() => {
    if (!playlists.length) return null
    const owned = uid
      ? playlists.filter(item => String(item.userId) === String(uid))
      : playlists
    const target =
      owned.find(item => item.name?.endsWith('喜欢的音乐'))
      ?? playlists.find(item => item.name?.endsWith('喜欢的音乐'))
      ?? owned[0]
      ?? playlists[0]

    if (!target) return null
    return {
      id: String(target.id),
      name: target.name,
      author: (target as any).creator?.nickname,
      img: target.coverImgUrl,
      play_count: (target as any).playCount,
      desc: target.description,
      source: 'wy',
      userId: target.userId,
      total: target.trackCount,
    }
  }, [playlists, uid])

  const handleBackToPlaylists = useCallback(() => {
    setNavActiveId('nav_my_playlist')
  }, [])

  useHomeBack(true, handleBackToPlaylists)

  const handleOpenSettings = useCallback(() => {
    setPendingSettingScreen('netease')
    setNavActiveId('nav_setting')
  }, [])

  if (!cookie) {
    return (
      <View style={styles.emptyWrap}>
        <SvgIcon name="heart-outline" size={38} color={theme['c-font-label']} />
        <Text size={15} style={styles.emptyTitle}>尚未登录网易云账号</Text>
        <Text size={12} color={theme['c-font-label']} style={styles.emptyDesc}>
          登录后可在此直接查看和播放你的红心歌曲
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.actionBtn, { backgroundColor: theme['c-primary-background-active'] }]}
          onPress={handleOpenSettings}
        >
          <Text size={13} color={theme['c-primary-font']}>前往网易云设置</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (!likedPlaylistInfo) {
    return (
      <View style={styles.emptyWrap}>
        <Text size={14} color={theme['c-font-label']}>
          {loading ? '正在加载红心歌单…' : '暂未找到红心歌单'}
        </Text>
        {!loading ? (
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.actionBtn, { backgroundColor: theme['c-button-background'] }]}
            onPress={loadPlaylists}
          >
            <Text size={13} color={theme['c-button-font']}>重新加载</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    )
  }

  return <SonglistDetail info={likedPlaylistInfo} onBack={handleBackToPlaylists} initialScrollToInfo={null} />
})

const styles = createStyle({
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  emptyTitle: {
    fontWeight: '600',
  },
  emptyDesc: {
    textAlign: 'center',
  },
  actionBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 18,
  },
})
