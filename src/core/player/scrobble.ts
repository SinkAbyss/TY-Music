import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import listState from '@/store/list/state'
import { LIST_IDS } from '@/config/constant'
import wyApi from '@/utils/musicSdk/wy/user'

export let scrobbleInfo: {
  songId: string | number
  sourceId: string
  totalTime: number
  accumulatedPlayedTime: number
  lastReportedTime: number
  sent: boolean
  onEnd: boolean
} | null = null



export const updateScrobbleInfo = () => {
  const musicInfo = playerState.playMusicInfo.musicInfo
  const listId = playerState.playMusicInfo.listId
  if (!musicInfo || !('source' in musicInfo) || musicInfo.source !== 'wy') {
    scrobbleInfo = null
    return
  }

  let sourceId = ''
  const sourceListId = listId === LIST_IDS.TEMP ? listState.tempListMeta.id : listId
  if (sourceListId) {
    if (sourceListId.startsWith('album_')) {
      sourceId = sourceListId.replace('album_', '')
    } else if (sourceListId.startsWith('wy__')) {
      sourceId = sourceListId.replace('wy__', '')
    } else if (sourceListId.startsWith('userlist_')) {
      const userListInfo = listState.userList.find(l => l.id === sourceListId)
      if (userListInfo?.source === 'wy' && userListInfo.sourceListId) {
        sourceId = userListInfo.sourceListId
      }
    }
  }

  scrobbleInfo = {
    songId: ('meta' in musicInfo) ? musicInfo.meta.songId : '',
    sourceId: sourceId,
    totalTime: 0,
    accumulatedPlayedTime: 0,
    lastReportedTime: 0,
    sent: false,
    onEnd: !!settingState.setting['player.wyReportOnEnd'],
  }
}

export const updateScrobblePlayTime = (currentTime: number) => {
  if (!scrobbleInfo || !playerState.isPlay) return

  // 计算自上次更新以来的时间差
  const deltaTime = currentTime - scrobbleInfo.lastReportedTime

  // 只在连续播放时（时间差较小）累加时间
  // 允许2秒的误差，以应对可能的计时器延迟
  if (deltaTime > 0 && deltaTime < 2) {
    scrobbleInfo.accumulatedPlayedTime += deltaTime
  }

  scrobbleInfo.lastReportedTime = currentTime
  if (!scrobbleInfo.onEnd) reportIfEligible(scrobbleInfo)
}

export const seekScrobble = (position: number) => {
  if (scrobbleInfo) scrobbleInfo.lastReportedTime = position
}

export const resetScrobble = () => { scrobbleInfo = null }

export const finishScrobble = () => {
  const info = scrobbleInfo
  resetScrobble()
  if (info?.onEnd) reportIfEligible(info)
}

function reportIfEligible(info: NonNullable<typeof scrobbleInfo>) {
  if (!info.songId || info.sent || !settingState.setting['common.wy_cookie']) return
  const played = Math.floor(info.accumulatedPlayedTime)
  if (played < 120 && !(info.totalTime > 0 && played >= info.totalTime / 2)) return
  info.sent = true
  void wyApi.scrobble(info.songId, info.sourceId, played).catch(() => {})
}

export const updateScrobbleTotalTime = (time: number) => {
  if (scrobbleInfo) {
    scrobbleInfo.totalTime = time
  }
}
