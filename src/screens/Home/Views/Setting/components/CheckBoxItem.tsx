import { memo } from 'react'
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import { type CheckBoxProps } from '@/components/common/CheckBox'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { tipDialog } from '@/utils/tools'

export default memo(({
  check, label, children, onChange, helpTitle, helpDesc, disabled, need,
  marginBottom, marginRight, size = 1,
}: CheckBoxProps) => {
  const theme = useTheme()
  const t = useI18n()
  const accent = theme['c-primary']
  const locked = disabled || (need && check)
  return (
    <View style={[styles.row, { marginBottom, marginRight }]}>
      <TouchableOpacity
        accessibilityRole={need ? 'radio' : 'switch'}
        accessibilityState={{ checked: check, disabled }}
        activeOpacity={0.65}
        disabled={locked}
        onPress={() => onChange(!check)}
        style={[styles.control, disabled && styles.disabled, need && {
          backgroundColor: check ? theme['c-primary-background'] : theme['c-button-background'],
          borderRadius: 13, paddingHorizontal: 12,
        }]}
      >
        <View style={styles.label}>
          {label ? <Text size={15 * size} color={need && check ? theme['c-primary-font'] : theme['c-font']}>{label}</Text> : children}
        </View>
        {need && (
          <View style={[styles.radio, { borderColor: check ? accent : theme['c-font-label'] }]}>
            {check && <View style={[styles.dot, { backgroundColor: accent }]} />}
          </View>
        )}
      </TouchableOpacity>
      {!need && (
        <Switch
          importantForAccessibility="no"
          value={check}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: accent, false: theme.isMonochrome ? theme['c-350'] : theme.isDark ? '#566376' : '#BAC6D5' }}
          thumbColor={check && theme.isMonochrome ? theme['c-on-primary'] : check && theme.isDark ? '#142032' : '#FFFFFF'}
        />
      )}
      {!!(helpTitle || helpDesc) && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={helpTitle ?? helpDesc}
          style={styles.help}
          onPress={() => { void tipDialog({ title: helpTitle ?? '', message: helpDesc, btnText: t('understand') }) }}
        >
          <SvgIcon name="info-circle" rawSize={20} color={accent} />
        </TouchableOpacity>
      )}
    </View>
  )
})

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 6 },
  control: { flexDirection: 'row', alignItems: 'center', flex: 1, minHeight: 50, paddingVertical: 8, gap: 10 },
  label: { flex: 1 },
  disabled: { opacity: 0.5 },
  help: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
})
