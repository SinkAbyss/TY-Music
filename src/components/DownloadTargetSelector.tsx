import { useEffect } from 'react'
import { View } from 'react-native'
import CheckBox from '@/components/common/CheckBox'
import { useSettingValue } from '@/store/setting/hook'
import { getWebDAVDownloadDestination } from '@/core/webdavDownload'

export default ({ value, onChange }: {
  value: NonNullable<LX.Download.DownloadTask['target']>
  onChange: (target: NonNullable<LX.Download.DownloadTask['target']>) => void
}) => {
  const url = useSettingValue('sync.webdav.url')
  const username = useSettingValue('sync.webdav.username')
  const password = useSettingValue('sync.webdav.password')
  const directory = useSettingValue('download.webdavPath')
  let webdavReady = false
  if (url.trim() && username.trim() && password && directory.trim()) {
    try { getWebDAVDownloadDestination(); webdavReady = true } catch {}
  }

  // 配置失效或历史 OneDrive 目标时恢复为本地选项。
  useEffect(() => {
    if ((value === 'webdav' && !webdavReady) || value === 'onedrive') onChange('local')
  }, [value, webdavReady, onChange])

  return <View style={{ marginBottom: 8 }}>
    <CheckBox check={value === 'local'} label="下载到本地" onChange={() => onChange('local')} need />
    <CheckBox check={value === 'webdav'} label="下载到 WebDAV" disabled={!webdavReady}
      helpDesc={webdavReady ? undefined : '请先填写 WebDAV 地址、用户名、密码及音乐目录。'} onChange={() => { if (webdavReady) onChange('webdav') }} need />
  </View>
}
