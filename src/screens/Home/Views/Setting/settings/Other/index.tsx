import { memo } from 'react'

import Section from '../../components/Section'
import ResourceCache from './ResourceCache'
import MetaCache from './MetaCache'
import DislikeList from './DislikeList'
import Log from './Log'
// import MaxCache from './MaxCache'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <Section title={t('setting_cache_group')}>
        <ResourceCache />
        <MetaCache />
      </Section>
      <Section title={t('setting_user_records')}>
        <DislikeList />
        <Log />
      </Section>
    </>
  )
})
