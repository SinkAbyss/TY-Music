import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import SubTitle from '../../components/SubTitle'
import Segments from '../Theme/Segments'

export default function ShareType() {
  const t = useI18n()
  const value = useSettingValue('common.shareType')
  return (
    <SubTitle title={t('setting_basic_share_type')}>
      <Segments
        value={value}
        options={[
          { value: 'system', label: t('setting_basic_share_type_system') },
          { value: 'clipboard', label: t('setting_basic_share_type_clipboard') },
        ]}
        onChange={next => updateSetting({ 'common.shareType': next })}
      />
    </SubTitle>
  )
}
