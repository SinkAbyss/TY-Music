import {
  normalizeLocalMusicPathsForBackup,
  resolvePortableLocalPath,
} from '@/core/localMusic'
import defaultSetting from '@/config/defaultSetting'
import migrateSetting, { normalizeSurfaceSettings } from '@/config/migrateSetting'

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
// 保留旧版用户主题的原始色阶，便于升级时找回用户选择的颜色。
const REQUIRED_THEME_COLOR_KEYS = ['c-primary', 'c-850', 'c-450']

export interface NormalizedBackupSettings {
  settings: Partial<LX.AppSetting>
  hasUnmappedContentPaths: boolean
}

// 本地全量备份保留全部设置（含网易云 Cookie、本地音乐库路径与下载路径等），
// 与 WebDAV 云端同步的脱敏过滤解耦，确保卸载重装或清除数据后可恢复完整状态。
export const normalizeBackupSettingsForRestore = (
  raw: unknown,
  userThemes: LX.Theme[] = []
): NormalizedBackupSettings => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { settings: {}, hasUnmappedContentPaths: false }
  }

  const nextSettings: Record<string, unknown> = {}
  let hasUnmappedContentPaths = false

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key) || value === undefined) continue
    if (key === 'localMusic.paths' && typeof value === 'string') {
      const normalized = normalizeLocalMusicPathsForBackup(value)
      nextSettings[key] = normalized.serialized
      if (normalized.hasUnmappedContentPaths) hasUnmappedContentPaths = true
      continue
    }
    if (key === 'download.path' && typeof value === 'string' && value.trim()) {
      const portable = resolvePortableLocalPath(value)
      nextSettings[key] = portable
      if (portable.startsWith('content://')) hasUnmappedContentPaths = true
      continue
    }
    nextSettings[key] = value
  }

  let finalSettings: Record<string, unknown> = nextSettings
  if (nextSettings.version !== defaultSetting.version) {
    finalSettings = migrateSetting(
      { ...nextSettings, version: nextSettings.version ?? defaultSetting.version },
      userThemes
    )
  } else {
    normalizeSurfaceSettings(finalSettings)
  }
  delete finalSettings.version
  for (const key of ['theme.customBgPicPath', 'theme.playerBgPicPath']) {
    if (key in finalSettings && typeof finalSettings[key] !== 'string') {
      throw new Error('备份中的背景图片路径无效，已取消恢复')
    }
  }
  const accent = finalSettings['theme.accentColor']
  if (accent !== undefined && accent !== 'monochrome') {
    if (typeof accent !== 'string' || !/^#[\da-f]{6}$/i.test(accent)) {
      throw new Error('备份中的主题颜色无效，已取消恢复')
    }
    finalSettings['theme.accentColor'] = accent.toUpperCase()
  }

  return {
    settings: finalSettings as Partial<LX.AppSetting>,
    hasUnmappedContentPaths,
  }
}

export const normalizeBackupSearchHistory = (raw: unknown): string[] | null => {
  if (!Array.isArray(raw)) return null
  return [...new Set(raw.filter((item): item is string => typeof item === 'string' && !!item.trim()))]
}

const isStringRecord = (obj: unknown): obj is Record<string, string> => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false
  return Object.values(obj as Record<string, unknown>).every((v) => typeof v === 'string')
}

export const isValidBackupUserTheme = (item: unknown): item is LX.Theme => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false
  const theme = item as Partial<LX.Theme>
  if (typeof theme.id !== 'string' || !theme.id.trim()) return false
  if (typeof theme.name !== 'string' || !theme.name.trim()) return false
  if (typeof theme.isDark !== 'boolean') return false
  if (!theme.config || typeof theme.config !== 'object' || Array.isArray(theme.config)) return false

  const cfg = theme.config as Record<string, unknown>
  if (!isStringRecord(cfg.themeColors)) return false
  if (!isStringRecord(cfg.extInfo)) return false
  const colors = cfg.themeColors
  return REQUIRED_THEME_COLOR_KEYS.every((k) => typeof colors[k] === 'string' && colors[k].length > 0)
}

export const validateBackupUserThemes = (raw: unknown): LX.Theme[] | null => {
  if (raw === undefined || raw === null) return null
  if (!Array.isArray(raw)) {
    throw new Error('备份中的自定义主题格式无效，已取消恢复')
  }
  const valid = raw.filter(isValidBackupUserTheme)
  if (raw.length > 0 && valid.length === 0) {
    throw new Error('备份中的自定义主题数据已损坏，已取消恢复')
  }
  return valid
}

export const validateBackupLists = (raw: unknown): LX.List.ListDataFull | null => {
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('备份中的歌单数据格式无效，已取消恢复')
  }
  const lists = raw as Partial<LX.List.ListDataFull>
  if (!Array.isArray(lists.defaultList) || !Array.isArray(lists.loveList) || !Array.isArray(lists.userList)) {
    throw new Error('备份中的歌单字段缺失或损坏，已取消恢复')
  }
  if (lists.tempList !== undefined && !Array.isArray(lists.tempList)) {
    throw new Error('备份中的临时歌单格式无效，已取消恢复')
  }
  for (const userList of lists.userList) {
    if (!userList || typeof userList !== 'object' || !Array.isArray(userList.list)) {
      throw new Error('备份中的自建歌单数据已损坏，已取消恢复')
    }
  }
  return lists as LX.List.ListDataFull
}

export const validateBackupUserApis = (
  raw: unknown
): LX.ConfigFile.AllDataV3['data']['userApis'] | null => {
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('备份中的自定义音源数据格式无效，已取消恢复')
  }
  const data = raw as Partial<LX.ConfigFile.AllDataV3['data']['userApis']>
  if (
    !Array.isArray(data.list) ||
    !data.scripts ||
    typeof data.scripts !== 'object' ||
    Array.isArray(data.scripts)
  ) {
    throw new Error('备份中的自定义音源脚本数据不完整，已取消恢复')
  }
  return data as LX.ConfigFile.AllDataV3['data']['userApis']
}

const upgradeLocalMusicItem = (musicInfo: LX.Music.MusicInfo): LX.Music.MusicInfo => {
  if (!musicInfo || musicInfo.source !== 'local') return musicInfo
  const meta = musicInfo.meta as Partial<LX.Music.MusicInfoLocal['meta']> & { oneDrive?: boolean }
  if (!meta || meta.oneDrive || typeof meta.filePath !== 'string') return musicInfo
  const portablePath = resolvePortableLocalPath(meta.filePath)
  if (!portablePath || portablePath === meta.filePath) return musicInfo
  const nextId =
    musicInfo.id === meta.filePath ? portablePath : resolvePortableLocalPath(String(musicInfo.id))
  return {
    ...musicInfo,
    id: nextId || portablePath,
    meta: {
      ...musicInfo.meta,
      filePath: portablePath,
      songId: meta.songId === meta.filePath ? portablePath : meta.songId,
    },
  } as LX.Music.MusicInfoLocal
}

export const upgradeRestoredListsLocalPaths = (
  lists: LX.List.ListDataFull
): LX.List.ListDataFull => {
  const result: LX.List.ListDataFull = {
    defaultList: lists.defaultList.map(upgradeLocalMusicItem),
    loveList: lists.loveList.map(upgradeLocalMusicItem),
    userList: lists.userList.map((list) => ({
      ...list,
      list: list.list.map(upgradeLocalMusicItem),
    })),
  } as LX.List.ListDataFull
  if (Array.isArray(lists.tempList)) {
    result.tempList = lists.tempList.map(upgradeLocalMusicItem)
  }
  return result
}

export const upgradeRestoredPlayHistoryLocalPaths = (
  history: LX.Player.PlayHistoryItem[]
): LX.Player.PlayHistoryItem[] => {
  return history.map((item) => {
    if (!item?.musicInfo) return item
    const upgraded = upgradeLocalMusicItem(item.musicInfo)
    return upgraded === item.musicInfo ? item : { ...item, musicInfo: upgraded }
  })
}

// 本机全量备份保留下载任务的原始归属标记（绝不将远端同步记录改成本机任务，防止误删本机同路径文件），
// 将进行中/等待中的任务安全暂停，并同步转换本机任务的主存储 SAF 文件路径。
export const normalizeLocalBackupDownloadTasks = (
  tasks: LX.Download.DownloadTask[]
): LX.Download.DownloadTask[] => {
  return tasks
    .filter(
      (task): task is LX.Download.DownloadTask =>
        !!task && typeof task === 'object' && !!task.id && !!task.musicInfo
    )
    .map((task) => {
      const isRemoteSynced = Boolean(task.isRemoteSynced)
      const nextStatus: LX.Download.DownloadTask['status'] =
        task.status === 'downloading' || task.status === 'waiting' ? 'paused' : task.status
      const nextFilePath =
        !isRemoteSynced && typeof task.filePath === 'string' && task.filePath.trim()
          ? resolvePortableLocalPath(task.filePath)
          : task.filePath
      return {
        ...task,
        status: nextStatus,
        isRemoteSynced,
        filePath: nextFilePath,
        musicInfo: isRemoteSynced ? task.musicInfo : upgradeLocalMusicItem(task.musicInfo),
        progress: {
          ...task.progress,
          speed: nextStatus === 'completed' ? '' : task.progress?.speed ?? '',
        },
      }
    })
}
