import { useHeaderTopInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { ScrollView, View } from 'react-native'
import { Appearance, NetEase, Sources, Advanced } from './settings/Basic'
import Player from './settings/Player'
import LyricDesktop from './settings/LyricDesktop'
import List from './settings/List'
import Download from './settings/Download'
import Maintenance from './settings/Other'
import Section from './components/Section'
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
  appearance: [Appearance, 'palette', '#168FFF', '#61BBFF'],
  list: [List, 'queue-list', '#8754FF', '#B596FF'],
  lyric_desktop: [LyricDesktop, 'lyric-lines', '#F34194', '#FF80BE'],
  player: [Player, 'wave', '#00BBA6', '#36E4D0'],
  netease: [NetEase, 'tab-netease', '#FF424D', '#FF7882'],
  sources: [Sources, 'layers', '#536CFF', '#8EABFF'],
  download: [Download, 'download-tray', '#09BD71', '#42E59E'],
  backup: [Backup, 'backup', '#009BFF', '#51C7FF'],
  storage: [Maintenance, 'storage', '#FF9115', '#FFBC54'],
  advanced: [Advanced, 'flask', '#A34BFA', '#CA8EFF'],
  version: [VersionAbout, 'info-circle', '#00AAEC', '#56D9FF'],
} as const

export type SettingScreenIds = keyof typeof pages
export const groups = [
  ['setting_group_app', ['appearance', 'list', 'lyric_desktop']],
  ['setting_group_music', ['player', 'netease', 'sources']],
  ['setting_group_data', ['download', 'backup', 'storage', 'advanced']],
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
  if (page === 'player_wallpaper') return <Section><CustomBg forPlayer /></Section>
  if (page === 'player_style') return <Section><StylePicker open={open} /></Section>
  if (page) return <Section><StyleDetail style={page.style} /></Section>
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
            contentContainerStyle={wide ? { padding: 15 } : { paddingTop: paddingTop + 10, paddingHorizontal: 16, paddingBottom: 112 }}
          >
            <Main id={id} page={page} open={open} />
          </ScrollView>
        </View>
      ))}
    </>
  )
}
