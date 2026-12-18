import { httpFetch } from '../../request'
import { weapi } from './utils/crypto'
import user from './user'
import musicDetail from './musicDetail'

export async function getListeningRank(cookie, type) {
  if (!cookie) throw new Error('rank_login')
  const uid = await user.getUid(cookie, 0, false, { silent: true })
  const csrf = cookie.match(/(?:^|;\s*)__csrf=([^;]*)/)?.[1] || ''
  const { statusCode, body } = await httpFetch('https://music.163.com/weapi/v1/play/record', {
    method: 'post',
    headers: {
      cookie,
      origin: 'https://music.163.com',
      Referer: `https://music.163.com/user/songs/rank?id=${uid}`,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
    },
    form: weapi({ uid, type, csrf_token: csrf }),
  }).promise
  const code = Number(body?.code)
  if (statusCode === 401 || [301, 401, -101].includes(code)) throw new Error('rank_login')
  if (statusCode === 403 || [403, -2].includes(code)) throw new Error('rank_denied')
  const rows = type === 1 ? body?.weekData : body?.allData
  if (statusCode !== 200 || code !== 200 || !Array.isArray(rows)) throw new Error('rank_error')

  const stats = new Map()
  const songs = []
  rows.forEach((row, index) => {
    const song = row?.song
    if (!song?.id || (!song.pc && !Array.isArray(song.ar ?? song.artists))) return
    const id = 'wy_' + song.id
    if (stats.has(id)) return
    stats.set(id, {
      position: index + 1,
      count: Number.isSafeInteger(row.playCount) && row.playCount >= 0 ? row.playCount : null,
      score: Math.min(100, Math.max(0, Number(row.score) || 0)),
    })
    songs.push(song)
  })
  if (rows.length && !songs.length) throw new Error('rank_error')
  const list = songs.length ? await musicDetail.filterList({ songs, privileges: [] }) : []
  return { list, stats }
}
