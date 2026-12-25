import { memo } from 'react'
import { View } from 'react-native'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'
import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const t = useI18n()
  const val = useSettingValue('common.hideStatusBar')
  const update = (hideStatusBar: boolean) => {
    updateSetting({ 'common.hideStatusBar': hideStatusBar })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem
        check={val}
        label={t('setting_basic_hide_statusbar')}
        helpDesc={t('setting_basic_hide_statusbar_tip')}
        onChange={update}
      />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
    marginBottom: 15,
  },
})
