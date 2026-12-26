import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import SubTitle from '../../components/SubTitle'
import Segments from '../Theme/Segments'

export default function SourceName() {
  const t = useI18n()
  const value = useSettingValue('common.sourceNameType')
  return (
    <SubTitle title={t('setting_basic_sourcename')}>
      <Segments
        value={value}
        options={[
          { value: 'real', label: t('setting_basic_sourcename_real') },
          { value: 'alias', label: t('setting_basic_sourcename_alias') },
        ]}
        onChange={next => updateSetting({ 'common.sourceNameType': next })}
      />
    </SubTitle>
  )
}
