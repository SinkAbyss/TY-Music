import { Appearance, NetEase, Sources, Advanced } from './settings/Basic'
import Player from './settings/Player'
import LyricDesktop from './settings/LyricDesktop'
import List from './settings/List'
import Download from './settings/Download'
import Backup from './settings/Backup'
import CustomBg from './settings/Theme/CustomBg'
import { StylePicker, StyleDetail } from './settings/Theme/PlayerStyle'
import Version from './settings/Version'
import About from './settings/About'

function VersionAbout() {
  return (
    <>
      <Version />
      <About />
    </>
  )
}

export const pages = {
  appearance: [Appearance, 'menu'],
  list: [List, 'list-order'],
  lyric_desktop: [LyricDesktop, 'lyric-on'],
  player: [Player, 'play-outline'],
  netease: [NetEase, 'music_time'],
  sources: [Sources, 'album'],
  download: [Download, 'download-2'],
  backup: [Backup, 'sd-card'],
  advanced: [Advanced, 'setting'],
  version: [VersionAbout, 'available_updates'],
} as const

export type SettingScreenIds = keyof typeof pages
export const groups = [
  ['setting_group_app', ['appearance', 'list', 'lyric_desktop']],
  ['setting_group_music', ['player', 'netease', 'sources']],
  ['setting_group_data', ['download', 'backup', 'advanced']],
  ['setting_group_about', ['version']],
] as const

export const SETTING_SCREENS = Object.keys(pages) as SettingScreenIds[]
export type SubPage = 'player_style' | 'player_wallpaper' | { style: LX.AppSetting['playDetail.style'] }
export type OpenSubPage = (page: SubPage) => void

export interface LayoutProps {
  selected: SettingScreenIds | null
  onSelect: (id: SettingScreenIds) => void
  page?: SubPage
  open: OpenSubPage
}

export default function Main({ id, page, open }: Pick<LayoutProps, 'page' | 'open'> & { id: SettingScreenIds }) {
  if (page === 'player_wallpaper') return <CustomBg forPlayer />
  if (page === 'player_style') return <StylePicker open={open} />
  if (page) return <StyleDetail style={page.style} />
  const Page = pages[id][0]
  return <Page open={open} />
}
