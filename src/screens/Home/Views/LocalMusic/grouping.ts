import { type LocalMusicEntry } from '@/core/localMusic'

export type LocalViewMode = 'songs' | 'albums' | 'artists' | 'folders'

export interface LocalGroup {
  key: string
  title: string
  subtitle: string
  count: number
  pic?: string
  entries: LocalMusicEntry[]
}

function decodeLocalPath(filePath: string) {
  let normalized = filePath
  if (normalized.startsWith('content://')) {
    try {
      normalized = decodeURIComponent(normalized)
    } catch {
      // keep raw URI when malformed
    }
  }
  return normalized
}

export function localFileName(filePath: string) {
  const path = decodeLocalPath(filePath)
  return path.slice(path.lastIndexOf('/') + 1)
}

export function extractFolderPath(filePath: string): string {
  if (!filePath) return '未知目录'
  const normalized = decodeLocalPath(filePath)
  const slashIdx = normalized.lastIndexOf('/')
  if (slashIdx <= 0) return normalized
  return normalized.slice(0, slashIdx)
}

export function extractFolderLabel(folderPath: string): string {
  if (!folderPath) return '未知目录'
  const cleaned = folderPath.replace(/\/+$/, '')
  const colonIdx = cleaned.lastIndexOf(':')
  const slashIdx = cleaned.lastIndexOf('/')
  const splitIdx = Math.max(colonIdx, slashIdx)
  if (splitIdx >= 0 && splitIdx < cleaned.length - 1) {
    return cleaned.slice(splitIdx + 1)
  }
  return cleaned
}

export function groupLocalEntries(
  entries: readonly LocalMusicEntry[],
  mode: Exclude<LocalViewMode, 'songs'>,
): LocalGroup[] {
  const buckets = new Map<string, LocalGroup>()

  for (const entry of entries) {
    let key = ''
    let title = ''
    let subtitle = ''

    if (mode === 'albums') {
      const album = (entry.musicInfo.meta.albumName || '').trim() || '未知专辑'
      key = `album:${album}`
      title = album
      subtitle = (entry.musicInfo.singer || '').trim() || '未知歌手'
    } else if (mode === 'artists') {
      const artist = (entry.musicInfo.singer || '').trim() || '未知歌手'
      key = `artist:${artist}`
      title = artist
      subtitle = ''
    } else {
      const folderPath = extractFolderPath(entry.musicInfo.meta.filePath)
      key = `folder:${folderPath}`
      title = extractFolderLabel(folderPath)
      subtitle = folderPath
    }

    const existing = buckets.get(key)
    if (existing) {
      existing.entries.push(entry)
      existing.count += 1
      if (!existing.pic && entry.musicInfo.meta.picUrl) {
        existing.pic = entry.musicInfo.meta.picUrl
      }
    } else {
      buckets.set(key, {
        key,
        title,
        subtitle,
        count: 1,
        pic: entry.musicInfo.meta.picUrl || undefined,
        entries: [entry],
      })
    }
  }

  return [...buckets.values()].sort(
    (a, b) => b.count - a.count || a.title.localeCompare(b.title),
  )
}
