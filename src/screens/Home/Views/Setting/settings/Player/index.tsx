import { memo } from 'react'

import Section from '../../components/Section'
import IsSavePlayTime from './IsSavePlayTime'
import PlayHighQuality from './PlayHighQuality'
import IsHandleAudioFocus from './IsHandleAudioFocus'
import IsEnableAudioOffload from './IsEnableAudioOffload'
import IsAutoCleanPlayedList from './IsAutoCleanPlayedList'
import IsShowBluetoothLyric from './IsShowBluetoothLyric'
import IsShowLyricTranslation from './IsShowLyricTranslation'
import IsShowLyricRoma from './IsShowLyricRoma'
import IsS2T from './IsS2T'
import MaxCache from './MaxCache'
import PlayDetailShortcuts from './PlayDetailShortcuts'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <Section><PlayDetailShortcuts /></Section>
      <Section title={t('setting_audio_engine')}>
        <PlayHighQuality />
        <IsSavePlayTime />
        <IsAutoCleanPlayedList />
        <IsHandleAudioFocus />
        <IsEnableAudioOffload />
        <IsShowBluetoothLyric />
        <MaxCache />
      </Section>
      <Section title={t('setting_lyrics_display')}>
        <IsShowLyricTranslation />
        <IsShowLyricRoma />
        <IsS2T />
      </Section>
    </>
  )
})
