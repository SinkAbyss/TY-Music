import { useMemo, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View, type GestureResponderEvent } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import Input from '@/components/common/Input'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { buildAccentTheme } from '@/theme/themes'
import ThemePreview from './ThemePreview'

const padHeight = 128
const hexPattern = /^#?[\da-f]{6}$/i
const hueStops = ['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000']

// h、s、v 都在 0–1 之间。输入灰阶时保留色相，便于下一次提高饱和度。
function fromHex(hex: string, hue = 0) {
  const rgb = parseInt(hex.replace(/^#/, ''), 16)
  const [r, g, b] = [rgb >> 16, (rgb >> 8) & 255, rgb & 255].map((n) => n / 255)
  const v = Math.max(r, g, b)
  const delta = v - Math.min(r, g, b)
  if (!delta) return { h: hue, s: 0, v }
  const sector = v === r ? (g - b) / delta : v === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return { h: ((sector + 6) % 6) / 6, s: delta / v, v }
}

function toHex({ h, s, v }: ReturnType<typeof fromHex>) {
  const channel = (offset: number) => {
    const k = (offset + 6 * h) % 6
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
    return Math.round(255 * value).toString(16).padStart(2, '0')
  }
  return '#' + [5, 3, 1].map(channel).join('').toUpperCase()
}

interface Props {
  color: string
  onApply: (color: string) => void
  onCancel: () => void
}

export default function ColorPicker({ color, onApply, onCancel }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const [hsv, setHsv] = useState(() => fromHex(color))
  const [text, setText] = useState(color)
  const width = useRef(0)
  const valid = hexPattern.test(text)
  const hex = toHex(hsv)
  const hue = toHex({ h: hsv.h, s: 1, v: 1 })
  const preview = useMemo(() => buildAccentTheme(hex, theme.isDark), [hex, theme.isDark])

  const editHex = (input: string) => {
    const next = input.trim().toUpperCase()
    setText(next)
    if (hexPattern.test(next)) setHsv(fromHex(next, hsv.h))
  }

  const drag = (isHue: boolean) => (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent
    const x = Math.max(0, Math.min(1, locationX / width.current))
    const y = Math.max(0, Math.min(1, locationY / padHeight))
    const next = isHue ? { ...hsv, h: x } : { ...hsv, s: x, v: 1 - y }
    setHsv(next)
    setText(toHex(next))
    // 在 Android 上声明由色板接管触摸，避免纵向调亮度时外层 ScrollView 滚动。
    return true
  }

  const pick = drag(false)
  const pickHue = drag(true)
  return (
    <View
      onLayout={({ nativeEvent }) => {
        width.current = nativeEvent.layout.width
      }}
    >
      <View
        style={styles.pad}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={pick}
        onResponderMove={pick}
      >
        <View pointerEvents="none">
          <Svg width="100%" height={padHeight}>
            <Defs>
              <LinearGradient id="saturation">
                <Stop offset="0%" stopColor="#FFFFFF" />
                <Stop offset="100%" stopColor={hue} />
              </LinearGradient>
              <LinearGradient id="black" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#000000" stopOpacity={0} />
                <Stop offset="100%" stopColor="#000000" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={12} fill="url(#saturation)" />
            <Rect width="100%" height="100%" rx={12} fill="url(#black)" />
          </Svg>
          <View
            style={[
              styles.thumb,
              { left: `${hsv.s * 100}%`, top: (1 - hsv.v) * padHeight, backgroundColor: hex },
            ]}
          />
        </View>
      </View>
      <View
        style={styles.hue}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={pickHue}
        onResponderMove={pickHue}
      >
        <View pointerEvents="none">
          <Svg width="100%" height={14}>
            <Defs>
              <LinearGradient id="hue">
                {hueStops.map((stop, i) => (
                  <Stop key={i} offset={i / 6} stopColor={stop} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={7} fill="url(#hue)" />
          </Svg>
          <View
            style={[styles.thumb, { left: `${hsv.h * 100}%`, top: 7, backgroundColor: hue }]}
          />
        </View>
      </View>
      <View style={styles.row}>
        <Text size={13} color={theme['c-font-label']}>HEX</Text>
        <Input
          style={[styles.input, { backgroundColor: theme['c-primary-input-background'] }]}
          value={text}
          autoCorrect={false}
          autoCapitalize="characters"
          selectTextOnFocus
          accessibilityLabel="HEX"
          placeholder="#RRGGBB"
          returnKeyType="done"
          onChangeText={editHex}
          onSubmitEditing={({ nativeEvent }) => {
            const input = nativeEvent.text.trim()
            if (hexPattern.test(input)) onApply(toHex(fromHex(input)))
          }}
        />
        <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={onCancel}>
          <Text size={14}>{t('cancel')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          disabled={!valid}
          onPress={() => onApply(hex)}
          style={[styles.apply, { backgroundColor: preview['c-primary-background-active'] }]}
        >
          <Text size={14} color={valid ? preview['c-primary-font'] : theme['c-font-label']}>
            {t('setting_theme_apply')}
          </Text>
        </TouchableOpacity>
      </View>
      {!valid && <Text size={12}>{t('setting_theme_hex_hint')}</Text>}
      <ThemePreview theme={preview} />
    </View>
  )
}

const styles = StyleSheet.create({
  pad: { marginTop: 16 },
  hue: { height: 48, justifyContent: 'center' },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    marginLeft: -11,
    marginTop: -11,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 11,
    elevation: 3,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { borderRadius: 10, paddingHorizontal: 10, height: 40, fontFamily: 'monospace' },
  action: { minHeight: 40, paddingHorizontal: 4, justifyContent: 'center' },
  apply: { minHeight: 40, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 12 },
})
