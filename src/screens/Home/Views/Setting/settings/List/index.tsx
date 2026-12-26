import { memo } from 'react'

import Section from '../../components/Section'
import AddMusicLocationType from './AddMusicLocationType'
import IsClickPlayList from './IsClickPlayList'
import IsShowMyListSubMenu from './IsShowMyListSubMenu';

import { useI18n } from '@/lang'
import MenuSettings from './MenuSettings'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <Section title={t('setting_list')}>
        <IsClickPlayList />
        <IsShowMyListSubMenu />
        <AddMusicLocationType />
      </Section>
      <MenuSettings />
    </>
  )
})
