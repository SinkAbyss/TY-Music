import { isOneDriveMusicInfo } from '@/core/oneDrive/utils'
import { resolvePortableLocalPath } from '@/core/localMusic'
import {
  getListeningLogIndex,
  getListeningLogMonth,
  getPlayHistory,
  removeListeningLogMonth,
  saveListeningLogIndex,
  saveListeningLogMonth,
} from '@/utils/data'

const MIN_VALID_SEC = 30
const SHORT_TRACK_MAX_DURATION_SEC = 60
const SHORT_TRACK_MIN_VALID_SEC = 10
const SHORT_TRACK_RATIO = 0.5
const MAX_REAL_STEP_SEC = 3
const MAX_TAIL_COMPENSATION_SEC = 1.5
const MAX_VALID_TIMESTAMP_MS = 8.64e15
const CHECKPOINT_INTERVAL_SEC = 60
const MIN_CHECKPOINT_DELTA_SEC = 5
const INDEX_VERSION = 1

const MONTH_KEY_RXP = /^\d{4}-(0[1-9]|1[0-2])$/
const DAY_KEY_RXP = /^(\d{4})-(\d{2})-(\d{2})$/

interface ActiveListeningSession {
  id: string
  songId: string
  name: string
  singer: string
  album: string
  source: LX.Source
  picUrl?: string
  listId: string | null
  durationSec: number
  accumulatedSec: number
  lastPositionSec: number | null
  lastPlaybackRate: number
  startedAt: number
  hasStartedPlaying: boolean
  lastTickAt: number | null
  lastActiveAt: number
  lastCommittedSec: number
  inFlightCommittedSec: number
  hasCommitted: boolean
}

let activeSession: ActiveListeningSession | null = null
let storageQueue: Promise<void> = Promise.resolve()
let sessionSeq = 0
let cachedOverview: LX.Player.ListeningOverview | null = null
let cachedSongStatsMap: Map<string, LX.Player.SongListeningStats> | null = null
const monthlySummaries = new Map<string, LX.Player.MonthlySummary>()
const yearlySummaries = new Map<string, LX.Player.YearlySummary>()
const dayMemories = new Map<string, LX.Player.OnThisDaySummary>()

const invalidateSummaries = (month: string, day?: string) => {
  const year = month.slice(0, 4)
  monthlySummaries.delete(month)
  yearlySummaries.delete(year)
  // 那年今日只读取基准年之前的同月同日。批量导入按月处理。
  const monthDay = (day ?? month).slice(5)
  for (const today of dayMemories.keys()) {
    if (today.slice(0, 4) > year && today.startsWith(monthDay, 5)) dayMemories.delete(today)
  }
  // 首次写入新年份时，其他年份只需更新可选年份，无需重读分片。
  for (const summary of yearlySummaries.values()) {
    if (!summary.availableYears.includes(year)) {
      summary.availableYears = [...summary.availableYears, year].sort().reverse()
    }
  }
}

export const subscribeListeningArchive = (refresh: () => void) => {
  global.app_event.on('listeningLogUpdated', refresh)
  return () => global.app_event.off('listeningLogUpdated', refresh)
}

const invalidateCaches = () => {
  cachedOverview = null
  cachedSongStatsMap = null
}

const normalizeSongLookupId = (songId: string): string => {
  const trimmed = String(songId || '').trim()
  if (!trimmed) return ''
  return trimmed.startsWith('content://') ? resolvePortableLocalPath(trimmed) : trimmed
}

const isValidTimestamp = (ts: number): boolean => {
  if (!Number.isFinite(ts) || ts <= 0 || ts > MAX_VALID_TIMESTAMP_MS) return false
  return !Number.isNaN(new Date(ts).getTime())
}

export const formatLocalDay = (timestamp: number): string => {
  if (!isValidTimestamp(timestamp)) return ''
  const date = new Date(timestamp)
  const y = date.getFullYear()
  const m = `${date.getMonth() + 1}`.padStart(2, '0')
  const d = `${date.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const isValidCalendarDay = (day: string): boolean => {
  const match = DAY_KEY_RXP.exec(day)
  if (!match) return false
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() + 1 === m && date.getDate() === d
}

export const getMonthFromDay = (day: string): string => day.slice(0, 7)

const getMonthShardKey = (month: string, generation: number): string =>
  generation > 0 ? `${month}__g${generation}` : month

const normalizeGeneration = (gen?: number): number =>
  typeof gen === 'number' && Number.isInteger(gen) && gen >= 0 ? gen : 0

const normalizePlaybackRate = (rate?: number): number => {
  if (rate == null || !Number.isFinite(rate) || rate <= 0) return 1
  return Math.min(4, Math.max(0.25, rate))
}

export const isEligibleListeningSession = (listenedSec: number, durationSec: number): boolean => {
  if (!Number.isFinite(listenedSec) || listenedSec <= 0) return false
  if (listenedSec >= MIN_VALID_SEC) return true
  if (durationSec > 0 && durationSec < SHORT_TRACK_MAX_DURATION_SEC) {
    return listenedSec >= Math.max(SHORT_TRACK_MIN_VALID_SEC, durationSec * SHORT_TRACK_RATIO)
  }
  return false
}

export const clampListenedSec = (listenedSec: number, durationSec: number): number => {
  if (!Number.isFinite(listenedSec) || listenedSec <= 0) return 0
  const rounded = Math.round(listenedSec)
  const validDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0
  const maxAllowed = validDuration > 0 ? Math.max(Math.round(validDuration * 2), 1800) : 7200
  return Math.min(rounded, maxAllowed)
}

const unwrapMusicInfo = (
  musicInfoRaw?: LX.Music.MusicInfo | LX.Download.ListItem | null
): LX.Music.MusicInfo | null => {
  if (!musicInfoRaw) return null
  return 'progress' in musicInfoRaw ? musicInfoRaw.metadata.musicInfo : musicInfoRaw
}

const createSessionId = (now: number) => {
  sessionSeq = (sessionSeq + 1) % 100000
  return `ll_${now}_${sessionSeq}_${Math.random().toString(36).slice(2, 7)}`
}

const enqueueStorageOp = <T>(task: () => Promise<T>): Promise<T> => {
  const next = storageQueue.catch(() => {}).then(task)
  storageQueue = next.then(() => undefined, () => undefined)
  return next
}

const buildRecordFromSession = (
  session: ActiveListeningSession,
  now: number
): LX.Player.ListeningLogRecord => {
  const listenedSec = clampListenedSec(session.accumulatedSec, session.durationSec)
  const durationSec =
    Number.isFinite(session.durationSec) && session.durationSec > 0
      ? Math.round(session.durationSec)
      : 0
  const endedAt = Math.max(session.startedAt, session.lastActiveAt, now)
  return {
    id: session.id,
    songId: session.songId,
    name: session.name,
    singer: session.singer,
    album: session.album,
    source: session.source,
    ...(session.picUrl ? { picUrl: session.picUrl } : {}),
    day: formatLocalDay(session.startedAt),
    playedAt: session.startedAt,
    endedAt,
    listenedSec,
    durationSec,
    ...(session.listId ? { listId: session.listId } : {}),
  }
}

const emitUpdated = () => {
  if (typeof global !== 'undefined' && global.app_event?.listeningLogUpdated) {
    global.app_event.listeningLogUpdated()
  }
}

const convertLegacyHistoryItems = (
  legacyHistory: LX.Player.PlayHistoryItem[],
  excludeCurrentSong?: { songId: string; afterTime: number }
): Map<string, LX.Player.ListeningLogRecord[]> => {
  const grouped = new Map<string, LX.Player.ListeningLogRecord[]>()

  for (const item of legacyHistory) {
    if (!item?.musicInfo || isOneDriveMusicInfo(item.musicInfo)) continue
    const playedAt = Number(item.playedAt)
    if (!isValidTimestamp(playedAt)) continue
    const songId = String(item.musicInfo.id)
    if (
      excludeCurrentSong &&
      songId === excludeCurrentSong.songId &&
      playedAt >= excludeCurrentSong.afterTime
    ) {
      continue
    }

    const durationSec =
      Number.isFinite(item.maxTime) && item.maxTime > 0 ? Math.round(item.maxTime) : 0
    const listenedSec = clampListenedSec(Number(item.playTime) || 0, durationSec)
    if (listenedSec < SHORT_TRACK_MIN_VALID_SEC) continue

    const day = formatLocalDay(playedAt)
    if (!isValidCalendarDay(day)) continue
    const month = getMonthFromDay(day)
    const record: LX.Player.ListeningLogRecord = {
      id: `legacy_${item.id}`,
      songId,
      name: item.musicInfo.name || '',
      singer: item.musicInfo.singer || '',
      album: item.musicInfo.meta?.albumName || '',
      source: item.musicInfo.source,
      ...(item.musicInfo.meta?.picUrl ? { picUrl: item.musicInfo.meta.picUrl } : {}),
      day,
      playedAt,
      endedAt: playedAt,
      listenedSec,
      durationSec,
      ...(item.listId ? { listId: item.listId } : {}),
    }
    const bucket = grouped.get(month)
    if (bucket) bucket.push(record)
    else grouped.set(month, [record])
  }

  return grouped
}

const mergeLegacyGroupsInternal = async (
  grouped: Map<string, LX.Player.ListeningLogRecord[]>,
  existingIndex: LX.Player.ListeningLogIndex | null
): Promise<{ index: LX.Player.ListeningLogIndex; changed: boolean }> => {
  const generation = normalizeGeneration(existingIndex?.generation)
  const baseMonths = new Set<string>(
    Array.isArray(existingIndex?.months)
      ? existingIndex.months.filter((m) => typeof m === 'string' && MONTH_KEY_RXP.test(m))
      : []
  )
  let changed = false

  for (const [month, seededRecords] of grouped.entries()) {
    const shardKey = getMonthShardKey(month, generation)
    const existingRecords = baseMonths.has(month) ? await getListeningLogMonth(shardKey) : []
    const byId = new Map<string, LX.Player.ListeningLogRecord>()
    for (const r of seededRecords) byId.set(r.id, r)
    for (const r of existingRecords) byId.set(r.id, r)
    if (byId.size !== existingRecords.length) {
      const merged = [...byId.values()].sort((a, b) => b.playedAt - a.playedAt)
      await saveListeningLogMonth(shardKey, merged)
      invalidateSummaries(month)
      changed = true
    }
    baseMonths.add(month)
  }

  const nextIndex: LX.Player.ListeningLogIndex = {
    version: INDEX_VERSION,
    generation,
    months: [...baseMonths].sort(),
    seededFromPlayHistory: true,
  }
  await saveListeningLogIndex(nextIndex)
  if (changed) invalidateCaches()
  return { index: nextIndex, changed }
}

const resolveExcludeCurrentSong = (
  explicit?: { songId: string; afterTime: number }
): { songId: string; afterTime: number } | undefined => {
  if (explicit) return explicit
  if (!activeSession) return undefined
  return {
    songId: activeSession.songId,
    afterTime: activeSession.startedAt - 2000,
  }
}

const ensureSeededInternal = async (
  excludeCurrentSong?: { songId: string; afterTime: number }
): Promise<LX.Player.ListeningLogIndex> => {
  const existingIndex = await getListeningLogIndex()
  if (existingIndex && existingIndex.seededFromPlayHistory) {
    return {
      version: existingIndex.version || INDEX_VERSION,
      generation: normalizeGeneration(existingIndex.generation),
      months: Array.isArray(existingIndex.months)
        ? existingIndex.months.filter((m) => typeof m === 'string' && MONTH_KEY_RXP.test(m))
        : [],
      seededFromPlayHistory: true,
    }
  }

  // 读取历史失败时不吞错，避免把失败误记为“已完成迁移”导致历史永久漏迁；
  // 同时自动排除当前正在播放的曲目，防止同一轮播放被旧历史与新日志重复计入。
  const legacyHistory = await getPlayHistory()
  const grouped = convertLegacyHistoryItems(
    legacyHistory,
    resolveExcludeCurrentSong(excludeCurrentSong)
  )
  const { index, changed } = await mergeLegacyGroupsInternal(grouped, existingIndex)
  if (changed) emitUpdated()
  return index
}

const upsertRecordInternal = async (
  record: LX.Player.ListeningLogRecord,
  excludeCurrentSong?: { songId: string; afterTime: number }
) => {
  const index = await ensureSeededInternal(excludeCurrentSong)
  const generation = normalizeGeneration(index.generation)
  const month = getMonthFromDay(record.day)
  const shardKey = getMonthShardKey(month, generation)
  // 仅读取当前索引中存在的分片，避免读到未清理的残留旧分片。
  const records = index.months.includes(month) ? await getListeningLogMonth(shardKey) : []
  const existingIdx = records.findIndex((item) => item.id === record.id)

  if (existingIdx > -1) {
    records[existingIdx] = record
  } else {
    records.unshift(record)
    records.sort((a, b) => b.playedAt - a.playedAt)
  }

  await saveListeningLogMonth(shardKey, records)

  if (!index.months.includes(month)) {
    index.months.push(month)
    index.months.sort()
    await saveListeningLogIndex(index)
  }

  invalidateCaches()
  invalidateSummaries(month, record.day)
  emitUpdated()
}

const persistSession = (session: ActiveListeningSession, now: number) => {
  const record = buildRecordFromSession(session, now)
  if (record.listenedSec <= 0 || !isValidCalendarDay(record.day)) return

  const targetSec = record.listenedSec
  session.inFlightCommittedSec = Math.max(session.inFlightCommittedSec, targetSec)
  const excludeCurrentSong = {
    songId: session.songId,
    afterTime: session.startedAt - 2000,
  }

  void enqueueStorageOp(() => upsertRecordInternal(record, excludeCurrentSong))
    .then(() => {
      session.hasCommitted = true
      session.lastCommittedSec = Math.max(session.lastCommittedSec, targetSec)
      if (session.inFlightCommittedSec <= session.lastCommittedSec) {
        session.inFlightCommittedSec = session.lastCommittedSec
      }
    })
    .catch(() => {
      session.inFlightCommittedSec = session.lastCommittedSec
    })
}

export const hasActiveListeningSession = () => activeSession !== null

export const seedListeningLogsFromPlayHistory = async (): Promise<void> => {
  await enqueueStorageOp(() => ensureSeededInternal())
}

export const importLegacyPlayHistoryToListeningLogs = async (
  legacyHistory: LX.Player.PlayHistoryItem[]
): Promise<boolean> => {
  return enqueueStorageOp(async () => {
    const existingIndex = await getListeningLogIndex()
    const grouped = convertLegacyHistoryItems(legacyHistory)
    const { changed } = await mergeLegacyGroupsInternal(grouped, existingIndex)
    if (changed) emitUpdated()
    return changed
  })
}

export const startListeningSession = (
  musicInfoRaw?: LX.Music.MusicInfo | LX.Download.ListItem | null,
  listId: string | null = null,
  now: number = Date.now(),
  initialPosition: number = 0,
  initialDuration: number = 0,
  playbackRate: number = 1,
  wasPreviousPlaying: boolean = false
) => {
  finishListeningSession(now, { wasPlaying: wasPreviousPlaying })

  const musicInfo = unwrapMusicInfo(musicInfoRaw)
  if (!musicInfo || !musicInfo.id || isOneDriveMusicInfo(musicInfo)) return

  const safePos = Number.isFinite(initialPosition) && initialPosition >= 0 ? initialPosition : null
  const safeDuration = Number.isFinite(initialDuration) && initialDuration > 0 ? initialDuration : 0

  activeSession = {
    id: createSessionId(now),
    songId: String(musicInfo.id),
    name: musicInfo.name || '',
    singer: musicInfo.singer || '',
    album: musicInfo.meta?.albumName || '',
    source: musicInfo.source,
    picUrl: musicInfo.meta?.picUrl || undefined,
    listId,
    durationSec: safeDuration,
    accumulatedSec: 0,
    lastPositionSec: safePos,
    lastPlaybackRate: normalizePlaybackRate(playbackRate),
    startedAt: now,
    hasStartedPlaying: false,
    lastTickAt: null,
    lastActiveAt: now,
    lastCommittedSec: 0,
    inFlightCommittedSec: 0,
    hasCommitted: false,
  }
}

export const updateListeningTotalTime = (durationSec: number) => {
  if (!activeSession || !Number.isFinite(durationSec) || durationSec <= 0) return
  activeSession.durationSec = durationSec
}

export const seekListeningSession = (positionSec: number, now: number = Date.now()) => {
  if (!activeSession || !Number.isFinite(positionSec) || positionSec < 0) return
  activeSession.lastPositionSec = positionSec
  activeSession.lastTickAt = now
}

export const pauseListeningSession = (now: number = Date.now()) => {
  if (!activeSession) return
  activeSession.lastTickAt = null
  checkpointListeningSession(now)
}

export const updateListeningProgress = (
  positionSec: number,
  isPlaying: boolean,
  now: number = Date.now(),
  durationSec?: number,
  playbackRate?: number
) => {
  if (!isPlaying || !activeSession) return
  if (!Number.isFinite(positionSec) || positionSec < 0) return

  if (durationSec != null && Number.isFinite(durationSec) && durationSec > 0) {
    activeSession.durationSec = durationSec
  }

  const safeRate = normalizePlaybackRate(playbackRate ?? activeSession.lastPlaybackRate)
  activeSession.lastPlaybackRate = safeRate

  if (activeSession.lastPositionSec === null) {
    activeSession.lastPositionSec = positionSec
    activeSession.lastTickAt = now
    activeSession.lastActiveAt = now
    return
  }

  const mediaDelta = positionSec - activeSession.lastPositionSec
  // 允许原生倍速与配置短暂不同步（最大按 4x 容忍），真实收听时长优先按墙钟推进，
  // 从而在拖动倍速滑块或恢复倍速设置期间依然准确统计实际听歌秒数。
  const maxMediaStep = Math.max(MAX_REAL_STEP_SEC * 4, safeRate * MAX_REAL_STEP_SEC)
  if (mediaDelta > 0 && mediaDelta <= maxMediaStep) {
    let realDelta = mediaDelta / safeRate
    if (activeSession.lastTickAt !== null) {
      const wallDelta = (now - activeSession.lastTickAt) / 1000
      if (wallDelta > 0 && wallDelta <= MAX_REAL_STEP_SEC) {
        realDelta = wallDelta
      }
    }
    if (realDelta > 0 && realDelta <= MAX_REAL_STEP_SEC) {
      if (!activeSession.hasStartedPlaying) {
        activeSession.startedAt = now
        activeSession.hasStartedPlaying = true
      }
      activeSession.accumulatedSec += realDelta
      activeSession.lastActiveAt = now
    }
  }
  activeSession.lastPositionSec = positionSec
  activeSession.lastTickAt = now

  if (!isEligibleListeningSession(activeSession.accumulatedSec, activeSession.durationSec)) return

  const currentSec = clampListenedSec(activeSession.accumulatedSec, activeSession.durationSec)
  const baselineSec = Math.max(activeSession.lastCommittedSec, activeSession.inFlightCommittedSec)
  if (
    (!activeSession.hasCommitted && activeSession.inFlightCommittedSec === 0) ||
    currentSec - baselineSec >= CHECKPOINT_INTERVAL_SEC
  ) {
    persistSession(activeSession, now)
  }
}

export const checkpointListeningSession = (now: number = Date.now()) => {
  if (!activeSession) return
  if (!isEligibleListeningSession(activeSession.accumulatedSec, activeSession.durationSec)) return

  const currentSec = clampListenedSec(activeSession.accumulatedSec, activeSession.durationSec)
  const baselineSec = Math.max(activeSession.lastCommittedSec, activeSession.inFlightCommittedSec)
  if (
    (!activeSession.hasCommitted && activeSession.inFlightCommittedSec === 0) ||
    currentSec - baselineSec >= MIN_CHECKPOINT_DELTA_SEC
  ) {
    persistSession(activeSession, now)
  }
}

export const finishListeningSession = (
  now: number = Date.now(),
  options?: { completed?: boolean; wasPlaying?: boolean }
) => {
  const session = activeSession
  activeSession = null
  if (!session) return

  // 补齐最后一次进度心跳到结束/切歌/停止之间的短尾段（最多 1.5s），避免刚满门槛或短曲漏记。
  if (session.hasStartedPlaying) {
    if (options?.completed && session.durationSec > 0 && session.lastPositionSec !== null) {
      const tailMedia = session.durationSec - session.lastPositionSec
      const maxTailMedia = Math.max(MAX_REAL_STEP_SEC * 4, session.lastPlaybackRate * MAX_REAL_STEP_SEC)
      if (tailMedia > 0 && tailMedia <= maxTailMedia) {
        const wallTail = (now - session.lastActiveAt) / 1000
        const tailReal =
          wallTail > 0 && wallTail <= MAX_REAL_STEP_SEC
            ? wallTail
            : tailMedia / session.lastPlaybackRate
        if (tailReal > 0 && tailReal <= MAX_REAL_STEP_SEC) {
          session.accumulatedSec += tailReal
          session.lastActiveAt = now
        }
      }
    } else if (options?.wasPlaying && session.lastTickAt !== null) {
      const wallTail = (now - session.lastActiveAt) / 1000
      if (wallTail > 0 && wallTail <= MAX_TAIL_COMPENSATION_SEC) {
        const remainingTrackReal =
          session.durationSec > 0 && session.lastPositionSec !== null
            ? Math.max(0, (session.durationSec - session.lastPositionSec) / session.lastPlaybackRate)
            : MAX_TAIL_COMPENSATION_SEC
        const tailReal = Math.min(wallTail, remainingTrackReal)
        if (tailReal > 0) {
          session.accumulatedSec += tailReal
          session.lastActiveAt = now
        }
      }
    }
  }

  if (!isEligibleListeningSession(session.accumulatedSec, session.durationSec)) return

  const currentSec = clampListenedSec(session.accumulatedSec, session.durationSec)
  if (
    !session.hasCommitted ||
    currentSec > session.lastCommittedSec ||
    session.inFlightCommittedSec < currentSec
  ) {
    persistSession(session, now)
  }
}

export const resetListeningSession = () => {
  activeSession = null
}

export const flushPendingListeningWrites = async () => {
  await storageQueue
}

export const normalizeListeningLogRecord = (raw: any): LX.Player.ListeningLogRecord | null => {
  if (!raw || typeof raw !== 'object') return null
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : ''
  const songId = raw.songId != null ? String(raw.songId).trim() : ''
  const playedAt = Number(raw.playedAt)
  if (!id || !songId || !isValidTimestamp(playedAt)) return null

  const durationSec =
    Number.isFinite(Number(raw.durationSec)) && Number(raw.durationSec) > 0
      ? Math.round(Number(raw.durationSec))
      : 0
  const listenedSec = clampListenedSec(Number(raw.listenedSec) || 0, durationSec)
  if (listenedSec <= 0) return null

  const day =
    typeof raw.day === 'string' && isValidCalendarDay(raw.day)
      ? raw.day
      : formatLocalDay(playedAt)
  if (!isValidCalendarDay(day)) return null

  const endedAtRaw = Number(raw.endedAt)
  const endedAt =
    isValidTimestamp(endedAtRaw) && endedAtRaw >= playedAt ? endedAtRaw : playedAt

  return {
    id,
    songId,
    name: typeof raw.name === 'string' ? raw.name : '',
    singer: typeof raw.singer === 'string' ? raw.singer : '',
    album: typeof raw.album === 'string' ? raw.album : '',
    source: (typeof raw.source === 'string' && raw.source ? raw.source : 'local') as LX.Source,
    ...(typeof raw.picUrl === 'string' && raw.picUrl ? { picUrl: raw.picUrl } : {}),
    day,
    playedAt,
    endedAt,
    listenedSec,
    durationSec,
    ...(typeof raw.listId === 'string' && raw.listId ? { listId: raw.listId } : {}),
  }
}

export const validateListeningLogsForRestore = (
  rawRecords: unknown[]
): LX.Player.ListeningLogRecord[] => {
  const dedup = new Map<string, LX.Player.ListeningLogRecord>()
  for (const raw of rawRecords) {
    const normalized = normalizeListeningLogRecord(raw)
    if (!normalized) continue
    dedup.set(normalized.id, normalized)
  }

  if (rawRecords.length > 0 && dedup.size === 0) {
    throw new Error('备份中的听歌档案数据无效，已取消覆盖')
  }

  return [...dedup.values()]
}

export const computeListeningOverview = (
  records: LX.Player.ListeningLogRecord[]
): LX.Player.ListeningOverview => {
  const songIds = new Set<string>()
  const days = new Set<string>()
  let totalSeconds = 0

  for (const item of records) {
    if (!item) continue
    songIds.add(item.songId)
    if (item.day) days.add(item.day)
    totalSeconds += Math.max(0, Number(item.listenedSec) || 0)
  }

  return {
    totalPlays: records.length,
    uniqueSongs: songIds.size,
    totalSeconds,
    activeDays: days.size,
  }
}

export const computeSongListeningStats = (
  records: LX.Player.ListeningLogRecord[],
  songId: string
): LX.Player.SongListeningStats => {
  const targetId = normalizeSongLookupId(songId)
  if (!targetId) {
    return {
      songId: '',
      playCount: 0,
      totalSeconds: 0,
      firstPlayedAt: null,
      lastPlayedAt: null,
    }
  }

  let playCount = 0
  let totalSeconds = 0
  let firstPlayedAt: number | null = null
  let lastPlayedAt: number | null = null

  for (const item of records) {
    if (!item || normalizeSongLookupId(item.songId) !== targetId) continue
    playCount++
    totalSeconds += Math.max(0, Number(item.listenedSec) || 0)
    const ts = Number(item.playedAt)
    if (isValidTimestamp(ts)) {
      if (firstPlayedAt === null || ts < firstPlayedAt) firstPlayedAt = ts
      if (lastPlayedAt === null || ts > lastPlayedAt) lastPlayedAt = ts
    }
  }

  return {
    songId: targetId,
    playCount,
    totalSeconds,
    firstPlayedAt,
    lastPlayedAt,
  }
}

const buildSongStatsCache = (
  records: LX.Player.ListeningLogRecord[]
): Map<string, LX.Player.SongListeningStats> => {
  const map = new Map<string, LX.Player.SongListeningStats>()
  for (const item of records) {
    if (!item) continue
    const key = normalizeSongLookupId(item.songId)
    if (!key) continue
    let entry = map.get(key)
    if (!entry) {
      entry = {
        songId: key,
        playCount: 0,
        totalSeconds: 0,
        firstPlayedAt: null,
        lastPlayedAt: null,
      }
      map.set(key, entry)
    }
    entry.playCount++
    entry.totalSeconds += Math.max(0, Number(item.listenedSec) || 0)
    const ts = Number(item.playedAt)
    if (isValidTimestamp(ts)) {
      if (entry.firstPlayedAt === null || ts < entry.firstPlayedAt) entry.firstPlayedAt = ts
      if (entry.lastPlayedAt === null || ts > entry.lastPlayedAt) entry.lastPlayedAt = ts
    }
  }
  return map
}

export const formatFirstListenMoment = (
  timestamp: number
): { period: string; timeText: string } => {
  if (!isValidTimestamp(timestamp)) return { period: '', timeText: '' }
  const date = new Date(timestamp)
  const month = date.getMonth() + 1
  const hour = date.getHours()

  const season =
    month >= 3 && month <= 5
      ? '春日'
      : month >= 6 && month <= 8
        ? '长夏'
        : month >= 9 && month <= 11
          ? '秋日'
          : '冬日'

  const slot =
    hour >= 5 && hour <= 8
      ? '清晨'
      : hour >= 9 && hour <= 11
        ? '上午'
        : hour >= 12 && hour <= 13
          ? '午间'
          : hour >= 14 && hour <= 17
            ? '午后'
            : hour >= 18 && hour <= 20
              ? '傍晚'
              : hour >= 21 && hour <= 23
                ? '晚上'
                : '深夜'

  const y = date.getFullYear()
  const m = `${month}`.padStart(2, '0')
  const d = `${date.getDate()}`.padStart(2, '0')
  const hh = `${hour}`.padStart(2, '0')
  const mm = `${date.getMinutes()}`.padStart(2, '0')

  return {
    period: `${season}的${slot}`,
    timeText: `${y}.${m}.${d} ${hh}:${mm}`,
  }
}

export const getSongListeningStats = async (
  songId: string
): Promise<LX.Player.SongListeningStats> => {
  const targetId = normalizeSongLookupId(songId)
  if (!targetId) {
    return {
      songId: '',
      playCount: 0,
      totalSeconds: 0,
      firstPlayedAt: null,
      lastPlayedAt: null,
    }
  }
  if (cachedSongStatsMap) {
    const hit = cachedSongStatsMap.get(targetId)
    return hit
      ? { ...hit }
      : { songId: targetId, playCount: 0, totalSeconds: 0, firstPlayedAt: null, lastPlayedAt: null }
  }
  return enqueueStorageOp(async () => {
    if (!cachedSongStatsMap) {
      const records = await readAllLogsInternal()
      cachedOverview = computeListeningOverview(records)
      cachedSongStatsMap = buildSongStatsCache(records)
    }
    const hit = cachedSongStatsMap.get(targetId)
    return hit
      ? { ...hit }
      : { songId: targetId, playCount: 0, totalSeconds: 0, firstPlayedAt: null, lastPlayedAt: null }
  })
}

const readAllLogsInternal = async (): Promise<LX.Player.ListeningLogRecord[]> => {
  const index = await ensureSeededInternal()
  const generation = normalizeGeneration(index.generation)
  const all: LX.Player.ListeningLogRecord[] = []
  for (const month of index.months) {
    const records = await getListeningLogMonth(getMonthShardKey(month, generation))
    all.push(...records)
  }
  all.sort((a, b) => b.playedAt - a.playedAt)
  return all
}

export const getAllListeningLogs = async (): Promise<LX.Player.ListeningLogRecord[]> => {
  return enqueueStorageOp(readAllLogsInternal)
}

export const getListeningLogsByMonth = async (
  month: string
): Promise<LX.Player.ListeningLogRecord[]> => {
  if (!MONTH_KEY_RXP.test(month)) return []
  return enqueueStorageOp(async () => {
    const index = await ensureSeededInternal()
    if (!index.months.includes(month)) return []
    const generation = normalizeGeneration(index.generation)
    const records = await getListeningLogMonth(getMonthShardKey(month, generation))
    return [...records].sort((a, b) => b.playedAt - a.playedAt)
  })
}

export const getListeningLogsByDay = async (
  day: string
): Promise<LX.Player.ListeningLogRecord[]> => {
  if (!isValidCalendarDay(day)) return []
  const records = await getListeningLogsByMonth(getMonthFromDay(day))
  return records.filter((item) => item.day === day)
}

// 只在打开档案时加载聚合逻辑，按索引读取目标月份，沿用日志写入队列和恢复世代。
const summaryEngine = (): typeof import('./listeningSummary') => require('./listeningSummary')

const querySummary = <T>(
  cache: Map<string, T>,
  key: string,
  matches: (month: string) => boolean,
  build: (records: LX.Player.ListeningLogRecord[], months: string[]) => T
) =>
  enqueueStorageOp(async () => {
    const cached = cache.get(key)
    if (cached) return cached
    const index = await ensureSeededInternal()
    const generation = normalizeGeneration(index.generation)
    const records: LX.Player.ListeningLogRecord[] = []
    for (const month of index.months) {
      if (!matches(month)) continue
      const shard = await getListeningLogMonth(getMonthShardKey(month, generation))
      for (const record of shard) records.push(record)
    }
    const result = build(records, index.months)
    cache.set(key, result)
    return result
  })

export const getMonthlySummary = (month: string) =>
  querySummary(
    monthlySummaries,
    month,
    key => key === month,
    records => summaryEngine().buildMonthlySummary(month, records)
  )

export const getYearlySummary = (year: string) =>
  querySummary(yearlySummaries, year, key => key.slice(0, 4) === year, (records, months) => {
    const summary = summaryEngine().buildYearlySummary(year, records)
    // 其他年份只需要索引，无需读取每一年的分片。
    summary.availableYears = [...new Set(months.map(month => month.slice(0, 4)))].sort().reverse()
    return summary
  })

export const getOnThisDaySummary = (today: string) =>
  querySummary(
    dayMemories,
    today,
    key => key.slice(0, 4) < today.slice(0, 4) && key.slice(5) === today.slice(5, 7),
    records => summaryEngine().buildOnThisDaySummary(today, records)
  )

export const getListeningOverview = async (): Promise<LX.Player.ListeningOverview> => {
  if (cachedOverview) return { ...cachedOverview }
  return enqueueStorageOp(async () => {
    if (cachedOverview) return { ...cachedOverview }
    const records = await readAllLogsInternal()
    const overview = computeListeningOverview(records)
    cachedOverview = overview
    cachedSongStatsMap = buildSongStatsCache(records)
    return { ...overview }
  })
}

export const replaceAllListeningLogs = async (
  rawRecords: LX.Player.ListeningLogRecord[]
): Promise<number> => {
  const validRecords = validateListeningLogsForRestore(rawRecords)

  return enqueueStorageOp(async () => {
    const prevIndex = await getListeningLogIndex()
    const prevGen = normalizeGeneration(prevIndex?.generation)
    const prevMonths = Array.isArray(prevIndex?.months) ? prevIndex.months : []
    const nextGen = prevGen + 1

    const byMonth = new Map<string, LX.Player.ListeningLogRecord[]>()
    for (const record of validRecords) {
      const month = getMonthFromDay(record.day)
      const list = byMonth.get(month)
      if (list) list.push(record)
      else byMonth.set(month, [record])
    }

    const nextMonths = [...byMonth.keys()].sort()
    // Copy-on-Write：全部写入全新世代键，绝不覆写当前活跃世代分片；
    // 全部写入完成后再原子切换索引世代，最后异步清理旧世代分片。
    for (const month of nextMonths) {
      const list = byMonth.get(month)!
      list.sort((a, b) => b.playedAt - a.playedAt)
      await saveListeningLogMonth(getMonthShardKey(month, nextGen), list)
    }

    await saveListeningLogIndex({
      version: INDEX_VERSION,
      generation: nextGen,
      months: nextMonths,
      seededFromPlayHistory: true,
    })

    for (const oldMonth of prevMonths) {
      await removeListeningLogMonth(getMonthShardKey(oldMonth, prevGen)).catch(() => {})
    }

    cachedOverview = computeListeningOverview(validRecords)
    cachedSongStatsMap = buildSongStatsCache(validRecords)
    monthlySummaries.clear()
    yearlySummaries.clear()
    dayMemories.clear()
    emitUpdated()
    return validRecords.length
  })
}
