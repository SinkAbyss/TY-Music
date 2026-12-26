import { TouchableOpacity } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme } from '@/store/theme/hook'
import styles from './style'

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const circle = useSettingValue('playDetail.style') === 'circle'
  const enabled = useSettingValue('playDetail.isCoverSpin') && circle
  return (
    <TouchableOpacity
      style={styles.toggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
      disabled={!circle}
      onPress={() => updateSetting({ 'playDetail.isCoverSpin': !enabled })}
    >
      <SvgIcon name="album-disc" size={21} color={theme['c-primary-font']} />
      <Text style={styles.toggleLabel} color={circle ? theme['c-font'] : theme['c-font-label']}>
        {t(circle ? 'play_detail_setting_cover_spin' : 'play_detail_spin_circle_only')}
      </Text>
      <SvgIcon name={enabled ? 'check' : 'minus-line'} size={21} color={enabled ? theme['c-primary-font'] : theme['c-font-label']} />
    </TouchableOpacity>
  )
}
