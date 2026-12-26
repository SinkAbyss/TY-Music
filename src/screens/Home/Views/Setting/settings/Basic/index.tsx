import WyReportMode from './WyReportMode'
import MergeSources from './MergeSources'
import { memo } from 'react'

import Theme from '../Theme'
import { PlayerAppearance } from '../Theme/PlayerStyle'
import IsFontShadow from '../Theme/IsFontShadow'
import IsShowAlbumName from '../List/IsShowAlbumName'
import IsShowInterval from '../List/IsShowInterval'
import IsAutoSaveDailyRec from '../List/IsAutoSaveDailyRec'
import Maintenance from '../Other'
import CheckBoxItem from '../../components/CheckBoxItem'
import { type OpenSubPage } from '../../Main'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import Section from '../../components/Section'
import Source from './Source'
import SourceName from './SourceName'
import Language from './Language'
import FontSize from './FontSize'
import ShareType from './ShareType'
import IsStartupAutoPlay from './IsStartupAutoPlay'
import IsShowBackBtn from './IsShowBackBtn'
import IsShowExitBtn from './IsShowExitBtn'
import IsUseSystemFileSelector from './IsUseSystemFileSelector'
import IsAlwaysKeepStatusbarHeight from './IsAlwaysKeepStatusbarHeight'
import IsHideStatusBar from './IsHideStatusBar'
import { useI18n } from '@/lang/i18n'
import WyCookie from './WyCookie'
import StartupTab from './StartupTab'

export const Appearance = memo(({ open }: { open: OpenSubPage }) => {
  const t = useI18n()
  const showCover = useSettingValue('list.isShowCover')
  return (
    <>
      <Section title={t('setting_global_appearance')}>
        <Theme />
        <FontSize />
        <IsFontShadow />
        <IsHideStatusBar />
      </Section>
      <Section title={t('setting_song_list')}>
        <CheckBoxItem
          check={showCover}
          onChange={value => updateSetting({ 'list.isShowCover': value })}
          label={t('setting_show_cover')}
        />
        <IsShowAlbumName />
        <IsShowInterval />
      </Section>
      <Section title={t('setting_play_interface')}>
        <PlayerAppearance open={open} />
      </Section>
    </>
  )
})

export const Sources = memo(() => {
  const t = useI18n()
  return (
    <Section title={t('setting_sources')}>
      <Source />
      <MergeSources />
      <SourceName />
    </Section>
  )
})

export const NetEase = memo(() => {
  const t = useI18n()
  return (
    <Section title={t('setting_netease')}>
      <WyCookie />
      <WyReportMode />
    </Section>
  )
})

export const Advanced = memo(() => {
  const t = useI18n()
  return (
    <>
      <Maintenance />
      <Section title={t('setting_automation')}>
        <StartupTab />
        <IsStartupAutoPlay />
        <IsAutoSaveDailyRec />
      </Section>
      <Section title={t('setting_general_system')}>
        <IsUseSystemFileSelector />
        <IsAlwaysKeepStatusbarHeight />
        <Language />
        <ShareType />
        {global.lx.isCarMode && (
          <>
            <IsShowBackBtn />
            <IsShowExitBtn />
          </>
        )}
      </Section>
    </>
  )
})
