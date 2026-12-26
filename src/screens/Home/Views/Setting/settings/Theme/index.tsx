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
  const backdrop = useSettingValue('theme.headerBackdrop')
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
      {header === 'floating' && (
        <SubTitle title={t('setting_header_backdrop')}>
          <Segments
            value={backdrop}
            options={[
              { value: 'none', label: t('setting_header_backdrop_none') },
              { value: 'mask', label: t('setting_header_backdrop_mask') },
              { value: 'progressive', label: t('setting_header_backdrop_progressive') },
            ]}
            onChange={value => updateSetting({ 'theme.headerBackdrop': value })}
          />
        </SubTitle>
      )}
    </>
  )
}
