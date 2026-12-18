import { memo } from 'react'
import Section from '../components/Section'
import Text from '@/components/common/Text'

export default memo(() => (
  <Section title="个人版信息">
    <Text>LX-N Music · {process.versions.app}</Text>
    <Text size={13}>与原版独立安装。仅使用相同签名的个人版安装包更新。</Text>
  </Section>
))
