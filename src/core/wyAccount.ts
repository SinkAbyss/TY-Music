import wyUserApi from '@/utils/musicSdk/wy/user'
import {
  setWyFollowedArtists,
  setWyLikedSongs,
  setWySubscribedAlbums,
  setWySubscribedPlaylists,
  setWyUid
} from '@/store/user/action.ts'
import settingState from '@/store/setting/state'
import { log } from '@/utils/log'
let generation = 0
let active: Promise<void> | undefined
let lastCookie = ''

let playlistRequest: { uid: string, revision: number, task: Promise<void> } | undefined

export const refreshWyPlaylists = (uid: string, cookie: string): Promise<void> => {
  if (!uid || !cookie || cookie !== settingState.setting['common.wy_cookie']) return Promise.resolve()
  const revision = generation
  if (playlistRequest?.uid === uid && playlistRequest.revision === revision) return playlistRequest.task
  const task: Promise<void> = (async () => {
    const lists = await wyUserApi.getUserPlaylists(uid, cookie)
    if (revision === generation && settingState.setting['common.wy_cookie'] === cookie) {
      if (!Array.isArray(lists)) throw new Error('歌单数据无效')
      setWySubscribedPlaylists(lists)
    }
  })().finally(() => {
    if (playlistRequest?.task === task) playlistRequest = undefined
  })
  playlistRequest = { uid, revision, task }
  return task
}

export const reloadWyAccount = (cookie = ''): Promise<void> => {
  if (active && lastCookie === cookie) return active
  const revision = ++generation
  lastCookie = cookie
  const valid = () => generation === revision && settingState.setting['common.wy_cookie'] === cookie
  setWyUid(null)
  setWyLikedSongs([])
  setWyFollowedArtists([])
  setWySubscribedAlbums([])
  setWySubscribedPlaylists([])
  active = (async () => {
    if (!cookie) return
    const uid = await wyUserApi.getUid(cookie)
    if (!valid() || !uid) return
    setWyUid(uid)
    const load = async <T>(name: string, read: () => Promise<T>, apply: (data: T) => void) => {
      try {
        const data = await read()
        if (valid()) apply(data)
      } catch {
        if (valid()) log.warn('网易云加载失败', name)
      }
    }
    await Promise.all([
      refreshWyPlaylists(uid, cookie).catch(() => { if (valid()) log.warn('网易云加载失败', '歌单') }),
      load('红心', () => wyUserApi.getLikedSongList(uid, cookie), setWyLikedSongs),
      load('歌手', () => wyUserApi.getAllSublist(), setWyFollowedArtists),
      load('专辑', () => wyUserApi.getAllSubAlbumList(), setWySubscribedAlbums),
    ])
  })().finally(() => {
    if (revision === generation) { active = undefined; lastCookie = '' }
  })
  return active
}
