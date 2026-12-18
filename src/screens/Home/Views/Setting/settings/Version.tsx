import { memo, useState } from 'react'
import { TouchableOpacity } from 'react-native'
import { useI18n } from '@/lang'
import Section from '../components/Section'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import { getVersionInfo, downloadNewVersion } from '@/utils/version'
import { releases } from '@/utils/tyRelease'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const run = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (next) {
        setMessage('正在下载并校验安装包…')
        await downloadNewVersion(next, (total: number, current: number) => {
          setMessage('正在下载 ' + Math.floor(current * 100 / total) + '%')
        })
        setMessage('安装包校验通过，请在系统安装界面确认。')
        setNext('')
      } else {
        setMessage('正在检查更新…')
        const info = await getVersionInfo()
        if (info.available) {
          setNext(info.version)
          setMessage('发现新版本 ' + info.version + '\n' + info.desc)
        } else {
          setMessage('empty' in info && info.empty ? '暂未发布正式版。' : '当前已是最新版本。')
        }
      }
    } catch {
      setMessage(next ? '下载、校验或安装失败，请前往发布页核对版本。' : '检查失败，请稍后重试或打开发布页。')
      setNext('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title={t('setting_version')}>
      <Text>天依音乐 · TY Music · {process.versions.app}</Text>
      <TouchableOpacity disabled={busy} onPress={run} style={{ paddingVertical: 12 }}>
        <Text color={theme['c-primary-font']}>{next ? '下载并安装 ' + next : '检查更新'}</Text>
      </TouchableOpacity>
      {!!message && <Text size={13}>{message}</Text>}
      <TouchableOpacity onPress={() => { void openUrl(releases).catch(() => setMessage('无法打开发布页')) }} style={{ paddingVertical: 12 }}>
        <Text color={theme['c-primary-font']}>GitHub Releases ↗</Text>
      </TouchableOpacity>
      <Text size={13}>测试版签名与正式版不同。首次切换前请备份本地歌单和设置。</Text>
      <Text style={{ marginTop: 14 }}>更新日志 · 1.0.1</Text>
      <Text size={13}>支持手动检查正式版更新，下载后校验 SHA-256 并调用系统安装器。</Text>
      <Text style={{ marginTop: 14 }}>1.0.0 · 基于 LX-N Music v1.8.88</Text>
      <Text size={13}>新增「我的网易云」、听歌排行和侧边栏排序。</Text>
    </Section>
  )
})
