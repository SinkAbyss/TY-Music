import themes from './themes'

// 旧版内置主题和用户主题存的是 rgb(a) 字符串，普通自选色保存 #RRGGBB。
export function themeAccent(theme?: LX.Theme): string {
  if (!theme || theme.id === 'tianyi_light' || theme.id === 'tianyi_dark') return '#66CCFF'
  const color = theme.config.themeColors['c-primary']
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.toUpperCase()
  const match = /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/i.exec(color)
  if (!match || match.slice(1).some(value => Number(value) > 255)) return '#66CCFF'
  return '#' + match.slice(1).map(value => Number(value).toString(16).padStart(2, '0')).join('').toUpperCase()
}

const colors = themes
  .filter(theme => !theme.isDark && !theme.config.extInfo['bg-image'])
  .map(themeAccent)

export const ACCENT_PRESETS = [colors[0], 'monochrome', ...colors.slice(1)]
