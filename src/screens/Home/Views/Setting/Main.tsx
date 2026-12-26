import { useHeaderTopInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { ScrollView, View } from 'react-native'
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
  path: SubPage[]
  open: OpenSubPage
}

function Main({ id, page, open }: { id: SettingScreenIds, page?: SubPage, open: OpenSubPage }) {
  if (page === 'player_wallpaper') return <CustomBg forPlayer />
  if (page === 'player_style') return <StylePicker open={open} />
  if (page) return <StyleDetail style={page.style} />
  const Page = pages[id][0]
  return <Page open={open} />
}

export default function SettingPages({ id, path, open, wide }: Pick<LayoutProps, 'path' | 'open'> & {
  id: SettingScreenIds
  wide?: boolean
}) {
  const paddingTop = useHeaderTopInset()
  return (
    <>
      {[undefined, ...path].map((page, depth) => (
        <View
          key={typeof page === 'object' ? page.style : page ?? id}
          style={{ flex: 1, display: depth === path.length ? 'flex' : 'none' }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={wide ? { padding: 15 } : { paddingTop, paddingHorizontal: 15, paddingBottom: 96 }}
          >
            <Main id={id} page={page} open={open} />
          </ScrollView>
        </View>
      ))}
    </>
  )
}
