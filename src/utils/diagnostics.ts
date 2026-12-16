export type Category = '网易云' | '评论' | '听歌' | '音源'
export type Level = '信息' | '成功' | '警告' | '错误'
export interface Entry { id: number, category: Category, level: Level, line: string }
let entries: Entry[] = []
let seq = 0
let enabled = true
const listeners = new Set<() => void>()
const notify = () => { listeners.forEach(fn => fn()) }
export const snapshot = () => entries
export const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const recording = () => enabled
export const toggleRecording = () => { enabled = !enabled; notify() }
export const clearLog = () => { entries = []; notify() }
export function safeName(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (/https?:|www\.|@|cookie|music_[ua]|csrf|token|authorization|password|[a-zA-Z0-9_-]{24,}|\d{7,}|[\r\n]/i.test(text)) return '[已隐藏]'
  return text.slice(0, 48) || '未命名'
}
export function trace(category: Category, level: Level, text: string) {
  if (!enabled) return
  const now = new Date()
  const time = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,23).replace('T',' ')
  const line = time + ' · ' + category + ' · ' + level + '  ' + text.replace(/[\r\n]/g,' ').slice(0,220)
  entries = [{id: ++seq, category, level, line}, ...entries.slice(0,499)]
  notify()
}
const labels: Record<string,string> = {
  'resource/comments/add':'发送评论', 'resource/comments/reply':'回复评论',
  'resource/comments/delete':'删除评论','comment/resource/comments/get':'读取评论',
  'feedback/weblog':'听歌上报','user/playlist':'用户歌单','login/token/refresh':'续期',
  'v1/user/info':'用户资料','song/like':'红心','song/enhance/player/url/v1':'播放地址',
  'v3/song/detail':'歌曲信息','v6/playlist/detail':'歌单详情','song/lyric':'歌词',
  'v1/discovery/recommend/songs':'每日推荐','user/account/get':'账号信息',
}
export function monitorWy(url: string) {
  const match = /^https?:\/\/(?:[\w-]+\.)*music\.163\.com\/(?:weapi|api|eapi)\/([^?#]+)/i.exec(url)
  if (!match || !enabled) return
  const path = match[1]
  const label = Object.prototype.hasOwnProperty.call(labels,path) ? labels[path] : '其他网易云接口'
  const start = Date.now()
  return (status?: number, body?: any) => {
    const code = typeof body?.code === 'number' || typeof body?.code === 'string' ? String(body.code).trim() : ''
    const valid = /^-?\d{1,8}$/.test(code)
    const state = !status ? '网络请求未完成' : 'HTTP '+status+' · '+(valid ? '业务码 '+code : '无可识别业务码')
    trace('网易云', !status || status >= 400 ? '错误' : !valid || code !== '200' ? '警告' : '成功', label+' · '+state+' · '+(Date.now()-start)+' ms')
  }
}
export function failureType(err: unknown) {
  const msg = err instanceof Error ? err.message : ''
  if (/timeout|timed out|超时/i.test(msg)) return '超时'
  if (/network|网络/i.test(msg)) return '网络异常'
  if (/cancel|abort|取消/i.test(msg)) return '已取消'
  if (/quality|音质/i.test(msg)) return '音质不可用'
  if (/频繁|too many/i.test(msg)) return '请求频繁'
  return '请求失败'
}
