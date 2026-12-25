export type PlayDetailShortcutId =
  | 'mode'
  | 'comment'
  | 'queue'
  | 'timer'
  | 'info'
  | 'lyric'
  | 'download'
  | 'add'
  | 'desktop_lyric'

export interface PlayDetailShortcutMeta {
  id: PlayDetailShortcutId
  labelKey:
    | 'play_detail_shortcut_mode'
    | 'play_detail_shortcut_comment'
    | 'play_detail_shortcut_queue'
    | 'play_detail_shortcut_timer'
    | 'play_detail_shortcut_info'
    | 'play_detail_shortcut_lyric'
    | 'play_detail_shortcut_download'
    | 'play_detail_shortcut_add'
    | 'play_detail_shortcut_desktop_lyric'
  icon: string
  onlineOnly?: boolean
}

export const MAX_PLAY_DETAIL_SHORTCUTS = 5

export const DEFAULT_ONLINE_SHORTCUTS: readonly PlayDetailShortcutId[] = [
  'mode',
  'comment',
  'queue',
]

export const DEFAULT_LOCAL_SHORTCUTS: readonly PlayDetailShortcutId[] = [
  'mode',
  'timer',
  'queue',
]

export const PLAY_DETAIL_SHORTCUT_CANDIDATES: readonly PlayDetailShortcutMeta[] = [
  { id: 'mode', labelKey: 'play_detail_shortcut_mode', icon: 'play-mode' },
  { id: 'comment', labelKey: 'play_detail_shortcut_comment', icon: 'comment-bubble', onlineOnly: true },
  { id: 'queue', labelKey: 'play_detail_shortcut_queue', icon: 'queue-list' },
  { id: 'timer', labelKey: 'play_detail_shortcut_timer', icon: 'history-clock' },
  { id: 'info', labelKey: 'play_detail_shortcut_info', icon: 'info-circle' },
  { id: 'lyric', labelKey: 'play_detail_shortcut_lyric', icon: 'lyric-lines' },
  { id: 'download', labelKey: 'play_detail_shortcut_download', icon: 'download-tray', onlineOnly: true },
  { id: 'add', labelKey: 'play_detail_shortcut_add', icon: 'plus-circle' },
  { id: 'desktop_lyric', labelKey: 'play_detail_shortcut_desktop_lyric', icon: 'tab-library' },
] as const

const VALID_ID_SET = new Set<string>(PLAY_DETAIL_SHORTCUT_CANDIDATES.map(item => item.id))
const META_MAP = new Map<PlayDetailShortcutId, PlayDetailShortcutMeta>(
  PLAY_DETAIL_SHORTCUT_CANDIDATES.map(item => [item.id, item]),
)

export function getShortcutMeta(id: PlayDetailShortcutId): PlayDetailShortcutMeta | undefined {
  return META_MAP.get(id)
}

export function parsePlayDetailShortcuts(
  raw: string | null | undefined,
  fallback: readonly PlayDetailShortcutId[] = DEFAULT_ONLINE_SHORTCUTS,
): PlayDetailShortcutId[] {
  if (typeof raw !== 'string' || !raw.trim()) {
    return [...fallback]
  }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...fallback]
    const result: PlayDetailShortcutId[] = []
    const seen = new Set<string>()
    for (const entry of parsed) {
      if (typeof entry !== 'string') continue
      if (!VALID_ID_SET.has(entry) || seen.has(entry)) continue
      seen.add(entry)
      result.push(entry as PlayDetailShortcutId)
      if (result.length >= MAX_PLAY_DETAIL_SHORTCUTS) break
    }
    return result
  } catch {
    return [...fallback]
  }
}

export function serializePlayDetailShortcuts(ids: readonly PlayDetailShortcutId[]): string {
  const clean: PlayDetailShortcutId[] = []
  const seen = new Set<string>()
  for (const id of ids) {
    if (!VALID_ID_SET.has(id) || seen.has(id)) continue
    seen.add(id)
    clean.push(id)
    if (clean.length >= MAX_PLAY_DETAIL_SHORTCUTS) break
  }
  return JSON.stringify(clean)
}

export function togglePlayDetailShortcut(
  current: readonly PlayDetailShortcutId[],
  id: PlayDetailShortcutId,
): PlayDetailShortcutId[] {
  if (!VALID_ID_SET.has(id)) return [...current]
  if (current.includes(id)) {
    return current.filter(item => item !== id)
  }
  if (current.length >= MAX_PLAY_DETAIL_SHORTCUTS) {
    return [...current]
  }
  return [...current, id]
}

export function movePlayDetailShortcut(
  current: readonly PlayDetailShortcutId[],
  index: number,
  direction: -1 | 1,
): PlayDetailShortcutId[] {
  const target = index + direction
  if (index < 0 || index >= current.length || target < 0 || target >= current.length) {
    return [...current]
  }
  const next = [...current]
  const tmp = next[index]
  next[index] = next[target]
  next[target] = tmp
  return next
}

export function resolveVisiblePlayDetailShortcuts(
  ids: readonly PlayDetailShortcutId[],
  options: {
    isLocal: boolean
    isOneDrive: boolean
    downloadEnable: boolean
  },
): PlayDetailShortcutId[] {
  const result: PlayDetailShortcutId[] = []
  const seen = new Set<string>()
  for (const id of ids) {
    if (!VALID_ID_SET.has(id) || seen.has(id)) continue
    const meta = META_MAP.get(id)
    if (!meta) continue
    if (meta.onlineOnly && (options.isLocal || options.isOneDrive)) continue
    if (id === 'download' && !options.downloadEnable) continue
    seen.add(id)
    result.push(id)
    if (result.length >= MAX_PLAY_DETAIL_SHORTCUTS) break
  }
  return result
}
