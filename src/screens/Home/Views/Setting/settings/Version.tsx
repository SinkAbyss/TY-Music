import { memo } from 'react'
import Section from '../components/Section'
import Text from '@/components/common/Text'

export default memo(() => (
  <Section title="个人版信息">
    <Text>LX-N Debug · {process.versions.app} · 诊断版 1</Text>
    <Text size={13}>与个人版独立安装。诊断日志仅保留在内存中。</Text>
  </Section>
))
