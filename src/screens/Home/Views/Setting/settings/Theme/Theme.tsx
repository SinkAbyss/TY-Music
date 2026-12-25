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
const rows = [ACCENT_PRESETS.slice(0, 6), ACCENT_PRESETS.slice(6)]

function CustomColor() {
  const t = useI18n()
  const theme = useTheme()
  const color = useSettingValue('theme.accentColor')
  const [editing, setEditing] = useState(false)
  const apply = (hex: string) => {
    setEditing(false)
    if (hex !== color) updateSetting({ 'theme.accentColor': hex })
  }

  return (
    <>
      <View style={styles.palette}>
        {rows.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((hex) => {
              const active = hex === color
              return (
                <TouchableOpacity
                  key={hex}
                  accessibilityRole="radio"
                  accessibilityLabel={hex === ACCENT_PRESETS[0] ? t('theme_tianyi') : hex}
                  accessibilityState={{ checked: active }}
                  style={styles.touch}
                  onPress={() => apply(hex)}
                >
                  <View style={[styles.ring, active && { borderColor: theme['c-primary-font'] }]}>
                    <View style={[styles.swatch, { backgroundColor: hex }]} />
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        ))}
      </View>
      {editing ? (
        <ColorPicker
          key={color}
          color={color}
          onApply={apply}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setEditing(true)}
            style={[styles.edit, { backgroundColor: theme['c-button-background'] }]}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: color, borderColor: theme['c-border-background'] },
              ]}
            />
            <Text size={13} style={styles.name} numberOfLines={1}>
              {color === ACCENT_PRESETS[0] ? `${t('theme_tianyi')}  ${color}` : color}
            </Text>
            <SvgIcon name="sliders" size={15} color={theme['c-primary-font']} />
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
  row: { flexDirection: 'row' },
  touch: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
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
  name: { flex: 1, fontVariant: ['tabular-nums'] },
})
