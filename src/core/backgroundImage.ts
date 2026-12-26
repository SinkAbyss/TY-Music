import { storageDataPrefix } from '@/config/constant'
import { saveDataAtomic } from '@/plugins/storage'
import settingActions from '@/store/setting/action'
import settingState from '@/store/setting/state'
import { existsFile, privateStorageDirectoryPath, unlink } from '@/utils/fs'

const backgroundDir = privateStorageDirectoryPath + '/backgrounds/'
const filePath = (uri: string) => uri.replace(/^file:\/\//, '')

export async function replaceBackgroundImage(forPlayer: boolean, uri: string) {
  const { setting } = settingState
  const previous = setting[forPlayer ? 'theme.playerBgPicPath' : 'theme.customBgPicPath']
  const playerMode = setting['theme.playerBackground']
  const change: Partial<LX.AppSetting> = forPlayer
    ? {
        'theme.playerBgPicPath': uri,
        'theme.playerBackground': uri ? 'custom' : playerMode === 'custom' ? 'followUi' : playerMode,
      }
    : { 'theme.customBgPicPath': uri, 'theme.background': uri ? 'custom' : 'default' }

  // 先更新内存，让其他待保存的设置也使用新路径。写入成功后才能清理旧文件。
  settingActions.updateSetting(change)
  try {
    await saveDataAtomic(storageDataPrefix.setting, settingState.setting)
  } catch (error) {
    settingActions.updateSetting(forPlayer
      ? { 'theme.playerBgPicPath': previous, 'theme.playerBackground': setting['theme.playerBackground'] }
      : { 'theme.customBgPicPath': previous, 'theme.background': setting['theme.background'] })
    if (uri) await removeUnusedImage(uri)
    throw error
  }
  await removeUnusedImage(previous)
}

// 旧版升级后两个区域可能引用同一个文件，切换到其他模式也要保留各自的选图。
export async function removeUnusedImage(uri: string) {
  const path = filePath(uri)
  if (!path.startsWith(backgroundDir)) return
  if (!/^bg_[\w-]+\.\w+$/.test(path.slice(backgroundDir.length))) return
  const { setting } = settingState
  if (
    path === filePath(setting['theme.customBgPicPath']) ||
    path === filePath(setting['theme.playerBgPicPath'])
  ) {
    return
  }
  try {
    if (await existsFile(path)) await unlink(path)
  } catch (error) {
    console.warn('删除旧背景图片失败', error)
  }
}
