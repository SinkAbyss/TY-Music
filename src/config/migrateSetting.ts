import { compareVer } from '@/utils'
import { themeAccent } from '@/theme/themes/presets'
import themes from '@/theme/themes/themes'

export default (setting: any, userThemes: LX.Theme[] = []): Partial<LX.AppSetting> => {
  setting = { ...setting }

  // 迁移 v1 之前的配置
  if (typeof setting.version === 'string' && compareVer(setting.version, '2.0') < 0) {
    setting['player.startupAutoPlay'] = setting.startupAutoPlay
    setting['player.togglePlayMethod'] = setting.player?.togglePlayMethod
    setting['player.isSavePlayTime'] = setting.player?.isSavePlayTime
    setting['player.cacheSize'] = setting.player?.cacheSize
    setting['player.timeoutExit'] = setting.player?.timeoutExit
    setting['player.timeoutExitPlayed'] = setting.player?.timeoutExitPlayed
    setting['player.isHandleAudioFocus'] = setting.player?.isHandleAudioFocus
    setting['player.isShowLyricTranslation'] = setting.player?.isShowLyricTranslation
    setting['player.isShowLyricRoma'] = setting.player?.isShowLyricRoma
    setting['player.isShowNotificationImage'] = setting.player?.isShowNotificationImage
    setting['player.isS2t'] = setting.player?.isS2t
    setting['playDetail.portrait.style.lrcFontSize'] = setting.player?.portrait?.style?.lrcFontSize
    setting['playDetail.landscape.style.lrcFontSize'] =
      setting.player?.landscape?.style?.lrcFontSize
    setting['desktopLyric.enable'] = setting.desktopLyric?.enable
    setting['desktopLyric.isLock'] = setting.desktopLyric?.isLock
    setting['desktopLyric.width'] = setting.desktopLyric?.width
    setting['desktopLyric.maxLineNum'] = setting.desktopLyric?.maxLineNum
    setting['desktopLyric.isSingleLine'] = setting.desktopLyric?.isSingleLine
    setting['desktopLyric.showToggleAnima'] = setting.desktopLyric?.showToggleAnima
    setting['desktopLyric.position.x'] = setting.desktopLyric?.position?.x
    setting['desktopLyric.position.y'] = setting.desktopLyric?.position?.y
    setting['desktopLyric.textPosition.x'] = setting.desktopLyric?.textPosition?.x
    setting['desktopLyric.textPosition.y'] = setting.desktopLyric?.textPosition?.y
    setting['desktopLyric.style.fontSize'] = setting.desktopLyric?.style?.fontSize
    setting['desktopLyric.style.opacity'] = setting.desktopLyric?.style?.opacity
    setting['list.isClickPlayList'] = setting.list?.isClickPlayList
    setting['list.isShowSource'] = setting.list?.isShowSource
    setting['list.isSaveScrollLocation'] = setting.list?.isSaveScrollLocation
    setting['list.addMusicLocationType'] = setting.list?.addMusicLocationType
    setting['common.themeId'] = setting.themeId
    setting['common.isAutoTheme'] = setting.isAutoTheme
    setting['common.langId'] = setting.langId
    setting['common.apiSource'] = setting.apiSource
    setting['common.sourceNameType'] = setting.sourceNameType
    setting['common.shareType'] = setting.shareType
    setting['common.isAgreePact'] = setting.isAgreePact
    setting['sync.enable'] = setting.sync?.enable
    setting['theme.id'] = setting.themeId
  }

  // 2.1：竖屏播放页默认改用静止圆角专辑封面，旧版 2.0 升级时一次性关闭默认唱片旋转。
  if (compareVer((setting.version as string) || '2.0', '2.1') < 0) {
    setting['playDetail.isCoverSpin'] = false
  }

  // 旧版的 theme.id 是日常选色，darkId 是系统入夜时的替代主题。
  if (!setting['theme.mode'] && ('theme.id' in setting || 'common.isAutoTheme' in setting)) {
    const id = setting['theme.id'] === 'auto' ? setting['theme.lightId'] : setting['theme.id']
    const previous = themes.find(theme => theme.id === id) ?? userThemes.find(theme => theme.id === id)
    const auto = setting['common.isAutoTheme'] ?? setting['theme.id'] === 'auto'
    // 旧版在系统为浅色时手动选择深色，只改 theme.id，自动开关仍可能为真。
    setting['theme.mode'] = previous?.isDark ? 'dark' : auto ? 'system' : 'light'
    setting['theme.colorSource'] = 'custom'
    setting['theme.accentColor'] = themeAccent(previous)
  }
  if (!setting['theme.background'] && ('theme.dynamicBg' in setting || 'theme.customBgPicPath' in setting)) {
    const custom = setting['theme.customBgPicPath']
    const dynamic = setting['theme.dynamicBg']
    setting['theme.background'] = custom ? 'custom' : dynamic ? 'cover' : 'default'
    setting['theme.playerBackground'] = custom ? 'custom' : dynamic ? 'flow' : 'theme'
    setting['theme.playerBgPicPath'] = custom || ''
  }
  return setting
}
