import { memo } from 'react'
import Section from '../components/Section'
import Text from '@/components/common/Text'

export default memo(() => (
  <Section title="个人版信息">
    <Text>LX-N Music · {process.versions.app}</Text>
    <Text size={13}>与个人版独立安装。诊断日志仅保留在内存中。</Text>
  </Section>
))
