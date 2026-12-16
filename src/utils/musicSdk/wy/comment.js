import { parseCookie } from './loginCookie'
import { httpFetch } from '../../request'
import { weapi } from './utils/crypto'
import { dateFormat2 } from '../../index'
import settingState from '@/store/setting/state'

const emojis = [
  ['大笑', '😃'],
  ['可爱', '😊'],
  ['憨笑', '☺️'],
  ['色', '😍'],
  ['亲亲', '😙'],
  ['惊恐', '😱'],
  ['流泪', '😭'],
  ['亲', '😚'],
  ['呆', '😳'],
  ['哀伤', '😔'],
  ['呲牙', '😁'],
  ['吐舌', '😝'],
  ['撇嘴', '😒'],
  ['怒', '😡'],
  ['奸笑', '😏'],
  ['汗', '😓'],
  ['痛苦', '😖'],
  ['惶恐', '😰'],
  ['生病', '😨'],
  ['口罩', '😷'],
  ['大哭', '😂'],
  ['晕', '😵'],
  ['发怒', '👿'],
  ['开心', '😄'],
  ['鬼脸', '😜'],
  ['皱眉', '😞'],
  ['流感', '😢'],
  ['爱心', '❤️'],
  ['心碎', '💔'],
  ['钟情', '💘'],
  ['星星', '⭐️'],
  ['生气', '💢'],
  ['便便', '💩'],
  ['强', '👍'],
  ['弱', '👎'],
  ['拜', '🙏'],
  ['牵手', '👫'],
  ['跳舞', '👯‍♀️'],
  ['禁止', '🙅‍♀️'],
  ['这边', '💁‍♀️'],
  ['爱意', '💏'],
  ['示爱', '👩‍❤️‍👨'],
  ['嘴唇', '👄'],
  ['狗', '🐶'],
  ['猫', '🐱'],
  ['猪', '🐷'],
  ['兔子', '🐰'],
  ['小鸡', '🐤'],
  ['公鸡', '🐔'],
  ['幽灵', '👻'],
  ['圣诞', '🎅'],
  ['外星', '👽'],
  ['钻石', '💎'],
  ['礼物', '🎁'],
  ['男孩', '👦'],
  ['女孩', '👧'],
  ['蛋糕', '🎂'],
  ['18', '🔞'],
  ['圈', '⭕'],
  ['叉', '❌'],
]

const applyEmoji = (text) => {
  for (const e of emojis) text = text.replaceAll(`[${e[0]}]`, e[1])
  return text
}

let cursorTools = {
  cache: {},
  getCursor(id, page, limit) {
    let cacheData = this.cache[id]
    if (!cacheData) cacheData = this.cache[id] = {}
    let orderType
    let cursor
    let offset
    if (page == 1) {
      cacheData.page = 1
      cursor = cacheData.cursor = cacheData.prevCursor = Date.now()
      orderType = 1
      offset = 0
    } else if (cacheData.page) {
      cursor = cacheData.cursor
      if (page > cacheData.page) {
        orderType = 1
        offset = (page - cacheData.page - 1) * limit
      } else if (page < cacheData.page) {
        orderType = 0
        offset = (cacheData.page - page - 1) * limit
      } else {
        cursor = cacheData.cursor = cacheData.prevCursor
        offset = cacheData.offset
        orderType = cacheData.orderType
      }
    }
    return {
      orderType,
      cursor,
      offset,
    }
  },
  setCursor(id, cursor, orderType, offset, page) {
    let cacheData = this.cache[id]
    if (!cacheData) cacheData = this.cache[id] = {}
    cacheData.prevCursor = cacheData.cursor
    cacheData.cursor = cursor
    cacheData.orderType = orderType
    cacheData.offset = offset
    cacheData.page = page
  },
}

// A timed-out write may already be visible. Never retry a comment automatically.
async function submitComment(songmid, content, commentId) {
  const cookie = settingState.setting['common.wy_cookie']
  if (!cookie) throw new Error('请先登录网易云')
  const csrf = parseCookie(cookie).get('__csrf') || ''
  const reply = commentId !== undefined
  const action = reply ? 'reply' : 'add'
  const payload = {
    threadId: 'R_SO_4_' + songmid,
    content,
    ...(reply ? { commentId } : {}),
    csrf_token: csrf,
  }
  const { body: rawBody, statusCode } = await httpFetch('https://music.163.com/weapi/resource/comments/' + action, {
    method: 'post',
    headers: {
      'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
      origin: 'https://music.163.com',
      Referer: 'https://music.163.com',
      cookie,
    },
    form: weapi(payload),
  }).promise
  // Some responses arrive as text even after request.js attempts JSON parsing.
  let body = rawBody
  if (typeof body === 'string') {
    const text = body.trim()
    if (text.startsWith('{') && text.length < 256000) {
      try { body = JSON.parse(text) } catch { /* classify below */ }
    }
  }
  const rawCode = body?.code
  const value = typeof rawCode === 'number' || typeof rawCode === 'string' ? String(rawCode).trim() : ''
  const code = /^-?\d{1,8}$/.test(value) ? value : ''
  if (statusCode === 200 && code === '200') return body
  const hint = (code === '301' || statusCode === 401) ? '，请重新登录网易云' : ''
  let result = code ? '网易云错误码 ' + code : '响应格式异常'
  if (!code) {
    if (body == null || (typeof body === 'string' && !body.trim())) result = '空响应'
    else if (typeof body === 'string') {
      const text = body.trim()
      if (/^<(?:!doctype\s+html|html|head|body|script|title|meta|div)\b/i.test(text)) result = '返回网页'
      else if (/^[{[]/.test(text)) result = '未解析的 JSON 文本'
      else result = '返回文本'
    } else if (Array.isArray(body)) result = '返回数组'
    else if (typeof body === 'object') {
      if (Object.prototype.hasOwnProperty.call(body, 'code')) result = '错误码格式异常'
      else if (body.data?.code != null || body.error?.code != null) result = '仅含嵌套错误码'
      else result = '缺少错误码'
    }
  }
  const error = new Error(`HTTP ${statusCode}，${result}${hint}`)
  if (code === '512' || !code) {
    const message = [body?.ext?.msg, body?.message, body?.msg].find(value => {
      if (typeof value !== 'string' || !value.trim() || value.length > 160) return false
      if (/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|https?:|www\.|cookie|music_[ua]|csrf|token|authorization|[A-Za-z0-9_-]{20,}|\d{7,}/i.test(value)) return false
      return !value.includes(content) && !value.includes(cookie) && !(csrf && value.includes(csrf))
    })
    const fallback = code === '512' ? '网易云未提供具体原因。请在官方客户端查看该歌曲的评论权限和地区提示。' : ''
    Object.defineProperty(error, 'commentNotice', { value: message?.trim() || fallback, enumerable: false })
  }
  throw error
}

export default {
  _requestObj: null,
  _requestObj2: null,
  async getComment({ songmid }, page = 1, limit = 20) {
    if (this._requestObj) this._requestObj.cancelHttp()

    const id = 'R_SO_4_' + songmid

    const cursorInfo = cursorTools.getCursor(songmid, page, limit)

    const _requestObj = httpFetch('https://music.163.com/weapi/comment/resource/comments/get', {
      method: 'post',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
        origin: 'https://music.163.com',
        Refere: 'http://music.163.com/',
      },
      form: weapi({
        cursor: cursorInfo.cursor,
        offset: cursorInfo.offset,
        orderType: cursorInfo.orderType,
        pageNo: page,
        pageSize: limit,
        rid: id,
        threadId: id,
      }),
    })
    const { body, statusCode } = await _requestObj.promise
    // console.log(body)
    if (statusCode != 200 || body.code !== 200) throw new Error('获取评论失败')
    cursorTools.setCursor(songmid, body.data.cursor, cursorInfo.orderType, cursorInfo.offset, page)
    return {
      source: 'wy',
      comments: this.filterComment(body.data.comments),
      total: body.data.totalCount,
      page,
      limit,
      maxPage: Math.ceil(body.data.totalCount / limit) || 1,
    }
  },
  async getHotComment({ songmid }, page = 1, limit = 100) {
    if (this._requestObj2) this._requestObj2.cancelHttp()

    const id = 'R_SO_4_' + songmid

    const _requestObj2 = httpFetch(`https://music.163.com/weapi/v1/resource/hotcomments/${id}`, {
      method: 'post',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
        origin: 'https://music.163.com',
        Refere: 'http://music.163.com/',
      },
      form: weapi({
        rid: id,
        limit,
        offset: limit * (page - 1),
        beforeTime: Date.now().toString(),
      }),
    })
    const { body, statusCode } = await _requestObj2.promise
    if (statusCode != 200 || body.code !== 200) throw new Error('获取热门评论失败')
    const total = body.total ?? 0
    return {
      source: 'wy',
      comments: this.filterComment(body.hotComments),
      total,
      page,
      limit,
      maxPage: Math.ceil(total / limit) || 1,
    }
  },
  filterComment(rawList) {
    return rawList.map((item) => {
      let data = {
        id: item.commentId,
        text: item.content ? applyEmoji(item.content) : '',
        time: item.time ? item.time : '',
        timeStr: item.time ? dateFormat2(item.time) : '',
        location: item.ipLocation?.location,
        userName: item.user.nickname,
        avatar: item.user.avatarUrl,
        userId: item.user.userId,
        likedCount: item.likedCount,
        reply: [],
      }

      let replyData = item.beReplied && item.beReplied[0]
      return replyData
        ? {
          id: item.commentId,
          rootId: replyData.beRepliedCommentId,
          text: replyData.content ? applyEmoji(replyData.content) : '',
          time: item.time,
          timeStr: null,
          location: replyData.ipLocation?.location,
          userName: replyData.user.nickname,
          avatar: replyData.user.avatarUrl,
          userId: replyData.user.userId,
          likedCount: null,
          reply: [data],
        }
        : data
    })
  },
  async sendComment(songmid, content) {
    return submitComment(songmid, content)
  },
  async replyComment(songmid, content, commentId) {
    return submitComment(songmid, content, commentId)
  },
  async deleteComment(songmid, commentId, retryNum = 0) {
    const cookie = settingState.setting['common.wy_cookie']
    if (!cookie) throw new Error('未设置Cookie')
    const threadId = 'R_SO_4_' + songmid
    const csrfToken = (cookie.match(/_csrf=([^(;|$)]+)/) || [])[1]
    const requestObj = httpFetch('https://music.163.com/weapi/resource/comments/delete', {
      method: 'post',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
        origin: 'https://music.163.com',
        Referer: 'https://music.163.com',
        cookie,
      },
      form: weapi({
        threadId,
        commentId,
        csrf_token: csrfToken || '',
      }),
    })
    try {
      const { body, statusCode } = await requestObj.promise
      if (statusCode != 200 || body.code !== 200) throw new Error(body.message || '删除评论失败')
      return body
    } catch (error) {
      if (retryNum < 2) return this.deleteComment(songmid, commentId, retryNum + 1)
      throw error
    }
  },
}
