import { createThemeColors } from './utils'

type RGB = number[]

const mix = (color: RGB, base: RGB, amount: number) =>
  color.map((v, i) => Math.round(v * (1 - amount) + base[i] * amount))

const rgb = (color: RGB) => `rgb(${color.join(', ')})`
const alpha = (color: RGB, opacity: number) => `rgba(${color.join(', ')}, ${opacity})`

function luminance(color: RGB) {
  const [r, g, b] = color.map(value => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// 用主色作小字号文字时，按实际底色调整明度，给选中态的浅色遮罩留出对比度。
function readableAccent(seed: RGB, surface: RGB, dark: boolean) {
  const target = dark ? [255, 255, 255] : [0, 0, 0]
  const bg = luminance(surface) + 0.05
  for (let step = 0; step < 32; step++) {
    const color = mix(seed, target, step / 32)
    const fg = luminance(color) + 0.05
    if ((dark ? fg / bg : bg / fg) >= (dark ? 7.4 : 6.5)) return color
  }
  return target
}

const paper = [255, 255, 255]
const slate = [27, 35, 48]

export function wallpaperCard(dark: boolean, mask: number) {
  // 与全局遮罩同色叠加。遮罩越淡，卡片越实，壁纸对底色的贡献不超过约 7%。
  return alpha(dark ? slate : paper, 0.95 - 0.14 * mask / 100)
}

export function buildAccentTheme(hex: string, isDark: boolean): LX.ActiveTheme {
  const value = /^#[\da-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x66ccff
  const seed = [value >> 16, (value >> 8) & 255, value & 255]
  const main = mix(isDark ? [15, 21, 32] : [247, 251, 255], seed, 0.02)
  const card = isDark ? slate : paper
  const text = isDark ? [238, 243, 248] : [24, 30, 38]
  const accent = readableAccent(seed, isDark ? card : main, isDark)
  const primary = rgb(accent)
  const colors = createThemeColors(primary, rgb(text), isDark) as LX.ThemeColors
  return {
    ...colors,
    id: `${isDark ? 'dark' : 'light'}-${hex}`,
    name: hex,
    isDark,
    'c-app-background': rgb(mix(main, seed, 0.035)),
    'c-main-background': rgb(main),
    'c-content-background': rgb(card),
    'c-font': rgb(text),
    'c-font-label': rgb(mix(text, main, isDark ? 0.31 : 0.3)),
    'c-primary-font': primary,
    'c-primary-font-hover': alpha(accent, 0.82),
    'c-primary-font-active': primary,
    'c-primary-background': alpha(accent, isDark ? 0.095 : 0.085),
    'c-primary-background-hover': alpha(accent, 0.12),
    'c-primary-background-active': alpha(accent, 0.12),
    'c-primary-input-background': alpha(text, 0.065),
    'c-button-font': primary,
    'c-button-font-selected': primary,
    'c-button-background': alpha(text, isDark ? 0.065 : 0.045),
    'c-button-background-selected': alpha(accent, 0.14),
    'c-button-background-hover': alpha(accent, 0.1),
    'c-button-background-active': alpha(accent, 0.13),
    'c-list-header-border-bottom': alpha(accent, 0.12),
    'c-border-background': alpha(text, isDark ? 0.11 : 0.085),
    'c-liked': isDark ? '#f87171' : '#ef4444',
    'c-badge-primary': primary,
    'c-badge-secondary': isDark ? '#4fd1c5' : '#38b2ac',
    'c-badge-tertiary': isDark ? '#f6ad55' : '#e6a23c',
    'bg-image-position': 'center',
    'bg-image-size': 'cover',
  }
}
