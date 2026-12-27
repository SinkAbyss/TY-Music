import { useState } from 'react'
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { ACCENT_PRESETS } from '@/theme/themes/presets'
import SubTitle from '../../components/SubTitle'
import ColorPicker from './ColorPicker'
import Segments from './Segments'
import ThemePreview from './ThemePreview'

const supportsSystemColors = Platform.OS === 'android' && Platform.Version >= 31

function Swatch({ color, small = false }: { color: string; small?: boolean }) {
  const theme = useTheme()
  const shape = small ? styles.dot : styles.swatch
  return color === 'monochrome' ? (
    <View style={[shape, styles.split]}>
      <View style={styles.half} />
    </View>
  ) : <View style={[shape, { backgroundColor: color, borderColor: theme['c-border-background'] }]} />
}

function CustomColor() {
  const t = useI18n()
  const theme = useTheme()
  const color = useSettingValue('theme.accentColor')
  const monochrome = color === 'monochrome'
  const [editing, setEditing] = useState(false)
  const apply = (next: string) => {
    setEditing(false)
    if (next !== color) updateSetting({ 'theme.accentColor': next })
  }

  return (
    <>
      <View style={styles.palette}>
        <View style={styles.row}>
          {ACCENT_PRESETS.map((preset) => {
            const active = preset === color
            return (
              <TouchableOpacity
                key={preset}
                accessibilityRole="radio"
                accessibilityLabel={preset === 'monochrome' ? t('theme_monochrome') : preset === ACCENT_PRESETS[0] ? t('theme_tianyi') : preset}
                accessibilityState={{ checked: active }}
                style={styles.touch}
                onPress={() => apply(preset)}
              >
                <View style={[styles.ring, active && { borderColor: theme['c-primary'] }]}>
                  <Swatch color={preset} />
                </View>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>
      {editing ? (
        <ColorPicker
          key={color}
          color={monochrome ? (theme.isDark ? '#FFFFFF' : '#14161A') : color}
          onApply={(next) => {
            const initial = theme.isDark ? '#FFFFFF' : '#14161A'
            if (monochrome && next.toUpperCase() === initial) {
              setEditing(false)
              return
            }
            apply(next)
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setEditing(true)}
            style={[styles.edit, { backgroundColor: theme['c-button-background'] }]}
          >
            <Swatch color={color} small />
            <Text size={13} style={styles.name} numberOfLines={1}>
              {monochrome ? t('theme_monochrome') : color === ACCENT_PRESETS[0] ? `${t('theme_tianyi')}  ${color}` : color}
            </Text>
            <SvgIcon name="sliders" size={15} color={theme['c-primary']} />
            <Text size={13} color={theme['c-primary-font']}>
              {t('setting_theme_picker')}
            </Text>
          </TouchableOpacity>
          <ThemePreview theme={theme} />
        </>
      )}
    </>
  )
}

export default function Theme() {
  const theme = useTheme()
  const t = useI18n()
  const source = useSettingValue('theme.colorSource')
  return (
    <SubTitle title={t('setting_basic_theme')}>
      <Segments
        value={source}
        options={[
          { value: 'system', label: t('setting_theme_dynamic'), disabled: !supportsSystemColors },
          { value: 'custom', label: t('setting_theme_custom') },
        ]}
        onChange={(next) => updateSetting({ 'theme.colorSource': next })}
      />
      {!supportsSystemColors && (
        <Text size={12} style={styles.hint} color={theme['c-font-label']}>
          {t('setting_theme_dynamic_requires')}
        </Text>
      )}
      {source === 'custom' ? <CustomColor /> : <ThemePreview theme={theme} />}
    </SubTitle>
  )
}

const styles = StyleSheet.create({
  hint: { marginTop: 8 },
  palette: { marginVertical: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  touch: { flexGrow: 1, flexBasis: '16.66%', minWidth: 44, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderColor: 'transparent', borderRadius: 21, padding: 3 },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1 },
  split: { overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#888888' },
  half: { width: '50%', height: '100%', backgroundColor: '#14161A' },
  name: { flex: 1, fontVariant: ['tabular-nums'] },
})
