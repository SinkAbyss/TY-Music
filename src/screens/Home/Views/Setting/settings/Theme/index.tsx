import { useI18n } from '@/lang'
import SubTitle from '../../components/SubTitle'
import CustomBg from './CustomBg'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import Segments, { ThemeMode } from './Segments'
import Theme from './Theme'

export default function ThemeSettings() {
  const t = useI18n()
  const header = useSettingValue('theme.headerStyle')
  return (
    <>
      <SubTitle title={t('setting_theme_mode')}>
        <ThemeMode />
      </SubTitle>
      <Theme />
      <CustomBg />
      <SubTitle title={t('setting_header_style')}>
        <Segments
          value={header}
          options={[
            { value: 'floating', label: t('setting_header_floating') },
            { value: 'classic', label: t('setting_header_classic') },
          ]}
          onChange={value => updateSetting({ 'theme.headerStyle': value })}
        />
      </SubTitle>
    </>
  )
}
