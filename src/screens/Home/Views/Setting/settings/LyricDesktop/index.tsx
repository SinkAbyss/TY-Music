import { memo } from 'react'

import Section from '../../components/Section'
import IsShowLyric from './IsShowLyric'
import IsLockLyric from './IsLockLyric'
import IsShowToggleAnima from './IsShowToggleAnima'
import IsSingleLine from './IsSingleLine'
import TextSize from './TextSize'
import ViewWidth from './ViewWidth'
import MaxLineNum from './MaxLineNum'
import TextOpacity from './TextOpacity'
import TextPositionX from './TextPositionX'
import TextPositionY from './TextPositionY'
import { useI18n } from '@/lang'
import Theme from './Theme'
import StatusBar from './StatusBar'
import { useSettingValue } from '@/store/setting/hook'

export default memo(() => {
  const t = useI18n()
  const singleLine = useSettingValue('desktopLyric.isSingleLine')

  return (
    <>
      <Section title={t('setting_lyric_desktop')}>
        <IsShowLyric />
        <IsShowToggleAnima />
        <IsSingleLine />
      </Section>
      {singleLine ? (
        <Section title={t('setting_lyric_desktop_single_line')}>
          <StatusBar />
        </Section>
      ) : (
        <>
          <Section title={t('setting_desktop_layout')}>
            <IsLockLyric />
            <Theme />
            <TextSize />
            <TextOpacity />
          </Section>
          <Section>
            <ViewWidth />
            <MaxLineNum />
            <TextPositionX />
            <TextPositionY />
          </Section>
        </>
      )}
    </>
  )
})
