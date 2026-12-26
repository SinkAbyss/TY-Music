import { memo, useState } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { SvgIcon, TyMark } from '@/components/common/SvgIcon'
import CheckBoxItem from '../components/CheckBoxItem'
import Button from '../components/Button'
import { useI18n } from '@/lang'
import Section from '../components/Section'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import { betaBuild, getVersionInfo, downloadNewVersion } from '@/utils/version'
import { releases } from '@/utils/tyRelease'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const [includeBeta, setIncludeBeta] = useState(betaBuild)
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
        }, includeBeta)
        setMessage('安装包校验通过，请在系统安装界面确认。')
        setNext('')
      } else {
        setMessage('正在检查更新…')
        const info = await getVersionInfo(includeBeta)
        if (info.available) {
          setNext(info.version)
          setMessage('发现新版本 ' + info.version + '\n' + info.desc)
        } else {
          setMessage('empty' in info && info.empty ? '暂未发布正式版。' : '当前通道暂无更高版本。')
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
    <>
      <Section>
        <View style={{ alignItems: 'center', paddingVertical: 16, gap: 5 }}>
          <View style={{ padding: 10, borderRadius: 24, backgroundColor: theme['c-primary-background'] }}>
            <TyMark size={58} color={theme['c-primary-font']} />
          </View>
          <Text size={20} style={{ fontWeight: '700' }}>天依音乐 · TY Music</Text>
          <Text color={theme['c-font-label']}>{process.versions.app}</Text>
        </View>
        <CheckBoxItem
          label={t('setting_beta_channel')}
          check={includeBeta}
          disabled={busy}
          onChange={value => {
            setIncludeBeta(value)
            setNext('')
            setMessage('')
          }}
        />
        <View style={{ gap: 10, paddingVertical: 12 }}>
          <Button icon={next ? 'download-tray' : 'refresh-cw'} disabled={busy} onPress={run}>
            {next ? t('setting_install_update') + ' ' + next : t('version_btn_check_update')}
          </Button>
          {!!message && <Text size={13}>{message}</Text>}
          <TouchableOpacity
            onPress={() => { void openUrl(releases).catch(() => setMessage('无法打开发布页')) }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
          >
            <Text color={theme['c-primary-font']}>GitHub Releases</Text>
            <SvgIcon name="external" rawSize={18} color={theme['c-primary-font']} />
          </TouchableOpacity>
          <Text size={13} color={theme['c-font-label']}>Releases 中的 Beta 与正式版可按版本递增覆盖安装。Actions 临时签名包除外。</Text>
        </View>
      </Section>
      <Section title={t('setting_history_title')}>
        <View style={{ gap: 6, paddingVertical: 10 }}>
          <Text style={{ fontWeight: '600' }}>1.1.0-beta.1</Text>
          <Text size={13}>设置改为分组目录，新增网易云、音源、外观与侧边栏入口。支持检查 Beta 更新。</Text>
          <Text style={{ marginTop: 14 }}>1.0.1</Text>
          <Text size={13}>支持手动检查正式版更新，下载后校验 SHA-256 并调用系统安装器。</Text>
          <Text style={{ marginTop: 14 }}>1.0.0 · 基于 LX-N Music v1.8.88</Text>
          <Text size={13}>新增「我的网易云」、听歌排行和侧边栏排序。</Text>
        </View>
      </Section>
    </>
  )
})
