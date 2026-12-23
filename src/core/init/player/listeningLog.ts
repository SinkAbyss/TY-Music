import { AppState } from 'react-native'
import { LIST_IDS } from '@/config/constant'
import listState from '@/store/list/state'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import {
  checkpointListeningSession,
  finishListeningSession,
  hasActiveListeningSession,
  pauseListeningSession,
  seedListeningLogsFromPlayHistory,
  startListeningSession,
} from '@/core/player/listeningLog'

const resolveCurrentListId = () => {
  const listId = playerState.playMusicInfo.listId
  if (!listId) return null
  return listId === LIST_IDS.TEMP ? listState.tempListMeta.id ?? listId : listId
}

export default () => {
  let wasPlaying = playerState.isPlay

  const startFromCurrentPlayer = (initialPosition: number, previousPlaying: boolean) => {
    const musicInfoRaw = playerState.playMusicInfo.musicInfo
    if (!musicInfoRaw) return
    startListeningSession(
      musicInfoRaw,
      resolveCurrentListId(),
      Date.now(),
      initialPosition,
      playerState.progress.maxPlayTime,
      settingState.setting['player.playbackRate'],
      previousPlaying
    )
  }

  const handleMusicToggled = () => {
    const previousPlaying = wasPlaying
    startFromCurrentPlayer(playerState.progress.nowPlayTime, previousPlaying)
  }

  const handlePlay = () => {
    wasPlaying = true
    // 单曲循环或 stop 后重新播放同一首歌时，可能不会触发 musicToggled。
    if (!hasActiveListeningSession() && playerState.playMusicInfo.musicInfo) {
      startFromCurrentPlayer(playerState.progress.nowPlayTime, false)
    }
  }

  const handlePause = () => {
    wasPlaying = false
    pauseListeningSession()
  }

  const handleStop = () => {
    const previousPlaying = wasPlaying
    wasPlaying = false
    finishListeningSession(Date.now(), { wasPlaying: previousPlaying })
  }

  const handleEnded = () => {
    wasPlaying = false
    finishListeningSession(Date.now(), { completed: true })
  }

  global.app_event.on('musicToggled', handleMusicToggled)
  global.app_event.on('play', handlePlay)
  global.app_event.on('playerPlaying', handlePlay)
  global.app_event.on('pause', handlePause)
  global.app_event.on('stop', handleStop)
  global.app_event.on('playerEnded', handleEnded)

  AppState.addEventListener('change', (state) => {
    if (state !== 'active') checkpointListeningSession()
  })

  // 启动阶段尽早迁移存量 playHistory，避免首次放歌时把刚产生的新记录重复迁入。
  void seedListeningLogsFromPlayHistory().catch(() => {})

  // 启动恢复上次播放的歌曲在监听器注册前发生，预先建立 session 并锚定恢复位置，
  // 真正推进播放时再重置 startedAt 为实际收听时间。
  if (playerState.playMusicInfo.musicInfo) {
    startFromCurrentPlayer(playerState.progress.nowPlayTime, false)
  }
}
