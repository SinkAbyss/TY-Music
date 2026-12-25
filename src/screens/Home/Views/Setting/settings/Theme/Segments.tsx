import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'

interface SegmentsProps<T extends string> {
  value: T
  options: Array<{ value: T; label: string; icon?: string; disabled?: boolean }>
  onChange: (value: T) => void
  compact?: boolean
}

export default function Segments<T extends string>({
  value,
  options,
  onChange,
  compact,
}: SegmentsProps<T>) {
  const theme = useTheme()
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.group, !compact && { backgroundColor: theme['c-button-background'] }]}
    >
      {options.map((option) => {
        const selected = value === option.value
        const color = selected ? theme['c-primary-font'] : theme['c-font']
        return (
          <TouchableOpacity
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected, disabled: option.disabled }}
            disabled={option.disabled}
            activeOpacity={0.65}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              compact && styles.compact,
              selected && { backgroundColor: theme['c-primary-background-active'] },
              option.disabled && styles.disabled,
            ]}
          >
            {compact && option.icon ? (
              <SvgIcon name={option.icon} rawSize={17} color={color} />
            ) : (
              <Text color={color} size={13} style={[styles.label, selected && styles.selected]}>
                {option.label}
              </Text>
            )}
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export function ThemeMode({ compact = false }: { compact?: boolean }) {
  const mode = useSettingValue('theme.mode')
  const t = useI18n()
  return (
    <Segments
      compact={compact}
      value={mode}
      options={[
        { value: 'system', label: t('drawer_theme_system'), icon: 'phone' },
        { value: 'light', label: t('drawer_theme_light'), icon: 'sun' },
        { value: 'dark', label: t('drawer_theme_dark'), icon: 'moon' },
      ]}
      onChange={(next) => updateSetting({ 'theme.mode': next })}
    />
  )
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', padding: 3, borderRadius: 18 },
  segment: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 4,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
  compact: { minHeight: 34, borderRadius: 17 },
  label: { textAlign: 'center' },
  selected: { fontWeight: '700' },
  disabled: { opacity: 0.45 },
})
