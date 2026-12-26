import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useWySubscribedPlaylists, useWyUid } from '@/store/user/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import userState, { type SubscribedPlaylistInfo } from '@/store/user/state'
import { useI18n } from '@/lang'
import { refreshWyPlaylists, reloadWyAccount } from '@/core/wyAccount'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import SonglistDetail from '@/screens/SonglistDetail'
import { type ListInfoItem } from '@/store/songlist/state'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { createStyle, toast } from '@/utils/tools'

export function findLikedPlaylist(playlists: SubscribedPlaylistInfo[], uid: string | null) {
  const owned = playlists.filter(item => String(item.userId) === String(uid))
  return (
    owned.find(item => (item as any).specialType === 5) ??
    owned.find(item => {
      const nick = (item as any).creator?.nickname
      return Boolean(nick && item.name === `${nick}喜欢的音乐`)
    }) ??
    owned.find(item => item.name?.endsWith('喜欢的音乐'))
  )
}

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const cookie = useSettingValue('common.wy_cookie')
  const uid = useWyUid()
  const playlists = useWySubscribedPlaylists()
  const [loading, setLoading] = useState(false)

  const loadPlaylists = useCallback(() => {
    if (!cookie) return
    setLoading(true)
    const task = uid && userState.wy_uid === uid
      ? refreshWyPlaylists(uid, cookie)
      : reloadWyAccount(cookie)
    void task
      .catch(() => toast(t('wy_liked_failed')))
      .finally(() => setLoading(false))
  }, [cookie, uid, t])

  useEffect(() => {
    if (cookie && !playlists.length) {
      loadPlaylists()
    }
  }, [cookie, playlists.length, loadPlaylists])

  const likedPlaylistInfo = useMemo<ListInfoItem | null>(() => {
    const target = findLikedPlaylist(playlists, uid)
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
        <Text size={15} style={styles.emptyTitle}>{t('wy_sign_in_first')}</Text>
        <Text size={12} color={theme['c-font-label']} style={styles.emptyDesc}>
          {t('wy_liked_hint')}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.actionBtn, { backgroundColor: theme['c-primary-background-active'] }]}
          onPress={handleOpenSettings}
        >
          <Text size={13} color={theme['c-primary-font']}>{t('wy_account_link')}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (!likedPlaylistInfo) {
    return (
      <View style={styles.emptyWrap}>
        <Text size={14} color={theme['c-font-label']}>
          {loading ? t('list_loading') : t('wy_liked_missing')}
        </Text>
        {!loading ? (
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.actionBtn, { backgroundColor: theme['c-button-background'] }]}
            onPress={loadPlaylists}
          >
            <Text size={13} color={theme['c-button-font']}>{t('wy_reload')}</Text>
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
