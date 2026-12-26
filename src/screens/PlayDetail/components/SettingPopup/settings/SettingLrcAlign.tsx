import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import Segments from '@/screens/Home/Views/Setting/settings/Theme/Segments'
import styles from './style'

const ALIGN_LIST = ['left', 'center', 'right'] as const

export default () => {
  const t = useI18n()
  const align = useSettingValue('playDetail.style.align')
  return (
    <View style={styles.container}>
      <Text>{t('play_detail_setting_lrc_align')}</Text>
      <Segments
        value={align}
        options={ALIGN_LIST.map(value => ({ value, label: t(`play_detail_setting_lrc_align_${value}`) }))}
        onChange={value => updateSetting({ 'playDetail.style.align': value })}
      />
    </View>
  )
}
