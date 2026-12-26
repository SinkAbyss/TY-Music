import { memo } from 'react'

import Section from '../../components/Section'
import IsWriteLyrics from './IsWriteLyrics'
import IsWriteRomaLyrics from './IsWriteRomaLyrics'
import IsWriteEmbedLyrics from './IsWriteEmbedLyrics'
import IsWriteTags from './IsWriteTags'
import IsWriteCover from './IsWriteCover'
import FileNameFormat from './FileNameFormat'
import { useI18n } from '@/lang'
import DownloadPath from './DownloadPath'
import IsWriteAlias from './IsWriteAlias'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <Section>
        <DownloadPath />
        <FileNameFormat />
      </Section>
      <Section title={t('setting_download_options_title')}>
        <IsWriteTags />
        <IsWriteAlias />
        <IsWriteLyrics />
        <IsWriteRomaLyrics />
        <IsWriteEmbedLyrics />
        <IsWriteCover />
      </Section>
    </>
  )
})
