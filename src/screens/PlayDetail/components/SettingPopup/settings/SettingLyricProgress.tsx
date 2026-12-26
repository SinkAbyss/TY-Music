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
  const enabled = useSettingValue('playDetail.isShowLyricProgressSetting')
  return (
    <TouchableOpacity
      style={styles.toggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
      onPress={() => updateSetting({ 'playDetail.isShowLyricProgressSetting': !enabled })}
    >
      <SvgIcon name="lyric-lines" size={21} color={theme['c-primary-font']} />
      <Text style={styles.toggleLabel}>
        {t('play_detail_setting_show_lyric_progress_setting')}
      </Text>
      <SvgIcon name={enabled ? 'check' : 'minus-line'} size={21} color={enabled ? theme['c-primary-font'] : theme['c-font-label']} />
    </TouchableOpacity>
  )
}
