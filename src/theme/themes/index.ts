import { createThemeColors } from './utils'

type RGB = number[]

const mix = (color: RGB, base: RGB, amount: number) =>
  color.map((v, i) => Math.round(v * (1 - amount) + base[i] * amount))

const rgb = (color: RGB) => `rgb(${color.join(', ')})`
const alpha = (color: RGB, opacity: number) => `rgba(${color.join(', ')}, ${opacity})`

// 控件使用原色。浅底文字在 HSL 中调整亮度，灰阶仍为灰阶。
function lightAccentText(seed: RGB) {
  const [r, g, b] = seed.map(n => n / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (!delta) return seed.map(n => Math.min(n, 104))
  const lightness = (max + min) / 2
  const sector = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  const hue = ((sector + 6) % 6) * 60
  const saturation = delta / (1 - Math.abs(2 * lightness - 1))
  // 黄绿偏亮，天蓝稍向蓝偏移，避免细字在白底上泛青。
  const green = Math.max(0, Math.min(1, (hue - 20) / 35, (195 - hue) / 35))
  const h = hue + Math.max(0, 5 - Math.abs(hue - 200) / 6)
  const l = Math.min(lightness, 0.5 - 0.17 * green)
  const a = Math.min(0.88, saturation) * Math.min(l, 1 - l)
  return [0, 8, 4].map(offset => {
    const k = (offset + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  })
}

const paper = [255, 255, 255]
const ink = [20, 22, 26]
const charcoal = [21, 23, 27]
const slate = [27, 35, 48]

export function wallpaperCard(dark: boolean, mask: number, monochrome: boolean) {
  const card = dark ? (monochrome ? charcoal : [20, 28, 40]) : paper
  return alpha(card, ((dark ? 46 : 68) - 0.12 * mask) / 100)
}

const luminance = (color: RGB) => {
  const [r, g, b] = color.map(v => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function buildAccentTheme(hex: string, isDark: boolean): LX.ActiveTheme {
  const isMonochrome = hex === 'monochrome'
  const value = /^#[\da-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x66ccff
  const seed = isMonochrome ? (isDark ? paper : ink) : [value >> 16, (value >> 8) & 255, value & 255]
  const lum = luminance(seed)
  // 仅对极端近白/近黑防隐形，天依蓝等正常亮色保持原色不发灰。
  const control = !isDark && lum > 0.85
    ? lightAccentText(seed)
    : isDark && lum < 0.06
      ? mix(seed, [255, 255, 255], 0.58)
      : seed
  const main = isMonochrome ? (isDark ? [10, 11, 13] : paper) : mix(isDark ? [15, 21, 32] : [247, 251, 255], control, 0.02)
  const card = isMonochrome ? (isDark ? charcoal : [245, 246, 248]) : isDark ? slate : paper
  const text = isMonochrome ? seed : isDark ? [238, 243, 248] : [24, 30, 38]
  const accent = isMonochrome || isDark ? control : lightAccentText(seed)
  const primary = rgb(accent)
  const colors = createThemeColors(rgb(control), rgb(text), isDark) as LX.ThemeColors
  return {
    ...colors,
    id: `${isDark ? 'dark' : 'light'}-${hex}`,
    name: hex,
    isDark,
    isMonochrome,
    'c-on-primary': isMonochrome ? rgb(isDark ? ink : paper) : rgb(card),
    'c-app-background': isMonochrome ? rgb(main) : rgb(mix(main, control, 0.035)),
    'c-main-background': rgb(main),
    'c-content-background': rgb(card),
    'c-font': rgb(text),
    'c-font-label': rgb(mix(text, main, isDark ? 0.31 : 0.3)),
    'c-primary-font': primary,
    'c-primary-font-hover': alpha(accent, 0.82),
    'c-primary-font-active': primary,
    'c-primary-background': alpha(control, isDark ? 0.1 : 0.13),
    'c-primary-background-hover': alpha(control, 0.16),
    'c-primary-background-active': alpha(control, 0.16),
    'c-primary-input-background': alpha(text, 0.065),
    'c-button-font': primary,
    'c-button-font-selected': primary,
    'c-button-background': alpha(text, isDark ? 0.065 : 0.045),
    'c-button-background-selected': alpha(control, 0.14),
    'c-button-background-hover': alpha(control, 0.1),
    'c-button-background-active': alpha(control, 0.13),
    'c-list-header-border-bottom': alpha(control, 0.16),
    'c-border-background': alpha(text, isDark ? 0.11 : 0.085),
    'c-liked': isMonochrome ? primary : isDark ? '#f87171' : '#ef4444',
    'c-badge-primary': rgb(control),
    'c-badge-secondary': isMonochrome ? primary : isDark ? '#4fd1c5' : '#38b2ac',
    'c-badge-tertiary': isMonochrome ? primary : isDark ? '#f6ad55' : '#e6a23c',
    'bg-image-position': 'center',
    'bg-image-size': 'cover',
  }
}
