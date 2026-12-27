import { useI18n } from '@/lang'
import SubTitle from '../../components/SubTitle'
import CustomBg from './CustomBg'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import Segments, { ThemeMode } from './Segments'
import { BarPreview, ChoiceCards, MaterialPreview } from './ChoiceCards'
import Section from '../../components/Section'
import Theme from './Theme'

export default function ThemeSettings() {
  const t = useI18n()
  const material = useSettingValue('theme.surfaceMaterial')
  const miniStyle = useSettingValue('theme.miniPlayerStyle')
  const header = useSettingValue('theme.headerStyle')
  const backdrop = useSettingValue('theme.headerBackdrop')
  return (
    <>
      <Section title={t('setting_global_appearance')}>
        <SubTitle title={t('setting_theme_mode')}>
          <ThemeMode />
        </SubTitle>
        <Theme />
      </Section>
      <Section><CustomBg /></Section>
      <Section>
        <SubTitle title={t('setting_surface_material')}>
          <ChoiceCards
            preview={MaterialPreview}
            value={material}
            options={[
              { value: 'solid', label: t('setting_surface_solid') },
              { value: 'blur', label: t('setting_surface_blur') },
              { value: 'regular', label: t('setting_surface_regular') },
              { value: 'transparent', label: t('setting_surface_transparent') },
            ]}
            onChange={value => updateSetting({ 'theme.surfaceMaterial': value })}
          />
        </SubTitle>
        <SubTitle title={t('setting_mini_player_style')}>
          <ChoiceCards
            preview={(style, mono) => BarPreview(style, false, mono)}
            value={miniStyle}
            options={[
              { value: 'floating', label: t('setting_mini_player_floating') },
              { value: 'classic', label: t('setting_mini_player_classic') },
            ]}
            onChange={value => updateSetting({ 'theme.miniPlayerStyle': value })}
          />
        </SubTitle>
        <SubTitle title={t('setting_header_style')}>
          <ChoiceCards
            preview={(style, mono) => BarPreview(style, true, mono)}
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
      </Section>
    </>
  )
}
