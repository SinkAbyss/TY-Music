import { memo } from 'react'
import Section from '../components/Section'
import Text from '@/components/common/Text'

export default memo(() => (
  <Section title="版本信息">
    <Text>天依音乐 · TY Music · {process.versions.app}</Text>
    <Text size={13}>与 LX-N Music 独立安装。覆盖更新需使用相同签名的安装包。</Text>
    <Text style={{ marginTop: 14 }}>更新日志 · 1.0.0</Text>
    <Text size={13}>基于上游 LX-N Music v1.8.88。</Text>
    <Text size={13}>「我的网易云」整合了五个入口，听歌排行可切换最近一周和所有时间。</Text>
    <Text size={13}>在「基本设置 → 侧边栏管理」中拖动排序或隐藏栏目，主页滑动顺序同步调整。</Text>
  </Section>
))
