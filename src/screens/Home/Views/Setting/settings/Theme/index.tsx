import { useI18n } from '@/lang'
import SubTitle from '../../components/SubTitle'
import CustomBg from './CustomBg'
import IsFontShadow from './IsFontShadow'
import { ThemeMode } from './Segments'
import Theme from './Theme'

export default function ThemeSettings() {
  const t = useI18n()
  return (
    <>
      <SubTitle title={t('setting_theme_mode')}>
        <ThemeMode />
      </SubTitle>
      <Theme />
      <CustomBg />
      <IsFontShadow />
    </>
  )
}
