import Basic, { Appearance, NetEase, Sources } from './settings/Basic'
import Player from './settings/Player'
import LyricDesktop from './settings/LyricDesktop'
import List from './settings/List'
import Download from './settings/Download'
import Sync from './settings/Sync'
import Backup from './settings/Backup'
import Other from './settings/Other'
import Version from './settings/Version'
import About from './settings/About'

export const pages = {
  player: [Player, 'play-outline', 'setting_h_player'],
  lyric_desktop: [LyricDesktop, 'lyric-on'],
  netease: [NetEase, 'music_time', 'setting_h_netease'],
  sources: [Sources, 'album', 'setting_h_sources'],
  appearance: [Appearance, 'menu', 'setting_h_appearance'],
  list: [List, 'list-order'],
  basic: [Basic, 'setting', 'setting_h_basic'],
  download: [Download, 'download-2'],
  sync: [Sync, 'list-loop'],
  backup: [Backup, 'sd-card'],
  other: [Other, 'slider', 'setting_h_other'],
  version: [Version, 'available_updates'],
  about: [About, 'help'],
} as const

export type SettingScreenIds = keyof typeof pages
export const groups = [
  ['setting_group_music', ['player', 'lyric_desktop', 'netease', 'sources']],
  ['setting_group_app', ['appearance', 'list', 'basic']],
  ['setting_group_data', ['download', 'sync', 'backup', 'other', 'version', 'about']],
] as const

export const SETTING_SCREENS = Object.keys(pages) as SettingScreenIds[]

export interface LayoutProps {
  selected: SettingScreenIds | null
  onSelect: (id: SettingScreenIds) => void
  onBack: () => void
}

export default function Main({ id }: { id: SettingScreenIds }) {
  const Page = pages[id][0]
  return <Page />
}
