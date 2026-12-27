import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

interface Props<T extends string> {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  preview: (value: T, monochrome: boolean) => React.ReactNode
}

export function ChoiceCards<T extends string>({ value, options, onChange, preview }: Props<T>) {
  const theme = useTheme()
  return (
    <View accessibilityRole="radiogroup" style={styles.grid}>
      {options.map(option => {
        const selected = value === option.value
        const color = theme[selected ? 'c-primary-font' : 'c-font']
        return (
          <TouchableOpacity
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.card, options.length === 4 ? styles.half : styles.fill, {
              borderColor: selected ? theme['c-primary'] : theme['c-border-background'],
              backgroundColor: theme[selected ? 'c-primary-background' : 'c-button-background'],
            }]}
          >
            <View style={styles.preview}>{preview(option.value, theme.isMonochrome)}</View>
            <View style={styles.caption}>
              {selected && <SvgIcon name="check" rawSize={16} color={theme['c-primary']} />}
              <Text size={13} color={color} style={styles.label}>{option.label}</Text>
            </View>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export function ModePreview(mode: LX.AppSetting['theme.mode'], monochrome: boolean) {
  const dark = monochrome ? '#15171B' : '#182235'
  return (
    <Svg width="100%" height="100%" viewBox="0 0 72 56">
      <Rect x="9" y="2" width="54" height="52" rx="9" fill={mode === 'dark' ? dark : '#FFFFFF'} />
      {mode === 'system' && <Path d="M36 2h18q9 0 9 9v34q0 9-9 9H36Z" fill={dark} />}
      <Rect x="16" y="10" width="22" height="4" rx="2" fill={monochrome ? '#888888' : '#56B9F0'} />
      {[24, 38].map(y => (
        <G key={y}>
          <Circle cx="20" cy={y} r="4" fill={monochrome ? '#888888' : y === 24 ? '#61C5F7' : '#9F95EF'} />
          <Rect x="29" y={y - 2} width="26" height="4" rx="2" fill={monochrome ? '#AAAAAA' : '#9BACBF'} />
        </G>
      ))}
    </Svg>
  )
}

const density = { solid: 1, blur: 0.8, regular: 0.55, transparent: 0.22 }

export function MaterialPreview(material: LX.AppSetting['theme.surfaceMaterial'], monochrome: boolean) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 120 56">
      <Rect width="120" height="56" rx="11" fill={monochrome ? '#DDDDDD' : '#BEDFFB'} />
      <Path d="M0 37Q24 1 62 29T120 12V45Q120 56 109 56H11Q0 56 0 45Z" fill={monochrome ? '#808080' : '#9191EF'} />
      <Circle cx="39" cy="26" r="22" fill={monochrome ? '#999999' : '#56C9EF'} />
      <Rect x="14" y="11" width="92" height="34" rx="17" fill="#FFF" fillOpacity={density[material]}
        stroke="#FFF" strokeOpacity={material === 'blur' ? 0.3 : 0.9} />
      <Circle cx="32" cy="28" r="10" fill={monochrome ? '#14161A' : '#226199'} />
      <Path d="m30 23 7 5-7 5Z" fill="#FFF" />
      <Path d="M50 25H89M50 32H72" stroke={monochrome ? '#333333' : '#29527B'} strokeWidth="3" strokeLinecap="round" />
    </Svg>
  )
}

export function BarPreview(style: 'classic' | 'floating', header: boolean, monochrome: boolean) {
  const floating = style === 'floating'
  const y = header ? (floating ? 6 : 0) : (floating ? 27 : 33)
  return (
    <Svg width="100%" height="100%" viewBox="0 0 120 56">
      <Rect width="120" height="56" rx="10" fill={monochrome ? '#EEEEEE' : '#DCEEFE'} />
      <Path d={header ? 'M12 37H98M12 46H65' : 'M12 11H98M12 20H65'}
        stroke={monochrome ? '#BBBBBB' : '#AACAEA'} strokeWidth="4" strokeLinecap="round" />
      <Rect x={floating ? 7 : 0} y={y} width={floating ? 106 : 120} height="23" rx={floating ? 12 : 0} fill="#FFF" />
      {header ? (
        <Path d={`M17 ${y + 9}h10m-10 5h10m8-2h30m32-3a3 3 0 1 0 .1 0m2 5 3 3`}
          stroke={monochrome ? '#14161A' : '#296898'} strokeWidth="2" strokeLinecap="round" fill="none" />
      ) : (
        <>
          <Circle cx="22" cy={y + 11.5} r="8" fill={monochrome ? '#888888' : '#55C4EE'} />
          <Path d={`M36 ${y + 10}h33m-33 5h20m33-7v8m5-8v8`} stroke={monochrome ? '#14161A' : '#296898'} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </Svg>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  half: { width: '48%' },
  fill: { flex: 1 },
  card: { borderRadius: 16, borderWidth: 1.5, padding: 6, gap: 5 },
  preview: { height: 60 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 26 },
  label: { flexShrink: 1, textAlign: 'center', fontWeight: '600' },
})
