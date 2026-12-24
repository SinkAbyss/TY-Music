import { getUserTheme, saveUserTheme } from '@/utils/data'
import themes from '@/theme/themes/themes'
import settingState from '@/store/setting/state'
import themeState from '@/store/theme/state'
import { isUrl } from '@/utils'
import { privateStorageDirectoryPath } from '@/utils/fs'
import { type ImageSourcePropType } from 'react-native'

export const BG_IMAGES = {
  'china_ink.jpg': require('./images/china_ink.jpg') as ImageSourcePropType,
  'jqbg.jpg': require('./images/jqbg.jpg') as ImageSourcePropType,
  'landingMoon.png': require('./images/landingMoon2.png') as ImageSourcePropType,
  'myzcbg.jpg': require('./images/myzcbg.jpg') as ImageSourcePropType,
  'xnkl.png': require('./images/xnkl.png') as ImageSourcePropType,
} as const

let userThemes: LX.Theme[]
export const getAllThemes = async () => {
  userThemes ??= await getUserTheme()
  return {
    themes,
    userThemes,
    dataPath: privateStorageDirectoryPath + '/theme_images',
  }
}

export const saveTheme = async (theme: LX.Theme) => {
  const targetTheme = userThemes.find((t) => t.id === theme.id)
  if (targetTheme) Object.assign(targetTheme, theme)
  else userThemes.push(theme)
  await saveUserTheme(userThemes)
}

export const removeTheme = async (id: string) => {
  const index = userThemes.findIndex((t) => t.id === id)
  if (index < 0) return
  userThemes.splice(index, 1)
  await saveUserTheme(userThemes)
}

export const replaceUserThemes = async (nextThemes: LX.Theme[]) => {
  userThemes = [...nextThemes]
  await saveUserTheme(userThemes)
}

export type LocalTheme = (typeof themes)[number]
type ColorsKey = keyof LX.Theme['config']['themeColors']
type ExtInfoKey = keyof LX.Theme['config']['extInfo']
const varColorRxp = /^var\((.+)\)$/
export const buildActiveThemeColors = (theme: LX.Theme): LX.ActiveTheme => {
  let bgImg: ImageSourcePropType | undefined
  if (theme.isCustom) {
    if (theme.config.extInfo['bg-image']) {
      theme.config.extInfo['bg-image'] = isUrl(theme.config.extInfo['bg-image'])
        ? theme.config.extInfo['bg-image']
        : `${privateStorageDirectoryPath}/theme_images/${theme.config.extInfo['bg-image']}`
    }
  } else {
    const extInfo = (theme as LocalTheme).config.extInfo
    if (extInfo['bg-image']) {
      bgImg = BG_IMAGES[extInfo['bg-image']]
    }
  }

  theme.config.extInfo = { ...theme.config.extInfo }

  for (const [k, v] of Object.entries(theme.config.extInfo) as Array<
    [ExtInfoKey, LX.Theme['config']['extInfo'][ExtInfoKey]]
  >) {
    if (!v.startsWith('var(')) continue
    theme.config.extInfo[k] = theme.config.themeColors[v.replace(varColorRxp, '$1') as ColorsKey]
  }

  const activeTheme: LX.ActiveTheme = {
    id: theme.id,
    name: theme.name,
    isDark: theme.isDark,
    ...theme.config.themeColors,
    ...theme.config.extInfo,
    'c-font': theme.config.themeColors['c-850'],
    'c-font-label': theme.config.themeColors['c-450'],
    'c-primary-font': theme.config.themeColors['c-primary'],
    'c-primary-font-hover': theme.config.themeColors['c-primary-alpha-300'],
    'c-primary-font-active': theme.config.themeColors['c-primary-dark-100-alpha-200'],
    'c-primary-background': theme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-primary-background-hover': theme.config.themeColors['c-primary-light-300-alpha-800'],
    'c-primary-background-active': theme.config.themeColors['c-primary-light-100-alpha-800'],
    'c-primary-input-background': theme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-button-font': theme.config.themeColors['c-primary-alpha-100'],
    'c-button-font-selected': theme.config.themeColors['c-primary-dark-100-alpha-100'],
    'c-button-background': theme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-button-background-selected': theme.config.themeColors['c-primary-alpha-600'],
    'c-button-background-hover': theme.config.themeColors['c-primary-light-300-alpha-600'],
    'c-button-background-active': theme.config.themeColors['c-primary-light-100-alpha-600'],
    'c-list-header-border-bottom': theme.config.themeColors['c-primary-alpha-900'],
    'c-content-background': theme.config.themeColors['c-primary-light-1000'],
    'c-border-background': theme.config.themeColors['c-primary-light-100-alpha-700'],
    'c-liked': theme.config.extInfo['c-liked']!,
    'bg-image': bgImg,
  };

  // 极简暗色主题强化可读性与克制的卡片分层（保留天依蓝等主题主色高亮）
  if (theme.isDark) {
    activeTheme['c-primary-font-active'] = theme.id === 'tianyi_dark' ? theme.config.themeColors['c-primary'] : activeTheme['c-000']
    if (theme.id === 'tianyi_dark') {
      activeTheme['c-content-background'] = 'rgb(20, 24, 32)'
      activeTheme['c-button-background'] = 'rgba(255, 255, 255, 0.06)'
      activeTheme['c-border-background'] = 'rgba(255, 255, 255, 0.09)'
      activeTheme['c-primary-background'] = 'rgba(102, 204, 255, 0.14)'
      activeTheme['c-primary-background-hover'] = 'rgba(102, 204, 255, 0.16)'
      activeTheme['c-primary-background-active'] = 'rgba(102, 204, 255, 0.22)'
      activeTheme['c-primary-input-background'] = 'rgba(255, 255, 255, 0.07)'
      activeTheme['c-font'] = 'rgb(238, 243, 248)'
      activeTheme['c-font-label'] = 'rgb(148, 163, 184)'
    }
  } else if (theme.id === 'tianyi_light') {
    activeTheme['c-content-background'] = 'rgb(255, 255, 255)'
    activeTheme['c-button-background'] = 'rgba(15, 23, 42, 0.045)'
    activeTheme['c-border-background'] = 'rgba(15, 23, 42, 0.08)'
    activeTheme['c-primary-background'] = 'rgba(56, 168, 232, 0.11)'
    activeTheme['c-primary-background-hover'] = 'rgba(56, 168, 232, 0.12)'
    activeTheme['c-primary-background-active'] = 'rgba(56, 168, 232, 0.18)'
    activeTheme['c-primary-input-background'] = 'rgba(15, 23, 42, 0.05)'
    activeTheme['c-font'] = 'rgb(24, 30, 38)'
    activeTheme['c-font-label'] = 'rgb(100, 116, 139)'
  }

  return activeTheme as const;
}

// const copyTheme = (theme: LX.Theme): LX.Theme => {
//   return {
//     ...theme,
//     config: {
//       ...theme.config,
//       extInfo: { ...theme.config.extInfo },
//       themeColors: { ...theme.config.themeColors },
//     },
//   }
// }
// type IDS = LocalTheme['id']
export const getTheme = async () => {
  // fs.promises.readdir()
  const shouldUseDarkColors = themeState.shouldUseDarkColors
  // let themeId = settingState.setting['theme.id'] == 'auto'
  //   ? shouldUseDarkColors
  //     ? settingState.setting['theme.darkId']
  //     : settingState.setting['theme.lightId']
  //   // : 'china_ink'
  //   : settingState.setting['theme.id']
  const darkThemeId = settingState.setting['theme.darkId'] || 'tianyi_dark'
  let themeId =
    settingState.setting['common.isAutoTheme'] && shouldUseDarkColors
      ? darkThemeId
      : settingState.setting['theme.id']
  let theme: LocalTheme | LX.Theme | undefined = themes.find((theme) => theme.id == themeId)
  if (!theme) {
    userThemes = await getUserTheme()
    theme = userThemes.find((theme) => theme.id == themeId)
    if (!theme) {
      themeId =
        (settingState.setting['theme.id'] == 'auto' || settingState.setting['common.isAutoTheme']) && shouldUseDarkColors
          ? 'tianyi_dark'
          : 'tianyi_light'
      theme = themes.find((theme) => theme.id == themeId) as LX.Theme
    }
  }

  return theme
}
