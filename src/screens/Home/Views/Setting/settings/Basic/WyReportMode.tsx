import { useI18n } from '@/lang'
import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const t = useI18n()
  const onEnd = useSettingValue('player.wyReportOnEnd')
  return (
    <CheckBoxItem
      check={onEnd}
      label={t('setting_wy_report')}
      onChange={(enabled: boolean) => { updateSetting({ 'player.wyReportOnEnd': enabled }) }}
    />
  )
})
