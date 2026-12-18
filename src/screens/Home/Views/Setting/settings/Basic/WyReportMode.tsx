import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const onEnd = useSettingValue('player.wyReportOnEnd')
  return (
    <CheckBoxItem
      check={onEnd}
      label="网易云听歌记录延至切歌、停止或播完时上报（默认达标即报，下一首生效）"
      onChange={(enabled: boolean) => { updateSetting({ 'player.wyReportOnEnd': enabled }) }}
    />
  )
})
