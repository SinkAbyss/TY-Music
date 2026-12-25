import { resetScrobble } from '@/core/player/scrobble'
// import musicSdk from '@/utils/musicSdk'
// import commonActions from '@/store/common/action'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { prefetch } from '@/components/common/ImageBackground'
import { setBgPic } from '@/core/common'
import { reloadWyAccount } from '../wyAccount'
import { toast } from '@/utils/tools';

// const handleUpdateSourceNmaes = () => {
//   const prefix = settingState.setting['common.sourceNameType'] == 'real' ? 'source_' : 'source_alias_'
//   const sourceNames: Record<LX.OnlineSource | 'all', string> = {
//     kw: 'kw',
//     tx: 'tx',
//     kg: 'kg',
//     mg: 'mg',
//     wy: 'wy',
//
//     all: global.i18n.t(prefix + 'all' as any),
//   }
//   for (const { id } of musicSdk.sources) {
//
//     sourceNames[id as LX.OnlineSource] = global.i18n.t(prefix + id as any)
//   }
//   commonActions.setSourceNames(sourceNames)
// }
export default async () => {
  const handlePicUpdate = () => {
    const { pic } = playerState.musicInfo
    if (settingState.setting['theme.background'] !== 'cover') return
    if (!pic || pic === playerState.loadErrorPicUrl) {
      setBgPic(null)
      return
    }
    const uri = pic.startsWith('/') ? `file://${pic}` : pic
    void prefetch(uri).catch(() => false).then(ok => {
      if (settingState.setting['theme.background'] !== 'cover' || pic !== playerState.musicInfo.pic) return
      setBgPic(ok && pic !== playerState.loadErrorPicUrl ? uri : null)
    })
  }
  const syncBackground = () => {
    const settings = settingState.setting
    const mode = settings['theme.background']
    setBgPic(mode === 'custom' ? settings['theme.customBgPicPath'] || null : null)
    if (mode === 'cover') handlePicUpdate()
  }

  const handleWyCookieUpdate = (keys: Array<keyof LX.AppSetting>, setting: Partial<LX.AppSetting>) => {
    if (!keys.includes('common.wy_cookie')) return;
    resetScrobble()
    const cookie = setting['common.wy_cookie'];
    void reloadWyAccount(cookie).catch(() => toast('网易云账号加载失败，请检查登录状态'))
  }
  syncBackground()
  global.state_event.on('playerMusicInfoChanged', handlePicUpdate)
  global.state_event.on('configUpdated', keys => {
    if (keys.includes('theme.background') || keys.includes('theme.customBgPicPath')) syncBackground()
  })
  global.state_event.on('configUpdated', handleWyCookieUpdate);
}
