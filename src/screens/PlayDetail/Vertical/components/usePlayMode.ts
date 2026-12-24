import { useCallback, useMemo } from 'react'
import { MUSIC_TOGGLE_MODE, MUSIC_TOGGLE_MODE_LIST } from '@/config/constant'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { toast } from '@/utils/tools'
import userState from '@/store/user/state'
import playerState from '@/store/player/state'
import wyApi from '@/utils/musicSdk/wy'
import { playOnlineList } from '@/core/list'
import settingState from '@/store/setting/state'

type PlayModeLabelKey =
  | 'play_list_loop'
  | 'play_list_random'
  | 'play_list_order'
  | 'play_single_loop'
  | 'play_single'
  | 'play_heartbeat'

export const usePlayMode = () => {
  const togglePlayMethod = useSettingValue('player.togglePlayMethod')
  const t = useI18n()

  const { iconName, labelKey } = useMemo<{ iconName: string; labelKey: PlayModeLabelKey }>(() => {
    switch (togglePlayMethod) {
      case MUSIC_TOGGLE_MODE.listLoop:
        return { iconName: 'list-loop', labelKey: 'play_list_loop' }
      case MUSIC_TOGGLE_MODE.random:
        return { iconName: 'list-random', labelKey: 'play_list_random' }
      case MUSIC_TOGGLE_MODE.list:
        return { iconName: 'list-order', labelKey: 'play_list_order' }
      case MUSIC_TOGGLE_MODE.singleLoop:
        return { iconName: 'single-loop', labelKey: 'play_single_loop' }
      case MUSIC_TOGGLE_MODE.heartbeat:
        return { iconName: 'svg:heartbeat', labelKey: 'play_heartbeat' }
      default:
        return { iconName: 'single', labelKey: 'play_single' }
    }
  }, [togglePlayMethod])

  const cyclePlayMode = useCallback(async () => {
    const list = [...MUSIC_TOGGLE_MODE_LIST] as any[]
    const playMusicInfo = playerState.playMusicInfo.musicInfo
    const musicInfo = playMusicInfo
      ? ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo : playMusicInfo)
      : null
    const isWy = musicInfo?.source === 'wy'
    const songId = (musicInfo as any)?.meta?.songId || (musicInfo as any)?.songmid || musicInfo?.id
    const isLiked = userState.wy_liked_song_ids.has(String(songId))
    const playlistId = userState.wy_subscribed_playlists[0]?.id

    if (isWy && isLiked && playlistId) {
      list.splice(list.length - 1, 0, MUSIC_TOGGLE_MODE.heartbeat)
    }

    let index = list.indexOf(togglePlayMethod)
    if (++index >= list.length) index = 0
    const mode = list[index]
    updateSetting({ 'player.togglePlayMethod': mode })

    if (mode === MUSIC_TOGGLE_MODE.heartbeat) {
      toast(t('play_heartbeat') || '心动模式已开启')
      try {
        const cookie = settingState.setting['common.wy_cookie']
        const res = await wyApi.dailyRec.getHeartbeatModeList(cookie, playlistId, songId)
        if (res?.list?.length) {
          const heartbeatList = [musicInfo, ...res.list].filter(Boolean) as any[]
          void playOnlineList('heartbeat', heartbeatList, 0, true)
        } else {
          toast('心动模式获取歌曲为空')
        }
      } catch {
        toast('心动模式加载失败')
      }
      return
    }

    let nextKey: PlayModeLabelKey = 'play_single'
    switch (mode) {
      case MUSIC_TOGGLE_MODE.listLoop:
        nextKey = 'play_list_loop'
        break
      case MUSIC_TOGGLE_MODE.random:
        nextKey = 'play_list_random'
        break
      case MUSIC_TOGGLE_MODE.list:
        nextKey = 'play_list_order'
        break
      case MUSIC_TOGGLE_MODE.singleLoop:
        nextKey = 'play_single_loop'
        break
    }
    toast(t(nextKey))
  }, [togglePlayMethod, t])

  return {
    togglePlayMethod,
    iconName,
    label: t(labelKey),
    cyclePlayMode,
  }
}
