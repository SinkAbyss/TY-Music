import { Image } from 'react-native'
import { LIST_IDS, storageDataPrefix } from '@/config/constant'
import {
  createList,
  getListMusics,
  overwriteList,
  overwriteListFull,
  overwriteListMusics,
} from '@/core/list'
import { setLanguage as applyLanguage } from '@/lang/i18n'
import { setApiSource } from '@/core/apiSource'
import { getAllDataForSync } from '@/core/sync/syncHelpers'
import {
  normalizeBackupSearchHistory,
  normalizeBackupSettingsForRestore,
  normalizeLocalBackupDownloadTasks,
  upgradeRestoredListsLocalPaths,
  upgradeRestoredPlayHistoryLocalPaths,
  validateBackupLists,
  validateBackupUserApis,
  validateBackupUserThemes,
} from '@/core/backupData'
import { overwriteUserApis } from '@/core/userApi'
import {
  getAllListeningLogs,
  importLegacyPlayHistoryToListeningLogs,
  replaceAllListeningLogs,
  validateListeningLogsForRestore,
} from '@/core/player/listeningLog'
import { overwirteDislikeInfo } from '@/core/dislikeList'
import { clearLocalMusicCache } from '@/core/localMusicCache'
import { normalizeLocalMusicPathsForBackup, resolvePortableLocalPath } from '@/core/localMusic'
import { removeUnusedImage } from '@/core/backgroundImage'
import { hideDesktopLyric, showDesktopLyric } from '@/core/desktopLyric'
import { reloadWyAccount } from '@/core/wyAccount'
import { setWyCookie } from '@/core/wySession'
import { saveDataAtomic } from '@/plugins/storage'
import { filterMusicList, fixNewMusicInfoQuality, toNewMusicInfo } from '@/utils'
import {
  existsFile,
  mkdir,
  privateStorageDirectoryPath,
  readFile,
  stat,
  unlink,
  writeFile,
} from '@/utils/fs'
import {
  getDislikeListRules,
  getFontSize,
  getSearchHistory,
  getUserTheme,
  saveUserTheme,
  saveFontSize,
  savePlayHistory,
  saveSearchHistoryAtomic,
} from '@/utils/data'
import { saveDownloadTasks } from '@/utils/data/download'
import { log } from '@/utils/log'
import { confirmDialog, handleReadFile, handleSaveFile, showImportTip, toast } from '@/utils/tools'
import commonActions from '@/store/common/action'
import listState from '@/store/list/state'
import downloadState from '@/store/download/state'
import searchActions from '@/store/search/action'
import settingActions from '@/store/setting/action'
import settingState from '@/store/setting/state'

const BG_PIC_DIR = `${privateStorageDirectoryPath}/backgrounds`
const MAX_BACKUP_BG_BYTES = 10 * 1024 * 1024
const SAFE_BG_EXT_RXP = /^(jpg|jpeg|png|webp)$/i

const readCustomBgForBackup = async (
  rawPath?: string
): Promise<{ pic?: { ext: string; base64: string }; skippedReason?: string }> => {
  if (!rawPath) return {}
  const fsPath = rawPath.startsWith('file://') ? rawPath.slice('file://'.length) : rawPath
  try {
    if (!(await existsFile(fsPath))) return { skippedReason: '背景图片文件不存在，未打包进备份' }
    const info = await stat(fsPath)
    if (!info || info.size <= 0) return { skippedReason: '背景图片不可读，未打包进备份' }
    if (info.size > MAX_BACKUP_BG_BYTES) {
      return { skippedReason: '自定义背景图超过 10MB，未打包进备份' }
    }
    const rawExt = fsPath.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg'
    const ext = SAFE_BG_EXT_RXP.test(rawExt) ? rawExt : 'jpg'
    const base64 = await readFile(fsPath, 'base64')
    if (!base64) return { skippedReason: '背景图片读取为空，未打包进备份' }
    return { pic: { ext, base64 } }
  } catch {
    return { skippedReason: '背景图片读取失败，未打包进备份' }
  }
}

const stageCustomBgFromBackup = async (
  customBgPic: LX.ConfigFile.AllDataV3['data']['customBgPic'],
  slot: 'app' | 'player'
): Promise<{ uri: string; fsPath: string } | null> => {
  if (!customBgPic || typeof customBgPic.base64 !== 'string' || !customBgPic.base64) return null
  const ext =
    typeof customBgPic.ext === 'string' && SAFE_BG_EXT_RXP.test(customBgPic.ext)
      ? customBgPic.ext.toLowerCase()
      : 'jpg'
  await mkdir(BG_PIC_DIR)
  const nextFsPath = `${BG_PIC_DIR}/bg_restored_${slot}_${Date.now()}.${ext}`
  const uri = `file://${nextFsPath}`
  try {
    await writeFile(nextFsPath, customBgPic.base64, 'base64')
    // 在覆盖原设置前先用界面同一套图片加载器验证备份中的图片。
    await new Promise<void>((resolve, reject) => {
      Image.getSize(uri, () => resolve(), reject)
    })
    return { uri, fsPath: nextFsPath }
  } catch (error) {
    await unlink(nextFsPath).catch(() => {})
    throw error
  }
}

const getAllLists = async () => {
  const lists = []
  lists.push(
    await getListMusics(listState.defaultList.id).then((musics) => ({
      ...listState.defaultList,
      list: musics,
    }))
  )
  lists.push(
    await getListMusics(listState.loveList.id).then((musics) => ({
      ...listState.loveList,
      list: musics,
    }))
  )

  for await (const list of listState.userList) {
    lists.push(await getListMusics(list.id).then((musics) => ({ ...list, list: musics })))
  }

  return lists
}
const importOldListData = async (lists: any[]) => {
  const allLists = await getAllLists()
  for (const list of lists) {
    try {
      const targetList = allLists.find((l) => l.id == list.id)
      if (targetList) {
        targetList.list = filterMusicList((list.list as any[]).map((m) => toNewMusicInfo(m)))
      } else {
        const listInfo = {
          name: list.name,
          id: list.id,
          list: filterMusicList((list.list as any[]).map((m) => toNewMusicInfo(m))),
          source: list.source,
          sourceListId: list.sourceListId,
          locationUpdateTime: list.locationUpdateTime ?? null,
        }
        allLists.push(listInfo as LX.List.UserListInfoFull)
      }
    } catch (err) {
      console.log(err)
    }
  }
  const defaultList = allLists.shift()!.list
  const loveList = allLists.shift()!.list
  await overwriteListFull({
    defaultList,
    loveList,
    userList: allLists as LX.List.UserListInfoFull[],
  })
}
const importNewListData = async (
  lists: Array<
    LX.List.MyDefaultListInfoFull | LX.List.MyLoveListInfoFull | LX.List.UserListInfoFull
  >
) => {
  const allLists = await getAllLists()
  for (const list of lists) {
    try {
      const targetList = allLists.find((l) => l.id == list.id)
      if (targetList) {
        targetList.list = filterMusicList(list.list).map((m) => fixNewMusicInfoQuality(m))
      } else {
        const data = {
          name: list.name,
          id: list.id,
          list: filterMusicList(list.list).map((m) => fixNewMusicInfoQuality(m)),
          source: (list as LX.List.UserListInfoFull).source,
          sourceListId: (list as LX.List.UserListInfoFull).sourceListId,
          locationUpdateTime: (list as LX.List.UserListInfoFull).locationUpdateTime ?? null,
        }
        allLists.push(data as LX.List.UserListInfoFull)
      }
    } catch (err) {
      console.log(err)
    }
  }
  const defaultList = allLists.shift()!.list
  const loveList = allLists.shift()!.list
  await overwriteListFull({
    defaultList,
    loveList,
    userList: allLists as LX.List.UserListInfoFull[],
  })
}

/**
 * 导入单个列表
 * @param listData
 * @param position
 * @returns
 */
export const handleImportListPart = async (
  listData: LX.ConfigFile.MyListInfoPart['data'],
  position: number = listState.userList.length
) => {
  const targetList = listState.allList.find((l) => l.id === listData.id)
  if (targetList) {
    const confirm = await confirmDialog({
      message: global.i18n.t('list_import_part_confirm', {
        importName: listData.name,
        localName: targetList.name,
      }),
      cancelButtonText: global.i18n.t('list_import_part_button_cancel'),
      confirmButtonText: global.i18n.t('list_import_part_button_confirm'),
      bgClose: false,
    })
    if (confirm) {
      listData.name = targetList.name
      void overwriteList(listData)
        .then(() => {
          toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
        })
        .catch((err) => {
          log.error(err)
          toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
        })
      return
    }
    listData.id += `__${Date.now()}`
  }
  const userList = listData as LX.List.UserListInfoFull
  void createList({
    name: userList.name,
    id: userList.id,
    list: userList.list,
    source: userList.source,
    sourceListId: userList.sourceListId,
    position: Math.max(position, -1),
  })
    .then(() => {
      toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
    })
    .catch((err) => {
      log.error(err)
      toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
    })
}

const showConfirm = async () => {
  return confirmDialog({
    message: global.i18n.t('list_import_part_confirm_tip'),
    cancelButtonText: global.i18n.t('dialog_cancel'),
    confirmButtonText: global.i18n.t('confirm_button_text'),
    bgClose: false,
  })
}

const importBackupData = async (data: LX.ConfigFile.AllDataV3['data']) => {
  if (!(await showConfirm())) return true

  // 写入任何本机数据前先完成全部结构校验，避免损坏备份半途覆写本机数据。
  if (Array.isArray(data.listeningLogs)) {
    validateListeningLogsForRestore(data.listeningLogs)
  }
  const userThemes = validateBackupUserThemes(data.userThemes)
  const validLists = validateBackupLists(data.lists)
  const validUserApis = validateBackupUserApis(data.userApis)

  const normalizedSettingsResult = data.settings
    ? normalizeBackupSettingsForRestore(data.settings, userThemes ?? [])
    : { settings: {} as Partial<LX.AppSetting>, hasUnmappedContentPaths: false }
  const nextSettings: Partial<LX.AppSetting> = { ...normalizedSettingsResult.settings }

  const appKey = 'theme.customBgPicPath'
  const playerKey = 'theme.playerBgPicPath'
  const previousImages = new Set([settingState.setting[appKey], settingState.setting[playerKey]])
  const sharedImage = !!nextSettings[appKey] && nextSettings[appKey] === nextSettings[playerKey]
  const stagedPaths: string[] = []
  const restoreImage = async (
    key: typeof appKey | typeof playerKey,
    image: typeof data.customBgPic
  ) => {
    const staged = await stageCustomBgFromBackup(image, key === appKey ? 'app' : 'player')
    if (staged) {
      stagedPaths.push(staged.fsPath)
      nextSettings[key] = staged.uri
      return true
    }
    const uri = nextSettings[key]
    return !!uri && existsFile(uri.replace(/^file:\/\//, '')).catch(() => false)
  }

  try {
    const appReady = await restoreImage(appKey, data.customBgPic)
    // 旧备份只有一张图。两处共享时只恢复一次，避免重复解码和写盘。
    const reuseAppImage = sharedImage && !data.playerBgPic
    if (reuseAppImage) nextSettings[playerKey] = nextSettings[appKey]
    const playerReady = reuseAppImage ? appReady : await restoreImage(playerKey, data.playerBgPic)
    // 只处理将要启用的缺失壁纸，旧模式迁移后保留未启用的选图路径。
    if (nextSettings['theme.background'] === 'custom' && !appReady) {
      nextSettings[appKey] = ''
      nextSettings['theme.background'] = 'default'
    }
    if (nextSettings['theme.playerBackground'] === 'custom' && !playerReady) {
      nextSettings[playerKey] = ''
      nextSettings['theme.playerBackground'] = 'followUi'
    }

    if (validLists) {
      await overwriteListFull(upgradeRestoredListsLocalPaths(validLists))
    }

    if (Array.isArray(data.playHistory)) {
      await savePlayHistory(upgradeRestoredPlayHistoryLocalPaths(data.playHistory))
      global.app_event.playHistoryUpdated()
    }

    if (Array.isArray(data.listeningLogs)) {
      await replaceAllListeningLogs(data.listeningLogs)
    } else if (Array.isArray(data.playHistory)) {
      await importLegacyPlayHistoryToListeningLogs(data.playHistory)
    }

    if (Array.isArray(data.downloadTasks)) {
      const tasks = normalizeLocalBackupDownloadTasks(data.downloadTasks)
      downloadState.tasks = tasks
      await saveDownloadTasks(tasks)
      global.app_event.download_list_changed()
    }

    if (userThemes) {
      await saveUserTheme(userThemes)
    }

    if (typeof data.fontSize === 'number' && Number.isFinite(data.fontSize) && data.fontSize > 0) {
      await saveFontSize(data.fontSize)
      commonActions.setFontSize(data.fontSize)
    }

    if (typeof data.dislikeRules === 'string') {
      await overwirteDislikeInfo(data.dislikeRules)
    }

    const searchHistory = normalizeBackupSearchHistory(data.searchHistory)
    if (searchHistory) {
      await saveSearchHistoryAtomic(searchHistory)
      searchActions.setHistoryWord(searchHistory)
    }

    if (validUserApis) await overwriteUserApis(validUserApis)

    const prevCookie = settingState.setting['common.wy_cookie']
    const prevLocalPaths = settingState.setting['localMusic.paths']
    const prevDownloadPath = settingState.setting['download.path']
    const hasSettings = Object.keys(nextSettings).length > 0

    if (hasSettings) {
      const nextCookie =
        'common.wy_cookie' in nextSettings
          ? String(nextSettings['common.wy_cookie'] ?? '')
          : undefined
      const settingsToPersist = { ...nextSettings }
      delete settingsToPersist['common.wy_cookie']

      const lyricChanged = (Object.keys(settingsToPersist) as Array<keyof LX.AppSetting>).some(
        key => key.startsWith('desktopLyric.') && settingsToPersist[key] !== settingState.setting[key]
      )
      if (Object.keys(settingsToPersist).length > 0) {
        settingActions.updateSetting(settingsToPersist)
      }

      // 导入不经过歌词设置页。窗口同步失败不能中断备份写入。
      if (lyricChanged) {
        if (settingState.setting['desktopLyric.enable']) {
          try {
            await showDesktopLyric()
          } catch (error: any) {
            if (error?.code === 'OVERLAY_PERMISSION') {
              settingActions.updateSetting({ 'desktopLyric.enable': false })
              toast(global.i18n.t('setting_lyric_desktop_permission_missing'), 'long')
            } else log.error('恢复悬浮歌词显示失败', error)
          }
        }
        if (!settingState.setting['desktopLyric.enable']) {
          await hideDesktopLyric().catch(error => log.error('关闭悬浮歌词失败', error))
        }
      }

      if (nextCookie !== undefined) {
        await setWyCookie(nextCookie).catch(() => {})
      }

      // 单次原子落盘，避免恢复后立即重启丢失设置。
      await saveDataAtomic(storageDataPrefix.setting, settingState.setting)
      stagedPaths.length = 0
      for (const uri of previousImages) await removeUnusedImage(uri)

      if (nextSettings['common.langId']) {
        const langId = nextSettings['common.langId']
        global.state_event.languageChanged(langId)
        requestAnimationFrame(() => {
          applyLanguage(langId)
        })
      }

      if (
        nextSettings['localMusic.paths'] !== prevLocalPaths ||
        nextSettings['download.path'] !== prevDownloadPath
      ) {
        await clearLocalMusicCache()
      }

      // nextCookie 与 prevCookie 不同时，setWyCookie 已通过 configUpdated 触发 reloadWyAccount；
      // 仅在凭据文本未变时主动补刷一次，避免恢复后重复请求账号接口。
      if (nextCookie !== undefined && nextCookie === prevCookie) {
        void reloadWyAccount(settingState.setting['common.wy_cookie'] || '')
      }
    }

    if (validUserApis || (hasSettings && 'common.apiSource' in nextSettings)) {
      const activeApiSource = settingState.setting['common.apiSource']
      if (typeof activeApiSource === 'string') {
        setApiSource(activeApiSource)
      }
    }

    if (normalizedSettingsResult.hasUnmappedContentPaths) {
      toast('恢复完成；部分外置系统授权目录需在「音乐库」重新授权后扫描', 'long')
      return true
    }
  } catch (err) {
    // 落盘失败时，已生效的内存设置可能仍在使用新图。
    for (const path of stagedPaths) await removeUnusedImage(path)
    throw err
  }
}

const importPlayList = async (path: string) => {
  let configData: any
  try {
    configData = await handleReadFile(path)
  } catch (error: any) {
    log.error(error.stack)
    throw error
  }

  switch (configData.type) {
    case 'defautlList': // 兼容0.6.2及以前版本的列表数据
      if (!(await showConfirm())) return true
      await overwriteListMusics(
        LIST_IDS.DEFAULT,
        filterMusicList(
          (configData.data as LX.List.MyDefaultListInfoFull).list.map((m) => toNewMusicInfo(m))
        )
      )
      break
    case 'playList':
      if (!(await showConfirm())) return true
      await importOldListData(configData.data)
      break
    case 'playList_v2':
      if (!(await showConfirm())) return true
      await importNewListData(configData.data)
      break
    case 'allData':
      // 兼容0.6.2及以前版本的列表数据
      if (!(await showConfirm())) return true
      if (configData.defaultList)
        await overwriteListMusics(
          LIST_IDS.DEFAULT,
          filterMusicList(
            (configData.defaultList as LX.List.MyDefaultListInfoFull).list.map((m) =>
              toNewMusicInfo(m)
            )
          )
        )
      else await importOldListData(configData.playList)
      break
    case 'allData_v2':
      if (!(await showConfirm())) return true
      await importNewListData(configData.playList)
      break
    case 'allData_v3':
      return importBackupData(configData.data as LX.ConfigFile.AllDataV3['data'])
    case 'playListPart':
      configData.data.list = filterMusicList(
        (configData.data as LX.ConfigFile.MyListInfoPart['data']).list.map((m) => toNewMusicInfo(m))
      )

      void handleImportListPart(configData.data)
      return true
    case 'playListPart_v2':
      configData.data.list = filterMusicList(
        (configData.data as LX.ConfigFile.MyListInfoPart['data']).list
      ).map((m) => fixNewMusicInfoQuality(m))

      void handleImportListPart(configData.data)
      return true

    default:
      showImportTip(configData.type)
  }
}

export const handleImportList = (path: string) => {
  console.log(path)
  toast(global.i18n.t('setting_backup_part_import_list_tip_unzip'))
  void importPlayList(path)
    .then((skipTip) => {
      if (skipTip) return
      toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
    })
    .catch((err) => {
      log.error(err)
      toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
    })
}

const exportAllList = async (path: string): Promise<string | undefined> => {
  const fullSettings: Partial<LX.AppSetting> = { ...settingState.setting }
  const appPath = fullSettings['theme.customBgPicPath']
  const playerPath = fullSettings['theme.playerBgPicPath']
  const [syncData, listeningLogs, userThemes, fontSize, dislikeRules, searchHistory, bgResult, playerBg] =
    await Promise.all([
      getAllDataForSync(),
      getAllListeningLogs(),
      getUserTheme(),
      getFontSize(),
      getDislikeListRules(),
      getSearchHistory(),
      readCustomBgForBackup(appPath),
      readCustomBgForBackup(playerPath === appPath ? undefined : playerPath),
    ])
  // 本地全量备份导出完整设置（包含网易云 Cookie、本地音乐库路径、下载目录等），不走云端脱敏。
  if (typeof fullSettings['localMusic.paths'] === 'string') {
    fullSettings['localMusic.paths'] = normalizeLocalMusicPathsForBackup(
      fullSettings['localMusic.paths']
    ).serialized
  }
  if (typeof fullSettings['download.path'] === 'string' && fullSettings['download.path'].trim()) {
    fullSettings['download.path'] = resolvePortableLocalPath(fullSettings['download.path'])
  }
  const data: LX.ConfigFile.AllDataV3 = JSON.parse(
    JSON.stringify({
      type: 'allData_v3',
      data: {
        ...syncData,
        downloadTasks: normalizeLocalBackupDownloadTasks(downloadState.tasks),
        settings: fullSettings,
        listeningLogs,
        userThemes,
        fontSize,
        dislikeRules,
        searchHistory,
        ...(bgResult.pic ? { customBgPic: bgResult.pic } : {}),
        ...(playerBg.pic ? { playerBgPic: playerBg.pic } : {}),
      },
    })
  )

  try {
    await handleSaveFile(path + '/lx_backup.lxmc', data)
    return bgResult.skippedReason || playerBg.skippedReason
  } catch (error: any) {
    log.error(error.stack)
    throw error
  }
}
export const handleExportList = (path: string) => {
  toast(global.i18n.t('setting_backup_part_export_list_tip_zip'))
  void exportAllList(path)
    .then((warning) => {
      if (warning) {
        toast(`${global.i18n.t('setting_backup_part_export_list_tip_success')}（${warning}）`, 'long')
      } else {
        toast(global.i18n.t('setting_backup_part_export_list_tip_success'))
      }
    })
    .catch((err: any) => {
      log.error(err.message)
      toast(
        global.i18n.t('setting_backup_part_export_list_tip_failed') + ': ' + (err.message as string)
      )
    })
}
