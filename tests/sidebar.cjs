const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function load(source, mocks = {}) {
  const code = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText
  const exports = {}
  new Function('require', 'exports', code)(key => mocks[key], exports)
  return exports
}

const constants = fs.readFileSync('src/config/constant.ts', 'utf8')
const menuSource = constants.match(/export const NAV_MENUS = \[[\s\S]*?\] as const/)[0]
const { NAV_MENUS } = load(menuSource)

// OneDrive removed from active navigation menus; new 4-Tab IDs registered.
const navIds = NAV_MENUS.map(item => item.id)
assert.equal(navIds.includes('nav_onedrive'), false)
for (const required of ['nav_mine', 'nav_liked_songs', 'nav_download', 'nav_daily_rec', 'nav_local_music']) {
  assert.equal(navIds.includes(required), true, `Missing NAV_MENUS id: ${required}`)
}

// 5-Category push-aside drawer & routing model tests.
const tabs = load(fs.readFileSync('src/screens/Home/tabs.ts', 'utf8'), {
  '@/config/constant': { NAV_MENUS },
})

assert.deepEqual(
  tabs.PRIMARY_TABS.map(item => item.id),
  ['discover', 'netease', 'library', 'mine'],
)
assert.deepEqual(
  tabs.DRAWER_CATEGORIES.map(item => item.id),
  ['discover', 'netease', 'library', 'mine', 'setting'],
)
assert.equal(tabs.getDrawerCategoryForNavId('nav_setting'), 'setting')
assert.equal(tabs.getDrawerCategoryForNavId('nav_local_music'), 'library')
assert.equal(tabs.isHeaderBackNavId('nav_search'), true)
assert.equal(tabs.isHeaderBackNavId('nav_setting'), true)
assert.equal(tabs.isHeaderBackNavId('nav_liked_songs'), true)
for (const tab of tabs.PRIMARY_TABS) {
  for (const navId of tab.navIds) {
    assert.equal(tabs.isHeaderBackNavId(navId), false, navId)
    assert.equal(tabs.getBackTargetNavId('nav_setting', navId), navId)
  }
}
assert.equal(tabs.getSearchScope('nav_top'), 'discover')
assert.equal(tabs.getSearchScope('nav_my_playlist'), 'netease')
assert.equal(tabs.getSearchScope('nav_followed_artists'), 'netease')
assert.equal(tabs.getSearchScope('nav_liked_songs'), null)
assert.equal(tabs.getSearchScope('nav_mine'), null)
assert.equal(tabs.getPrimaryTabForNavId('nav_daily_rec'), 'discover')
assert.equal(tabs.getPrimaryTabForNavId('nav_songlist'), 'discover')
assert.equal(tabs.getPrimaryTabForNavId('nav_top'), 'discover')
assert.equal(tabs.getPrimaryTabForNavId('nav_my_playlist'), 'netease')
assert.equal(tabs.getPrimaryTabForNavId('nav_liked_songs'), 'netease')
assert.equal(tabs.getPrimaryTabForNavId('nav_followed_artists'), 'netease')
assert.equal(tabs.getPrimaryTabForNavId('nav_subscribed_albums'), 'netease')
assert.equal(tabs.getPrimaryTabForNavId('nav_local_music'), 'library')
assert.equal(tabs.getPrimaryTabForNavId('nav_love'), 'library')
assert.equal(tabs.getPrimaryTabForNavId('nav_download'), 'library')
assert.equal(tabs.getPrimaryTabForNavId('nav_mine'), 'mine')
assert.equal(tabs.getPrimaryTabForNavId('nav_search'), null)
assert.equal(tabs.getPrimaryTabForNavId('nav_setting'), null)

assert.equal(tabs.isOverlayNavId('nav_search'), true)
assert.equal(tabs.isOverlayNavId('nav_setting'), true)
assert.equal(tabs.isOverlayNavId('nav_listening_rank'), true)
assert.equal(tabs.isOverlayNavId('nav_play_history'), true)
assert.equal(tabs.isOverlayNavId('nav_daily_rec'), false)
assert.equal(tabs.isOverlayNavId('nav_mine'), false)

// Startup tab resolution tests.
assert.equal(tabs.resolveStartupNavId('discover', 'nav_mine'), 'nav_daily_rec')
assert.equal(tabs.resolveStartupNavId('netease', 'nav_daily_rec'), 'nav_my_playlist')
assert.equal(tabs.resolveStartupNavId('library', 'nav_daily_rec'), 'nav_local_music')
assert.equal(tabs.resolveStartupNavId('mine', 'nav_daily_rec'), 'nav_mine')
assert.equal(tabs.resolveStartupNavId('last', 'nav_top'), 'nav_top')
assert.equal(tabs.resolveStartupNavId('last', 'nav_liked_songs'), 'nav_liked_songs')
assert.equal(tabs.resolveStartupNavId('last', 'nav_download'), 'nav_download')
assert.equal(tabs.resolveStartupNavId('last', 'nav_play_history'), 'nav_mine')
assert.equal(tabs.resolveStartupNavId('last', 'nav_listening_rank'), 'nav_mine')
assert.equal(tabs.resolveStartupNavId('last', 'nav_onedrive'), 'nav_daily_rec')
assert.equal(tabs.resolveStartupNavId('last', 'nav_search'), 'nav_daily_rec')
assert.equal(tabs.resolveStartupNavId('last', 'nav_setting'), 'nav_daily_rec')
assert.equal(tabs.resolveStartupNavId('last', null), 'nav_daily_rec')

// Back navigation target resolution tests.
assert.equal(tabs.getBackTargetNavId('nav_listening_rank', 'nav_daily_rec'), 'nav_mine')
assert.equal(tabs.getBackTargetNavId('nav_play_history', 'nav_love'), 'nav_mine')
assert.equal(tabs.getBackTargetNavId('nav_search', 'nav_my_playlist'), 'nav_my_playlist')
assert.equal(tabs.getBackTargetNavId('nav_search', 'nav_onedrive'), 'nav_daily_rec')
assert.equal(tabs.getBackTargetNavId('nav_daily_rec', 'nav_mine'), null)
assert.equal(tabs.getBackTargetNavId('nav_mine', 'nav_daily_rec'), null)

// Local music 4D grouping tests.
const grouping = load(fs.readFileSync('src/screens/Home/Views/LocalMusic/grouping.ts', 'utf8'))
const sampleEntries = [
  {
    musicInfo: {
      id: 'local_1',
      name: '海边城',
      singer: '洛天依',
      meta: { albumName: '海边城', filePath: '/storage/emulated/0/Music/Vocaloid/haibian.flac', picUrl: 'file:///a.jpg' },
    },
    modifiedAt: 1,
    bitrate: 900,
  },
  {
    musicInfo: {
      id: 'local_2',
      name: '勾指起誓',
      singer: '洛天依',
      meta: { albumName: '十年', filePath: '/storage/emulated/0/Music/Vocaloid/gouzhi.mp3', picUrl: '' },
    },
    modifiedAt: 2,
    bitrate: 320,
  },
  {
    musicInfo: {
      id: 'local_3',
      name: '成都',
      singer: '赵雷',
      meta: { albumName: '', filePath: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2FFolk%2Fchengdu.mp3', picUrl: '' },
    },
    modifiedAt: 3,
    bitrate: 128,
  },
]

const byArtists = grouping.groupLocalEntries(sampleEntries, 'artists')
assert.equal(byArtists.length, 2)
assert.equal(byArtists[0].title, '洛天依')
assert.equal(byArtists[0].count, 2)
assert.equal(byArtists[0].pic, 'file:///a.jpg')
assert.equal(byArtists[1].title, '赵雷')

const byAlbums = grouping.groupLocalEntries(sampleEntries, 'albums')
assert.equal(byAlbums.length, 3)
assert.equal(byAlbums.some(item => item.title === '未知专辑'), true)

const byFolders = grouping.groupLocalEntries(sampleEntries, 'folders')
assert.equal(byFolders.length, 2)
assert.equal(byFolders[0].title, 'Vocaloid')
assert.equal(byFolders[0].count, 2)
assert.equal(byFolders[1].title, 'Folk')

// Settings directory and localized titles/subtitles.
const settingMain = fs.readFileSync('src/screens/Home/Views/Setting/Main.tsx', 'utf8')
const groupsBlock = settingMain.match(/export const groups = \[[\s\S]*?\] as const/)[0]
const { groups } = load(groupsBlock)
assert.deepEqual(groups, [
  ['setting_group_app', ['appearance', 'list', 'lyric_desktop']],
  ['setting_group_music', ['player', 'netease', 'sources']],
  ['setting_group_data', ['download', 'backup', 'storage', 'advanced']],
  ['setting_group_about', ['version']],
])

// OneDrive UI entry points removed.
assert.equal(fs.existsSync('src/screens/Home/Views/OneDrive/index.tsx'), false)
const dlSelector = fs.readFileSync('src/components/DownloadTargetSelector.tsx', 'utf8')
assert.equal(dlSelector.includes('下载到 OneDrive'), false)

// i18n keys check across zh-cn, zh-tw, en-us.
const requiredKeys = [
  ...groups.flatMap(([key, ids]) => [key, ...ids.flatMap(id => [`setting_${id}`, `setting_h_${id}`])]),
  'setting_player_style',
  'setting_player_wallpaper',
  'setting_style_default',
  'setting_style_circle',
  'setting_style_immersive',
  'setting_style_portrait_hint',
  'play_detail_spin_circle_only',
  'tab_discover',
  'tab_netease',
  'tab_library',
  'tab_mine',
  'nav_mine',
  'nav_liked_songs',
  'nav_download',
  'setting_startup_tab',
  'setting_startup_tab_last',
  'search_netease_only',
  'search_local_music',
  'search_in_playlist',
  'search_no_matches',
  'local_view_songs',
  'local_view_albums',
  'local_view_artists',
  'local_view_folders',
  'mine_listening_archive_title',
  'mine_listening_archive_subtitle',
  'song_info',
  'song_info_first_listen',
  'song_info_play_count',
  'song_info_details',
  'song_info_loading',
  'song_info_first_meet',
  'song_info_record_tip',
  'song_info_untracked_tip',
  'song_info_no_duration',
  'song_info_duration_sec',
  'song_info_duration_min',
  'song_info_duration_hour',
  'song_info_field_name',
  'song_info_field_singer',
  'song_info_field_album',
  'song_info_field_source',
  'song_info_field_interval',
  'song_info_field_path',
  'song_info_unknown_singer',
  'theme_tianyi',
  'drawer_theme_system',
  'play_detail_page_info',
  'play_detail_page_cover',
  'play_detail_page_lyric',
  'play_detail_quick_controls',
  'play_detail_from_album',
  'play_detail_artists',
  'play_detail_audio_info',
  'play_detail_queue_title',
  'play_detail_queue_swipe_down',
  'play_detail_queue_clear',
  'play_detail_queue_clear_confirm',
  'play_detail_queue_empty',
  'play_detail_queue_removed',
  'play_detail_cover_spin',
  'play_detail_desktop_lyric',
  'play_detail_sleep_timer',
  'play_detail_playback_setting',
  'play_detail_field_quality',
  'play_detail_quality_local',
  'play_detail_quality_stream',
  'play_detail_quality_flac',
  'play_detail_quality_128k',
  'play_detail_source_wy',
  'play_detail_source_kw',
  'play_detail_source_kg',
  'play_detail_source_tx',
  'play_detail_source_mg',
  'play_detail_source_local',
  'tab_setting',
  'drawer_open_menu',
  'drawer_toggle_theme',
  'drawer_account_entry',
  'play_detail_queue_swipe_hint',
  'play_detail_queue_back_cover',
  'play_detail_local_fav_added',
  'play_detail_local_fav_removed',
  'play_detail_shortcut_mode',
  'play_detail_shortcut_comment',
  'play_detail_shortcut_queue',
  'play_detail_shortcut_timer',
  'play_detail_shortcut_info',
  'play_detail_shortcut_lyric',
  'play_detail_shortcut_download',
  'play_detail_shortcut_add',
  'play_detail_shortcut_desktop_lyric',
  'setting_play_detail_shortcuts',
  'setting_play_detail_shortcuts_desc',
  'setting_play_detail_shortcuts_online',
  'setting_play_detail_shortcuts_local',
  'setting_play_detail_shortcuts_empty',
  'setting_play_detail_shortcuts_reset',
  'local_shuffle_play',
  'local_locate_playing',
  'drawer_theme_dark',
  'drawer_theme_light',
  'mini_player_idle_tip',
  'setting_mini_player_style',
  'setting_mini_player_floating',
  'setting_mini_player_classic',
  'setting_basic_hide_statusbar',
  'setting_basic_hide_statusbar_tip',
]
const lyricTitles = { 'zh-cn': '歌词', 'zh-tw': '歌詞', 'en-us': 'Lyrics' }
for (const [locale, lyricTitle] of Object.entries(lyricTitles)) {
  const langFile = `src/lang/${locale}.json`
  const dict = JSON.parse(fs.readFileSync(langFile, 'utf8'))
  assert.equal(dict.setting_lyric_desktop, lyricTitle)
  assert.equal('nav_onedrive' in dict, false, `Unexpected nav_onedrive in ${langFile}`)
  for (const key of requiredKeys) {
    assert.equal(typeof dict[key], 'string', `Missing key ${key} in ${langFile}`)
    assert.ok(dict[key].length > 0, `Empty key ${key} in ${langFile}`)
  }
}

// Search overlay resets keyword and result list when leaving nav_search (swipe-back or header back).
const searchViewSrc = fs.readFileSync('src/screens/Home/Views/Search/index.tsx', 'utf8')
const searchTranspiled = ts.transpileModule(searchViewSrc, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React },
  reportDiagnostics: true,
})
assert.equal((searchTranspiled.diagnostics || []).length, 0)
assert.ok(searchViewSrc.includes("neteaseOnly ? 'wy' : info.source"))
assert.ok(searchViewSrc.includes("setSearchState('')"))
assert.match(fs.readFileSync('src/screens/Home/Tabs/TabContainer.tsx', 'utf8'), /navActiveId === 'nav_search' \? \([\s\S]*?<Search neteaseOnly=/)

// 进入歌单详情仅覆盖父列表，返回时不重建标题栏或重新加载结果。
for (const source of [searchViewSrc, fs.readFileSync('src/screens/Home/Views/SongList/Content.tsx', 'utf8')]) {
  assert.doesNotMatch(source, /headerKey|setHeaderKey|if \(selectedList\)\s*\{?\s*return <SonglistDetail/)
  assert.match(source, /pointerEvents=\{selectedList \? 'none' : 'auto'\}[\s\S]*?<List ref=\{listRef\}[\s\S]*?StyleSheet\.absoluteFill[\s\S]*?<SonglistDetail/)
}

// 明暗模式与选色彼此独立，天依蓝是默认预设。
const defaultSettingSrc = fs.readFileSync('src/config/defaultSetting.ts', 'utf8')
const defaults = load(defaultSettingSrc).default
assert.equal(defaults['theme.mode'], 'system')
assert.equal(defaults['theme.colorSource'], 'custom')
assert.equal(defaults['theme.accentColor'], '#66CCFF')

// Stage 1 customizable PlayDetail bottom shortcut bar unit tests (0-5 items, online vs local).
const shortcuts = load(fs.readFileSync('src/screens/PlayDetail/shortcuts.ts', 'utf8'))
assert.deepEqual(
  shortcuts.parsePlayDetailShortcuts('["mode","comment","queue"]'),
  ['mode', 'comment', 'queue'],
)
assert.deepEqual(
  shortcuts.parsePlayDetailShortcuts('["mode","mode","invalid","timer","info","lyric","queue","add"]'),
  ['mode', 'timer', 'info', 'lyric', 'queue'],
)
assert.deepEqual(
  shortcuts.parsePlayDetailShortcuts('[]'),
  [],
)
assert.deepEqual(
  shortcuts.parsePlayDetailShortcuts('{bad json', shortcuts.DEFAULT_LOCAL_SHORTCUTS),
  ['mode', 'timer', 'queue'],
)
assert.deepEqual(
  shortcuts.togglePlayDetailShortcut(['mode', 'comment', 'queue'], 'comment'),
  ['mode', 'queue'],
)
assert.deepEqual(
  shortcuts.togglePlayDetailShortcut(['mode', 'comment', 'queue', 'timer', 'info'], 'lyric'),
  ['mode', 'comment', 'queue', 'timer', 'info'],
)
assert.deepEqual(
  shortcuts.movePlayDetailShortcut(['mode', 'comment', 'queue'], 2, -1),
  ['mode', 'queue', 'comment'],
)
assert.deepEqual(
  shortcuts.resolveVisiblePlayDetailShortcuts(
    ['mode', 'comment', 'download', 'queue'],
    { isLocal: true, isOneDrive: false, downloadEnable: true },
  ),
  ['mode', 'queue'],
)
assert.deepEqual(
  shortcuts.resolveVisiblePlayDetailShortcuts(
    ['mode', 'comment', 'download', 'queue'],
    { isLocal: false, isOneDrive: false, downloadEnable: false },
  ),
  ['mode', 'comment', 'queue'],
)

// Morphing cover geometry unit tests (0px MiniPlayer <-> PlayDetail alignment).
const coverGeomMod = load(fs.readFileSync('src/screens/PlayDetail/coverGeometry.ts', 'utf8'))
const geomStd = coverGeomMod.computeMorphCoverGeometry(390, 844, 34)
assert.equal(geomStd.collapsed.size, 40)
assert.equal(geomStd.collapsed.left, 24)
assert.equal(geomStd.collapsed.radius, 9)
assert.equal(geomStd.expanded.radius, 20)
assert.equal(geomStd.expanded.size, 336)
assert.equal(geomStd.expanded.left, (390 - geomStd.expanded.size) / 2)
assert.equal(geomStd.deltaX, geomStd.collapsed.cx - geomStd.expanded.cx)
assert.equal(geomStd.deltaY, geomStd.collapsed.cy - geomStd.expanded.cy)
assert.ok(geomStd.minScale > 0.1 && geomStd.minScale < 0.25)

const floating = coverGeomMod.computeMiniPlayerGeometry('floating', 48)
assert.deepEqual(floating, {
  classic: false, marginH: 14, bottom: 14, height: 58, radius: 29, safeBottom: 0, listInset: 96,
})
assert.deepEqual(coverGeomMod.computeMorphCoverGeometry(390, 844, 34, floating), geomStd)
for (const inset of [0, 24, 48]) {
  const mini = coverGeomMod.computeMiniPlayerGeometry('classic', inset)
  assert.deepEqual(mini, {
    classic: true, marginH: 0, bottom: 0, height: 58 + inset, radius: 0,
    safeBottom: inset, listInset: 58 + inset,
  })
  const { collapsed, expanded, deltaX, deltaY, minScale } =
    coverGeomMod.computeMorphCoverGeometry(360, 620, 24, mini)
  assert.equal(collapsed.left, 10)
  assert.equal(collapsed.top, 620 - mini.height + 9)
  assert.equal(expanded.cx + deltaX, collapsed.cx)
  assert.equal(expanded.cy + deltaY, 620 - inset - 29)
  assert.equal(expanded.size * minScale, collapsed.size)
  assert.deepEqual(expanded, coverGeomMod.computeMorphCoverGeometry(360, 620 - inset, 24).expanded)
}

const oddScreen = coverGeomMod.computeMorphCoverGeometry(391, 845, 24, coverGeomMod.computeMiniPlayerGeometry('classic', 24))
assert.equal(oddScreen.expanded.cx, 391 / 2)
assert.equal(oddScreen.expanded.cy, 24 + 48 + oddScreen.coverAreaHeight / 2)

const geomSmall = coverGeomMod.computeMorphCoverGeometry(320, 540, 24)
assert.equal(geomSmall.expanded.size, 156)
assert.equal(geomSmall.coverAreaHeight, 172)

const geomCompact = coverGeomMod.computeMorphCoverGeometry(360, 460, 24)
assert.equal(geomCompact.collapsed.top, 460 - 14 - 58 + (58 - 40) / 2)
assert.equal(geomCompact.expanded.size, 76)
assert.deepEqual([479, 480].map(h => coverGeomMod.computeMorphCoverGeometry(360, h, 24).expanded.size), [95, 96])

// Stage 1 TSX/TS syntax & architecture checks.
for (const file of [
  'src/components/common/FrostedGlass.tsx',
  'src/components/common/MorphClip.tsx',
  'src/components/common/OpticalBlur.tsx',
  'src/screens/Home/tabs.ts',
  'src/screens/Home/Vertical/homeOverlayBridge.ts',
  'src/screens/Home/Vertical/PushDrawer.tsx',
  'src/screens/Home/Vertical/Header.tsx',
  'src/screens/Home/Vertical/Content.tsx',
  'src/screens/Home/Vertical/MorphingPlayerSheet.tsx',
  'src/screens/Home/Vertical/index.tsx',
  'src/screens/Home/Horizontal/Aside.tsx',
  'src/screens/Home/Views/LocalMusic/index.tsx',
  'src/screens/Home/Views/DailyRec/index.tsx',
  'src/screens/Home/Views/Setting/settings/Basic/IsHideStatusBar.tsx',
  'src/screens/Home/Views/Setting/settings/Basic/index.tsx',
  'src/screens/Home/Views/Setting/settings/Theme/CustomBg.tsx',
  'src/screens/Home/Views/Setting/settings/Theme/PlayerStyle.tsx',
  'src/screens/Home/Views/Setting/settings/Player/PlayDetailShortcuts.tsx',
  'src/components/PageContent.tsx',
  'src/components/SizeView.tsx',
  'src/components/common/StatusBar.tsx',
  'src/components/player/PlayerBar/index.tsx',
  'src/screens/PlayDetail/shortcuts.ts',
  'src/screens/PlayDetail/coverGeometry.ts',
  'src/screens/PlayDetail/Vertical/components/CoverBackdrop.tsx',
  'src/screens/PlayDetail/Vertical/components/usePlayMode.ts',
  'src/screens/PlayDetail/Vertical/SongInfoPage.tsx',
  'src/screens/PlayDetail/Vertical/QueueSheet.tsx',
  'src/screens/PlayDetail/Vertical/index.tsx',
  'src/screens/PlayDetail/Vertical/Lyric.tsx',
  'src/screens/PlayDetail/Vertical/Pic.tsx',
  'src/components/player/ProgressBar.tsx',
]) {
  const src = fs.readFileSync(file, 'utf8')
  const out = ts.transpileModule(src, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React },
    reportDiagnostics: true,
  })
  assert.equal((out.diagnostics || []).length, 0, `TSX diagnostics in ${file}`)
}
const queueSheetSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/QueueSheet.tsx', 'utf8')
assert.match(queueSheetSrc, /row: \{\s*height: 56,[^}]*marginBottom: 4,/)
assert.match(queueSheetSrc, /listContent: \{\s*paddingTop: 4,/)
// 390×844 @3x，字号倍率 1.2。每个尺寸分别取整后再乘倍率。
const { getItemLayout } = load(
  'const styles = { row: { height: 57 * 1.2, marginBottom: 4.8 }, listContent: { paddingTop: 4.8 } }\n' +
    'export ' + queueSheetSrc.match(/function getItemLayout[\s\S]*?\n\}/)[0],
)
const step = 57 * 1.2 + 4.8
assert.deepEqual(getItemLayout(null, 100), { length: step, offset: 4.8 + step * 100, index: 100 })

assert.ok(queueSheetSrc.includes('listId === LIST_IDS.TEMP'))
assert.ok(queueSheetSrc.includes('myListMusicUpdate'))
assert.ok(queueSheetSrc.includes('clearTempPlayeList()'))
assert.ok(queueSheetSrc.includes('playerActions.setPlayMusicInfo('))
assert.equal(queueSheetSrc.includes('clearListMusics([listId])'), false)
assert.equal(queueSheetSrc.includes('removeListMusics(listId'), false)
assert.equal(queueSheetSrc.includes('playerState.playMusicInfo.listId ='), false)

// Stage 1 home push-aside drawer, unified morphing player sheet & overlay PlayDetail checks.
const homeVerticalSrc = fs.readFileSync('src/screens/Home/Vertical/index.tsx', 'utf8')
assert.equal(homeVerticalSrc.includes('BottomTabBar'), false)
assert.equal(homeVerticalSrc.includes('FloatingMiniPlayer'), false)
assert.equal(fs.existsSync('src/screens/Home/Vertical/FloatingMiniPlayer.tsx'), false)
assert.ok(homeVerticalSrc.includes('PushDrawer'))
assert.ok(homeVerticalSrc.includes('MorphingPlayerSheet'))
assert.ok(homeVerticalSrc.includes('HomeExpandProgressContext'))
assert.ok(homeVerticalSrc.includes('Animated.spring'))
assert.ok(homeVerticalSrc.includes('stiffness: 265'))
assert.ok(homeVerticalSrc.includes('stiffness: 295'))
assert.ok(homeVerticalSrc.includes('overshootClamping: true'))
assert.ok(homeVerticalSrc.includes('registerHomeOverlayHandlers'))

const morphSheetSrc = fs.readFileSync('src/screens/Home/Vertical/MorphingPlayerSheet.tsx', 'utf8')
assert.ok(morphSheetSrc.includes('<MorphClip'))
assert.ok(morphSheetSrc.includes('overlayMode'))
assert.ok(morphSheetSrc.includes('overlayOwnsStatusBar={player.ownsStatusBar}'))
assert.ok(morphSheetSrc.includes('computeMorphCoverGeometry'))
assert.ok(morphSheetSrc.includes('transition="none"'))
assert.match(morphSheetSrc, /<GestureHost\s+collapsable=\{false\}/)
for (const layer of ['gestureHost', 'morphClip', 'playDetail', 'mini']) {
  assert.ok(morphSheetSrc.includes(`pointerEvents={pointerEvents.${layer}}`))
}
assert.ok(morphSheetSrc.includes('StyleSheet.create('))
assert.equal(morphSheetSrc.includes('createStyle('), false, 'MorphingPlayerSheet must use raw dp StyleSheet.create to match MorphClipView')
assert.ok(morphSheetSrc.includes('coverBorderRadius'))
assert.ok(morphSheetSrc.includes('coverElevation'))
assert.ok(morphSheetSrc.includes('MiniPlayerBar'))
assert.ok(morphSheetSrc.includes("pointerEvents === 'auto' ? <MiniCapsuleProgressBar /> : null"))

const pushDrawerSrc = fs.readFileSync('src/screens/Home/Vertical/PushDrawer.tsx', 'utf8')
assert.ok(pushDrawerSrc.includes('translateX'))
assert.ok(pushDrawerSrc.includes("theme['c-main-background']"))

// Stage 1 PlayDetail 02a/02b, 4-way gestures, optical blur lyrics & same-canvas queue checks.
const playDetailVerticalSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/index.tsx', 'utf8')
assert.ok(playDetailVerticalSrc.includes('styles.trackTitleWrap'))
assert.ok(playDetailVerticalSrc.includes('onMoveShouldSetPanResponderCapture'))
assert.ok(playDetailVerticalSrc.includes("gestureModeRef.current = 'queue'"))
assert.ok(playDetailVerticalSrc.includes("gestureModeRef.current = 'dismiss'"))
assert.ok(playDetailVerticalSrc.includes('queueTrackY'))
// 两层弹窗按任意顺序卸载，最后一层关闭后才恢复底层手势。
{
  const source = fs.readFileSync('src/components/common/Modal.tsx', 'utf8')
  const { isModalVisible, trackModalVisibility } = load(
    source.match(/let visibleModalCount[\s\S]*?function trackModalVisibility[\s\S]*?\n\}/)[0] +
      '\nexport { trackModalVisibility }',
  )
  trackModalVisibility(false)
  assert.equal(isModalVisible(), false)
  const first = trackModalVisibility(true)
  const second = trackModalVisibility(true)
  first()
  assert.equal(isModalVisible(), true)
  second()
  assert.equal(isModalVisible(), false)
  for (const host of [homeVerticalSrc, morphSheetSrc, playDetailVerticalSrc]) {
    assert.match(host, /onMoveShouldSetPanResponderCapture: [^\n]*\{\s*if \(isModalVisible\(\)\) return false/)
  }
  assert.match(morphSheetSrc, /onStartShouldSetPanResponderCapture: [^\n]*\{\s*if \(isModalVisible\(\)\) return false/)
}
const runtimeSrc = fs.readFileSync('src/navigation/screenRuntime.ts', 'utf8')
assert.ok(fs.readFileSync('src/components/common/StatusBar.tsx', 'utf8').includes('Navigation.mergeOptions(componentId'))
assert.ok(runtimeSrc.includes('registerComponentDidAppearListener'))
assert.ok(playDetailVerticalSrc.includes('usePlayerWindow(componentId'))
assert.ok(playDetailVerticalSrc.includes('resolveVisiblePlayDetailShortcuts'))
assert.ok(playDetailVerticalSrc.includes('styles.purePlayBtn'))
assert.equal(playDetailVerticalSrc.includes('borderRadius: cardRadius'), false)
assert.equal(playDetailVerticalSrc.includes("from 'react-native-pager-view'"), false)
assert.equal(playDetailVerticalSrc.includes('componentIds.comment'), false)
assert.equal(playDetailVerticalSrc.includes('<RNStatusBar'), false)

const lyricSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/Lyric.tsx', 'utf8')
const sliderSrc = fs.readFileSync(
  'src/screens/PlayDetail/components/SettingPopup/settings/SettingLrcFontSize.tsx', 'utf8',
)
assert.ok(sliderSrc.includes("minimumValue={direction === 'vertical' ? 120 : 100}"))
assert.ok(lyricSrc.includes('Math.max(120, Math.min(newSize, 300))'))
assert.ok(lyricSrc.includes('Math.max(lrcFontSize / 10, 12)'))

const { getScrollTarget } = load('export ' + lyricSrc.match(/function getScrollTarget[\s\S]*?\n\}/)[0])
assert.equal(getScrollTarget([40, 60, 80], 1, 100, 300), 50)
assert.equal(getScrollTarget([40, , 80], 2, 100, 300), null)
assert.equal(getScrollTarget([40, NaN], 1, 100, 300), null)
assert.equal(getScrollTarget([40], 0, 100, NaN), null)

const pageSrc = fs.readFileSync('src/components/PageContent.tsx', 'utf8')
const { getMaskStyle } = load('export ' + pageSrc.match(/function getMaskStyle[\s\S]*?\n\}/)[0])
for (const color of ['#abc', '#aabbcc', 'rgb(170, 187, 204)']) {
  assert.deepEqual(getMaskStyle(color, 0.5), { backgroundColor: 'rgba(170, 187, 204, 0.5)' })
}
assert.deepEqual(getMaskStyle('rgba(1, 2, 3, 0.5)', 0.5), { backgroundColor: 'rgba(1, 2, 3, 0.25)' })
assert.deepEqual(getMaskStyle('white', 0.5), { backgroundColor: 'white', opacity: 0.5 })

assert.ok(lyricSrc.includes('OpticalBlur'))
assert.equal(lyricSrc.includes('textShadowRadius'), false)

const picSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/Pic.tsx', 'utf8')
assert.ok(picSrc.includes('spinValue.setValue(0)'))
assert.ok(picSrc.includes('transform: isCoverSpin ? [{ rotate: spin }] : []'))

const horizontalPicSrc = fs.readFileSync('src/screens/PlayDetail/Horizontal/Pic.tsx', 'utf8')
assert.ok(horizontalPicSrc.includes("useSettingValue('playDetail.style') === 'circle'"))
assert.ok(horizontalPicSrc.includes('borderRadius: circle ? imgWidth / 2'))

const progressBarSrc = fs.readFileSync('src/components/player/ProgressBar.tsx', 'utf8')
assert.ok(progressBarSrc.includes('onPanResponderTerminate'))
assert.ok(progressBarSrc.includes('onPanResponderTerminationRequest'))
assert.ok(progressBarSrc.includes('onDragStateChange'))

const coverBackdropSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/components/CoverBackdrop.tsx', 'utf8')
assert.ok(coverBackdropSrc.includes('usePlayerMusicInfo'))
assert.ok(coverBackdropSrc.includes('extractCoverColors'))
assert.ok(coverBackdropSrc.includes('TYFlowBackgroundView'))
assert.ok(coverBackdropSrc.includes('isLight={isLightCover}'))
assert.ok(coverBackdropSrc.includes('backdropSvgSeq'))
const { usesImmersiveBackdropCover } = load(coverBackdropSrc.match(/export function usesImmersiveBackdropCover[\s\S]*?\n\}/)[0])
for (const [style, mode, path, url, expected] of [
  ['immersive', 'followUi', '/old.jpg', '/cover.jpg', true],
  ['immersive', 'custom', '', '/cover.jpg', true],
  ['immersive', 'custom', '/wall.jpg', '/cover.jpg', false],
  ['immersive', 'darkFlow', '', '', false],
  ['immersive', 'followUi', '', null, false],
  ['circle', 'followUi', '', '/cover.jpg', false],
]) assert.equal(usesImmersiveBackdropCover(style, mode, path, url), expected)
const styleSrc = fs.readFileSync('src/screens/Home/Views/Setting/settings/Theme/PlayerStyle.tsx', 'utf8')
for (const source of [picSrc, morphSheetSrc, styleSrc]) assert.ok(source.includes('usesImmersiveBackdropCover('))
assert.match(styleSrc, /if \(current\) updateSetting\(\{ 'playDetail.dynamicFlow': value \}\)\s+else setDraft/)
assert.match(styleSrc, /if \(current\) updateSetting\(\{ 'playDetail.immersiveAutoTone': value \}\)\s+else setDraft/)
assert.match(styleSrc, /updateSetting\(\{\s*'playDetail.style': style,\s*'playDetail.dynamicFlow': dynamicFlow,\s*\.\.\.\(style === 'immersive' && \{ 'playDetail.immersiveAutoTone': immersiveAutoTone \}\)/)

assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/CoverColorExtractor.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FlowBackgroundView.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FlowBackgroundViewManager.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FrostedGlassView.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FrostedGlassViewManager.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/OpticalBlurView.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/OpticalBlurViewManager.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/MorphClipView.java'))
assert.ok(fs.existsSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/MorphClipViewManager.java'))

const morphClipJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/MorphClipView.java', 'utf8')
const morphClipJavaNoComments = morphClipJava.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
assert.ok(morphClipJava.includes('extends ReactViewGroup'))
assert.equal(morphClipJavaNoComments.includes('setBackground('), false, 'MorphClipView must not call ReactViewGroup.setBackground')
assert.ok(morphClipJava.includes('setClipToOutline(true)'))
assert.ok(morphClipJava.includes('setClipChildren(true)'))
assert.ok(morphClipJava.includes('public Rect getHitSlopRect()'))
assert.ok(morphClipJava.includes('Float.isFinite('))
assert.ok(morphClipJava.includes('dispatchTouchEvent('))
assert.ok(morphClipJava.includes('setCustomPointerEvents('))

const morphClipManagerJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/MorphClipViewManager.java', 'utf8')
assert.ok(morphClipManagerJava.includes('TYMorphClipView'))
assert.ok(morphClipManagerJava.includes('setCustomPointerEvents('))
assert.equal(morphClipManagerJava.includes('view.setPointerEvents('), false, 'ReactViewGroup.setPointerEvents is package-private')

const flowBgJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FlowBackgroundView.java', 'utf8')
assert.ok(flowBgJava.includes('@RequiresApi(Build.VERSION_CODES.TIRAMISU)'))
assert.ok(flowBgJava.includes('u_isLight'))
assert.ok(flowBgJava.includes('canvas.isHardwareAccelerated()'))
assert.ok(flowBgJava.includes('onVisibilityChanged'))
assert.ok(flowBgJava.includes('isShown()'))

const coverExtractorJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/CoverColorExtractor.java', 'utf8')
assert.ok(coverExtractorJava.includes('map.putBoolean("isLight"'))
assert.ok(coverExtractorJava.includes('map.putString("inkPrimary"'))

const frostedJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FrostedGlassView.java', 'utf8')
const frostedJavaNoComments = frostedJava.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
assert.ok(frostedJava.includes('extends ReactViewGroup'))
assert.equal(frostedJavaNoComments.includes('setBackground('), false, 'ReactViewGroup.setBackground throws UnsupportedOperationException')
assert.equal(frostedJavaNoComments.includes('rootView.draw(rc)'), false, 'Never draw rootView into hardware RecordingCanvas (RenderNode cycle crash)')
assert.equal(frostedJavaNoComments.includes('.recycle()'), false, 'Do not manually recycle bitmaps shared with RenderThread')
assert.ok(frostedJava.includes('WindowBlurCoordinator'))
assert.ok(frostedJava.includes('drawViewSafe('))
assert.ok(frostedJava.includes('"com.horcrux.svg.SvgView".equals('))
assert.equal(frostedJavaNoComments.includes('!view.willNotDraw()'), false, 'Do not bypass drawViewSafe for DecorView/ScrollView')
assert.ok(frostedJava.includes('hasHardwareBitmap('))
assert.ok(frostedJava.includes('updateFromRegion('))
assert.ok(frostedJava.includes('@RequiresApi(Build.VERSION_CODES.S)'))
assert.ok(frostedJava.includes('RenderEffect.createBlurEffect'))
assert.ok(frostedJava.includes('if (sIsCapturingBackdrop) return;'))
assert.ok(frostedJava.includes('public void setPaused('))
assert.ok(frostedJava.includes('view instanceof MorphClipView'))
assert.ok(frostedJava.includes('getSoftwareThumb('))
assert.ok(frostedJava.includes('sHardwareThumbCache'))

const mainActivityJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/MainActivity.java', 'utf8')
assert.ok(mainActivityJava.includes('applyStatusBarHidden('))
assert.doesNotMatch(mainActivityJava, /setDecorFitsSystemWindows/)
assert.match(mainActivityJava, /if \(hidden && Build\.VERSION[\s\S]*?LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES/)
assert.match(mainActivityJava, /if \(hidden\) \{\s*controller\.setSystemBarsBehavior\(\s*WindowInsetsControllerCompat\.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE[\s\S]*?controller\.hide\([^;]+;\s*\} else \{\s*controller\.show\(WindowInsetsCompat\.Type\.statusBars\(\)\);/)
assert.ok(mainActivityJava.includes('onWindowFocusChanged('))

const utilsModuleJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/UtilsModule.java', 'utf8')
assert.ok(utilsModuleJava.includes('setImmersiveStatusBar('))
assert.ok(utilsModuleJava.includes('pickBackgroundImage('))
assert.ok(utilsModuleJava.includes('MediaStore.ACTION_PICK_IMAGES'))
const copyBg = utilsModuleJava.slice(utilsModuleJava.indexOf('private void copyPickedBackground'))
const beforeRename = copyBg.slice(0, copyBg.indexOf('tempFile.renameTo(targetFile)'))
assert.match(beforeRename, /out\.flush\(\)[\s\S]*?options\.inJustDecodeBounds = true;\s*BitmapFactory\.decodeFile\(tempFile\.getAbsolutePath\(\), options\)/)
assert.match(beforeRename, /if \(options\.outWidth <= 0 \|\| options\.outHeight <= 0\) \{\s*promise\.reject\("INVALID_IMAGE", "所选文件不是有效的图片格式"\);\s*return;/)
assert.doesNotMatch(beforeRename, /promise\.resolve/)
assert.match(copyBg, /finally \{[\s\S]*?tempFile\.delete\(\)/)

const customBgSrc = fs.readFileSync('src/screens/Home/Views/Setting/settings/Theme/CustomBg.tsx', 'utf8')
assert.ok(customBgSrc.includes('pickBackgroundImage'))

// 同级分页与主抽屉共享首页触摸区域。
assert.ok(homeVerticalSrc.includes('canStartDrawerGesture('))
assert.ok(homeVerticalSrc.includes("hasPageBg ? 'transparent' : theme['c-main-background']"))
assert.ok(pushDrawerSrc.includes('transparentBg'))

const frostedManagerJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/FrostedGlassViewManager.java', 'utf8')
assert.ok(frostedManagerJava.includes('setCustomPointerEvents('))
assert.equal(frostedManagerJava.includes('view.setPointerEvents('), false, 'ReactViewGroup.setPointerEvents is package-private')

const frostedTsx = fs.readFileSync('src/components/common/FrostedGlass.tsx', 'utf8')
assert.equal(frostedTsx.includes('processColor('), false, 'Do not double-process customType=Color props')

const opticalBlurJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/OpticalBlurView.java', 'utf8')
assert.ok(opticalBlurJava.includes('extends ReactViewGroup'))
assert.ok(opticalBlurJava.includes('@RequiresApi(Build.VERSION_CODES.S)'))
assert.ok(opticalBlurJava.includes('Shader.TileMode.DECAL'))

const opticalBlurManagerJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/OpticalBlurViewManager.java', 'utf8')
assert.ok(opticalBlurManagerJava.includes('setCustomPointerEvents('))
assert.equal(opticalBlurManagerJava.includes('view.setPointerEvents('), false, 'ReactViewGroup.setPointerEvents is package-private')

// Review regression checks (H3, H4, M1, M2, M4, M5, M6, R-H2, R-M1).
const settingIndexSrc = fs.readFileSync('src/screens/Home/Views/Setting/index.tsx', 'utf8')
assert.ok(settingIndexSrc.includes('useHomeBack('))
assert.match(settingIndexSrc, /commonState.navActiveId === 'nav_setting' && savedSettingStack\s*\? savedSettingStack/)
assert.ok(settingIndexSrc.includes("if (commonState.navActiveId !== 'nav_setting') savedSettingStack = null"))
const headerSrc = fs.readFileSync('src/screens/Home/Vertical/Header.tsx', 'utf8')
assert.ok(headerSrc.includes('floating && !showSearchTypes && styles.side'))
assert.match(headerSrc, /showBack\s*\? button\('back-arrow', t\('back'\), back\)\s*: button\('menu-hamburger'/)
assert.ok(settingIndexSrc.includes('useHomeHeader({ showBack: true, title })'))
const localMusicSrc = fs.readFileSync('src/screens/Home/Views/LocalMusic/index.tsx', 'utf8')
assert.ok(localMusicSrc.includes('useHomeBack('))
assert.match(localMusicSrc, /display: selectedGroup \? 'none' : 'flex'[\s\S]*?data=\{visibleGroups\}/)
assert.match(settingMain, /\[undefined, \.\.\.path\]\.map[\s\S]*?display: depth === path.length \? 'flex' : 'none'[\s\S]*?<ScrollView/)
assert.ok(settingIndexSrc.includes('path={stack.children}'))
assert.ok(localMusicSrc.indexOf('styles.groupHeader') < localMusicSrc.indexOf('styles.listStage'))
assert.ok(homeVerticalSrc.includes('componentId={componentId}'))
assert.ok(homeVerticalSrc.includes('paused={pauseDrawerGlass}'))
assert.ok(homeVerticalSrc.includes('presentation={presentation}'))
assert.ok(morphSheetSrc.includes('player.terminateDrag(handle)'))
assert.ok(playDetailVerticalSrc.includes('!overlayMode && gs.dy > 0'))
assert.equal(homeVerticalSrc.includes('BackHandler.addEventListener'), false)
const homeRootSrc = fs.readFileSync('src/screens/Home/index.tsx', 'utf8')
assert.ok(homeRootSrc.includes("BackHandler.addEventListener('hardwareBackPress'"))
assert.ok(homeRootSrc.includes('useLayoutEffect(() => registerHomeRoot(componentId)'))
assert.ok(queueSheetSrc.includes('removingRef'))

assert.ok(playDetailVerticalSrc.includes('useRef(0)'))
assert.ok(homeVerticalSrc.includes('FrostedGlassPauseContext'))

const utilsPkgJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/UtilsPackage.java', 'utf8')
assert.ok(utilsPkgJava.includes('new FrostedGlassViewManager()'))
assert.ok(utilsPkgJava.includes('new OpticalBlurViewManager()'))
assert.ok(utilsPkgJava.includes('new MorphClipViewManager()'))

assert.ok(localMusicSrc.includes('HomeExpandProgressContext'))
assert.ok(playDetailVerticalSrc.includes('computeMorphCoverGeometry'))
assert.ok(playDetailVerticalSrc.includes('Animated.spring'))
const springs = [...(homeVerticalSrc + playDetailVerticalSrc).matchAll(/stiffness: (\d+),\s+damping: ([\d.]+),/g)]
assert.deepEqual(Object.fromEntries(springs.map(([, k, d]) => [k, Number(d)])), {
  265: 32.6, 295: 34.4, 280: 33.5, 270: 32.9, 275: 33.2,
})
assert.ok(playDetailVerticalSrc.includes('overshootClamping: true'))
assert.ok(coverBackdropSrc.includes('backdropOpacity'))
assert.ok(picSrc.includes('coverSize'))
assert.ok(picSrc.includes('hidden = false'))

assert.ok(picSrc.includes('spinTokenRef'))
assert.ok(playDetailVerticalSrc.includes('shouldPauseFlow'))

const coreThemeSrc = fs.readFileSync('src/core/theme.ts', 'utf8')
assert.ok(coreThemeSrc.includes("mode === 'system' && getAppearance() === 'dark'"))
assert.ok(coreThemeSrc.includes("settings['theme.colorSource'] === 'system'"))

// 批次 B：直接驱动生产控制器，原生读取与动画完成可独立、乱序送达。
const presentationMod = load(fs.readFileSync('src/screens/PlayDetail/presentation.ts', 'utf8'))
const { createPresentation, PAGE_COVER, PAGE_LYRIC } = presentationMod
const { createPlayerOverlay, derivePlayerView } = load(
  fs.readFileSync('src/screens/Home/Vertical/playerOverlay.ts', 'utf8'),
  { '../../PlayDetail/presentation': presentationMod },
)
const { createDrawerMotion, deriveDrawerView } = load(
  fs.readFileSync('src/screens/Home/Vertical/drawerMotion.ts', 'utf8'),
)
const { canStartDrawerGesture } = load(fs.readFileSync('src/screens/Home/homeGesture.ts', 'utf8'), {
  './tabs': tabs,
})
const { createHomeBack } = load(fs.readFileSync('src/screens/Home/homeBack.ts', 'utf8'), {
  './tabs': tabs,
})
const windowPolicy = load(
  fs.readFileSync('src/navigation/windowPolicy.ts', 'utf8'),
  { '../screens/PlayDetail/presentation': presentationMod },
)

const { shouldKeepScreenAwake, createStatusBarScheduler } = windowPolicy

function motion() {
  const reads = []
  const writes = []
  const animations = []
  let running
  const driver = {
    stopAnimation(read) {
      running?.(false)
      running = null
      if (read) reads.push(read)
    },
    setValue(value) { writes.push(value) },
    animate(to, ...args) {
      const doneIdx = args.findIndex(arg => typeof arg === 'function')
      running = doneIdx >= 0 ? args[doneIdx] : null
      const duration = doneIdx > 0 ? args[0] : undefined
      const velocity = doneIdx >= 0 ? args[doneIdx + 1] : undefined
      animations.push({ to, duration, velocity, done: running })
    },
  }
  return { reads, writes, animations, driver }
}
function playerCase() {
  const m = motion()
  return { ...m, player: createPlayerOverlay(m.driver, () => 500, () => {}) }
}

// 拖至端点直接结算。距离决定目标时，反向甩手不得把弹簧推向另一端。
{
  const { player, animations, writes } = playerCase()
  player.releaseDrag(player.startDrag('mini'), -497.5, -2)
  assert.equal(player.phase, 'open')
  assert.equal(writes.at(-1), 1)
  player.releaseDrag(player.startDrag('dismiss'), 500, 2)
  assert.equal(player.phase, 'closed')
  assert.equal(writes.at(-1), 0)
  assert.equal(animations.length, 0)
  player.releaseDrag(player.startDrag('mini'), -150, 1)
  assert.equal(animations[0].velocity, 0)
  animations[0].done(true)
  player.releaseDrag(player.startDrag('dismiss'), 120, 1)
  assert.equal(animations[1].velocity, -2)
}

{
  const { driver, reads, writes, animations } = motion()
  const drawer = createDrawerMotion(200, driver, () => {})
  drawer.releaseDrag(drawer.startDrag(), 199.5, 2)
  assert.equal(drawer.phase, 'open')
  assert.equal(writes.at(-1), 200)
  assert.equal(animations.length, 0)
  drawer.releaseDrag(drawer.startDrag(), -150, 0.2)
  assert.equal(reads.length, 0)
  assert.equal(animations[0].to, 0)
  assert.equal(animations[0].velocity, 0)
}

{
  const { player, animations, writes } = playerCase()
  player.open()
  animations[0].done(true)
  const hand = player.startDrag('dismiss')
  player.moveDrag(hand, 100)
  assert.equal(writes.at(-1), 0.8)
  player.close()
  const ids = [player.animToken, player.dragSession]
  player.moveDrag(hand, 0)
  player.cancelDrag(hand)
  player.releaseDrag(hand, 0, -1)
  player.terminateDrag(hand)
  assert.deepEqual([player.animToken, player.dragSession], ids)
  assert.deepEqual(writes, [0.8])
  assert.equal(animations.length, 2)
  assert.deepEqual(animations.map(a => a.duration), [500, 368])
  animations[1].done(true)
  assert.equal(player.phase, 'closed')
  assert.equal(player.lastProgress, 0)
}

{
  const { player, animations, writes } = playerCase()
  player.open()
  animations[0].done(false)
  assert.equal(player.phase, 'open')
  assert.equal(player.lastProgress, 1)
  assert.deepEqual(writes, [1])

  const m = motion()
  const drawer = createDrawerMotion(200, m.driver, () => {})
  drawer.open()
  m.animations[0].done(false)
  assert.equal(drawer.phase, 'open')
  assert.deepEqual(m.writes, [200])
}

for (const [opening, progress, dy] of [[true, 0.2, 2], [false, 0.75, -2]]) {
  const { player, animations, reads } = playerCase()
  player.open()
  if (!opening) {
    animations[0].done(true)
    player.close()
  }
  const hand = player.startDrag('interrupt')
  player.releaseDrag(hand, dy, 0)
  reads[0](progress)
  assert.equal(animations.at(-1).to, opening ? 1 : 0)
}

for (const opening of [true, false]) {
  const { player, animations, reads, writes } = playerCase()
  player.open()
  if (!opening) {
    animations[0].done(true)
    player.close()
  }
  const old = animations.at(-1)
  const hand = player.startDrag('interrupt')
  assert.ok(hand)
  old.done(true)
  assert.equal(player.phase, opening ? 'dragOpening' : 'dragClosing')
  const dy = opening ? 125 : -125
  player.moveDrag(hand, dy)
  assert.deepEqual(writes, [])
  reads[0](opening ? 0.625 : 0.375)
  assert.deepEqual(writes, [opening ? 0.375 : 0.625])
  player.releaseDrag(hand, dy, 0)
  assert.equal(animations.at(-1).to, opening ? 0 : 1)
  assert.equal(animations.at(-1).duration, opening ? 300 : 400)
  animations.at(-1).done(true)
  assert.equal(player.phase, opening ? 'closed' : 'open')
}

{
  const { player, animations, reads, writes } = playerCase()
  player.open()
  player.observe(0.75)
  const hand = player.startDrag('interrupt')
  player.moveDrag(hand, 10)
  player.releaseDrag(hand, 125, 0.5)
  assert.equal(player.animToken, hand.token + 1)
  assert.equal(player.dragSession, hand.session + 1)
  player.terminateDrag(hand)
  player.moveDrag(hand, 300)
  assert.deepEqual(writes, [])
  reads[0](NaN)
  assert.deepEqual(writes, [0.5])
  assert.equal(player.phase, 'closing')
  const next = player.startDrag('interrupt')
  player.releaseDrag(next, 30, -0.5)
  player.close()
  reads[1](0.8)
  assert.deepEqual(writes, [0.5])
  reads[2](0.4)
  assert.equal(player.phase, 'closing')
  const last = player.startDrag('interrupt')
  player.dispose()
  reads[3](0.2)
  animations.forEach(animation => animation.done(true))
  player.releaseDrag(last, -300, -1)
  player.open()
  assert.equal(player.phase, 'disposed')
  assert.deepEqual(writes, [0.5])
}
{
  const { player, animations } = playerCase()
  const mini = player.startDrag('mini')
  player.moveDrag(mini, -300)
  player.terminateDrag(mini)
  assert.equal(player.phase, 'closing')
  animations.at(-1).done(true)
  player.releaseDrag(player.startDrag('mini'), -71, 0)
  assert.equal(player.phase, 'opening')
  animations.at(-1).done(true)
  player.releaseDrag(player.startDrag('dismiss'), 80, 0.42)
  assert.equal(animations.at(-1).duration, 280)
  assert.equal(player.phase, 'opening')
  animations.at(-1).done(true)
  player.releaseDrag(player.startDrag('dismiss'), 81, 0)
  assert.equal(player.phase, 'closing')
}

for (const [phase, keyboard, gestureHost, morphClip, playDetail, mini] of [
  ['closed', false, 'box-none', 'box-none', 'none', 'auto'],
  ['closed', true, 'box-none', 'none', 'none', 'none'],
  ...['dragOpening', 'opening', 'dragClosing', 'closing'].map(phase =>
    [phase, false, 'auto', 'none', 'none', 'none']),
  ['open', false, 'box-none', 'auto', 'auto', 'none'],
  ['disposed', false, 'none', 'none', 'none', 'none'],
]) {
  const view = derivePlayerView(phase, keyboard, true, { pageIndex: PAGE_COVER, queuePhase: 'hidden' })
  assert.deepEqual(view.pointerEvents, { gestureHost, morphClip, playDetail, mini }, phase)
  assert.equal(view.mountPlayDetail, phase !== 'closed' && phase !== 'disposed')
  assert.equal(view.pauseHomeGlass, view.mountPlayDetail)
  assert.equal(view.showSharedCover, gestureHost === 'auto')
  assert.equal(view.allowDrawerGesture, phase === 'closed')
}

for (const [x, dx, expected] of [[86, -20, 66], [122, 15, 137]]) {
  const { driver, reads, writes, animations } = motion()
  const drawer = createDrawerMotion(200, driver, () => {})
  drawer.open()
  if (dx > 0) {
    animations[0].done(true)
    drawer.close()
  }
  const session = drawer.startDrag()
  drawer.moveDrag(session, dx)
  assert.deepEqual(writes, [])
  if (dx < 0) drawer.releaseDrag(session, dx, 0)
  reads[0](x)
  assert.deepEqual(writes, [expected])
  if (dx > 0) drawer.releaseDrag(session, dx, 0)
  animations.at(-1).done(true)
  assert.equal(drawer.phase, dx > 0 ? 'open' : 'closed')
}

// 200dp 抽屉：慢拖 30% 或轻拨展开，原生取消按最后位移结算。
for (const [dx, vx, cancel, target] of [
  [59, 0, false, 0], [60, 0, false, 200], [25, 0.28, false, 200],
  [30, 0, true, 0], [100, 0, true, 200],
]) {
  const { driver, writes, animations } = motion()
  const drawer = createDrawerMotion(200, driver, () => {})
  const session = drawer.startDrag()
  drawer.moveDrag(session, dx)
  assert.deepEqual(writes, [dx])
  if (cancel) drawer.terminateDrag(session)
  else drawer.releaseDrag(session, dx, vx)
  assert.equal(animations[0].to, target)
}

for (const action of ['terminate', 'close', 'resize', 'dispose']) {
  const { driver, reads, writes, animations } = motion()
  const drawer = createDrawerMotion(200, driver, () => {})
  drawer.open()
  const session = drawer.startDrag()
  drawer.moveDrag(session, -20)
  if (action === 'terminate') drawer.terminateDrag(session)
  if (action === 'close') drawer.close()
  if (action === 'resize') drawer.resize(180)
  if (action === 'dispose') drawer.dispose()
  reads[0](86)
  if (action === 'close') reads[1](86)
  drawer.releaseDrag(session, -50, -1)
  animations.forEach(animation => animation.done(true))
  assert.deepEqual(writes, action === 'resize' ? [180] : action === 'terminate' ? [66] : [])
  assert.equal(drawer.phase, { terminate: 'closed', close: 'closed', resize: 'open', dispose: 'disposed' }[action])
}
for (const phase of ['closed', 'opening', 'dragging', 'open', 'closing', 'disposed']) {
  const view = deriveDrawerView(phase, false)
  assert.equal(view.mountMask, !['closed', 'disposed'].includes(phase))
  assert.equal(view.dismissible, ['open', 'opening'].includes(phase))
  assert.equal(view.menuEnabled, phase === 'open')
  assert.equal(view.pauseDrawerGlass, phase === 'closed')
  assert.equal(deriveDrawerView(phase, true).pauseDrawerGlass, true)
}

const dailySrc = fs.readFileSync('src/screens/Home/Views/DailyRec/index.tsx', 'utf8')
assert.doesNotMatch(dailySrc, /<PagerView/)
const pagerSrc = fs.readFileSync('src/screens/Home/Tabs/TabContainer.tsx', 'utf8')
assert.match(pagerSrc, /<PagerView[\s\S]*?scrollEnabled=\{scrollEnabled\}/)
assert.match(pagerSrc, /nativeEvent.position \+ nativeEvent.offset/)
assert.doesNotMatch(dailySrc, /[Pp]anResponder|visibleNavs|common\.homePageScroll|setNavActiveId/)
const swipe = {
  playerPhase: 'closed', drawerPhase: 'closed', navId: 'nav_songlist', touches: 1,
  x: 40, y: 300, dx: 25, dy: 3, miniPlayerTop: 800 - floating.bottom - floating.height, detailOpen: false, controlTouched: false,
}
for (const navId of ['nav_daily_rec', 'nav_my_playlist', 'nav_local_music', 'nav_mine']) {
  for (const x of [0, 24, 48, 49, 240, 390]) {
    assert.equal(canStartDrawerGesture({ ...swipe, navId, x }), true, navId)
    assert.equal(canStartDrawerGesture({ ...swipe, navId, x, detailOpen: true }), false, navId)
    assert.equal(canStartDrawerGesture({ ...swipe, navId, x, controlTouched: true }), false, navId)
  }
}
for (const navId of ['nav_songlist', 'nav_top', 'nav_followed_artists', 'nav_subscribed_albums', 'nav_love', 'nav_download']) {
  for (const x of [0, 24, 48, 49, 240]) {
    assert.equal(canStartDrawerGesture({ ...swipe, navId, x }), x <= 48, navId)
    assert.equal(canStartDrawerGesture({ ...swipe, navId, x, detailOpen: true }), false, navId)
  }
}
for (const navId of ['nav_setting', 'nav_liked_songs', 'nav_search', 'nav_month', 'nav_year', 'nav_today', 'nav_listening_rank', 'nav_play_history']) {
  assert.equal(canStartDrawerGesture({ ...swipe, navId, x: 8 }), false, navId)
}
for (const inset of [0, 24, 48]) {
  const mini = coverGeomMod.computeMiniPlayerGeometry('classic', inset)
  const miniPlayerTop = 800 - mini.height
  assert.equal(canStartDrawerGesture({ ...swipe, miniPlayerTop, y: miniPlayerTop - 9 }), true)
  for (const y of [miniPlayerTop - 8, miniPlayerTop, 799]) {
    assert.equal(canStartDrawerGesture({ ...swipe, miniPlayerTop, y }), false)
  }
}
assert.equal(canStartDrawerGesture({ ...swipe, dx: 8, dy: 6 }), true)
for (const changes of [
  { dx: 7 }, { dx: 8, dy: 8 }, { controlTouched: true }, { y: 740 }, { touches: 2 }, { dx: -15 }, { dy: 30 },
  { playerPhase: 'closing' }, { playerPhase: 'open' },
]) assert.equal(canStartDrawerGesture({ ...swipe, ...changes }), false)
for (const drawerPhase of ['open', 'opening']) {
  const close = { ...swipe, drawerPhase, dx: -25 }
  for (const changes of [
    { navId: 'nav_daily_rec' }, { navId: 'nav_setting' }, { navId: 'nav_search' }, { y: 30 },
  ]) assert.equal(canStartDrawerGesture({ ...close, ...changes }), true)
  for (const changes of [{ y: 770 }, { controlTouched: true }, { touches: 2 }, { dx: -7 }, { dy: 30 }, { dx: 25 }, { playerPhase: 'open' }]) {
    assert.equal(canStartDrawerGesture({ ...close, ...changes }), false)
  }
}
assert.equal(canStartDrawerGesture({ ...swipe, drawerPhase: 'closing' }), true)

for (const file of [
  'Views/DailyRec/index', 'Views/MyPlaylist/index', 'Views/SongList/Content', 'Views/Search/index',
  'Tabs/LikedSongsView', 'Views/LocalMusic/index', 'Tabs/DownloadPanel', 'Views/Setting/index',
]) {
  const source = fs.readFileSync('src/screens/Home/' + file + '.tsx', 'utf8')
  assert.match(source, /useHomeBack\(/)
  assert.doesNotMatch(source, /BackHandler/)
}
assert.doesNotMatch(fs.readFileSync('src/screens/SonglistDetail/index.tsx', 'utf8'), /BackHandler/)

{
  const router = createHomeBack()
  const calls = []
  const presentation = createPresentation(PAGE_LYRIC)
  const player = { phase: 'open', close: () => calls.push('player') }
  const drawer = { phase: 'open', close: () => calls.push('drawer') }
  const request = {
    homeFocused: true, navId: 'nav_search', lastNavId: 'nav_top',
    layers: { player, drawer, presentation }, navigate: id => calls.push(id),
    prompt: () => calls.push('prompt'), exit: () => calls.push('exit'),
  }
  const hidden = ['nav_daily_rec', 'nav_my_playlist', 'nav_liked_songs', 'nav_download']
  const unregister = router.register('nav_search', true, () => calls.push('detail'))
  for (const id of hidden.reverse()) router.register(id, false, () => calls.push(id))
  const closeQueue = router.registerQueue(() => calls.push('horizontal queue'))
  router.dispatch({ ...request, layers: null })
  assert.deepEqual(calls.splice(0), ['horizontal queue'])
  closeQueue()
  presentation.reset(PAGE_LYRIC, true)
  assert.equal(router.dispatch({ ...request, homeFocused: false }), false)
  assert.equal(presentation.getSnapshot().queuePhase, 'shown')
  router.dispatch(request)
  assert.equal(presentation.getSnapshot().queuePhase, 'hiding')
  router.dispatch(request)
  presentation.finishQueueAnimation(presentation.getSnapshot())
  presentation.startQueueDrag(true)
  router.dispatch(request)
  assert.equal(presentation.getSnapshot().queuePhase, 'hiding')
  presentation.setQueue(true)
  router.dispatch(request)
  assert.equal(presentation.getSnapshot().queuePhase, 'hiding')
  presentation.reset(PAGE_COVER, true)
  presentation.startQueueDrag(false)
  router.dispatch(request)
  const hiding = presentation.getSnapshot()
  assert.equal(hiding.queuePhase, 'hiding')
  router.dispatch(request)
  assert.equal(presentation.getSnapshot(), hiding)
  assert.deepEqual(calls, [])
  presentation.reset(PAGE_COVER, false)
  for (player.phase of ['open', 'opening', 'dragOpening', 'dragClosing', 'closing']) router.dispatch(request)
  assert.deepEqual(calls.splice(0), Array(4).fill('player'))
  player.phase = 'closed'
  for (drawer.phase of ['open', 'opening', 'dragging', 'closing']) router.dispatch(request)
  assert.deepEqual(calls.splice(0), Array(3).fill('drawer'))
  drawer.phase = 'closed'
  const closeFilter = router.register('nav_search', true, () => calls.push('filter'), true)
  router.dispatch(request)
  closeFilter()
  router.dispatch(request)
  unregister()
  router.dispatch(request)
  assert.deepEqual(calls.splice(0), ['filter', 'detail', 'nav_top'])
  for (const id of hidden) {
    const back = createHomeBack()
    back.register('nav_top', true, () => calls.push('top'))
    back.register(id, false, () => calls.push(id))
    back.dispatch({ ...request, navId: id })
    const remove = back.register(id, true, () => calls.push(id))
    back.dispatch({ ...request, navId: id })
    remove()
    back.dispatch({ ...request, navId: 'nav_top' })
    const target = { nav_liked_songs: 'nav_my_playlist', nav_download: 'nav_local_music' }[id]
    assert.deepEqual(calls.splice(0), [target ?? 'prompt', id, 'top'])
  }
  router.visit('nav_songlist')
  router.visit('nav_top')
  router.visit('nav_search')
  router.dispatch({ ...request, navId: 'nav_top' })
  router.visit('nav_songlist')
  router.dispatch({ ...request, navId: 'nav_songlist' })
  assert.deepEqual(calls.splice(0), ['nav_songlist', 'nav_daily_rec'])
  // 主动再次进入歌单保留排行榜，返回触发的 visit 不应重新入栈。
  router.visit('nav_daily_rec')
  router.visit('nav_songlist')
  router.visit('nav_top')
  router.visit('nav_songlist')
  const navigate = id => {
    calls.push(id)
    router.visit(id)
  }
  for (const navId of ['nav_songlist', 'nav_top', 'nav_songlist']) {
    router.dispatch({ ...request, navId, navigate })
  }
  assert.deepEqual(calls.splice(0), ['nav_top', 'nav_songlist', 'nav_daily_rec'])
  const primary = { ...request, navId: 'nav_daily_rec' }
  router.dispatch(primary, 100)
  router.dispatch(primary, 2100)
  router.dispatch(primary, 4099)
  assert.deepEqual(calls, ['prompt', 'prompt', 'exit'])
}

// 运行队列动画的完成回调，旧快照不得覆盖新手势。
{
  const presentation = createPresentation(PAGE_COVER)
  const writes = []
  const queueTrackY = { setValue: y => writes.push(y) }
  const callback = playDetailVerticalSrc.match(/animation\.start\((\(\{ finished \}\) => \{[^}]*finishQueueAnimation\(snapshot\)\s*\})\)/)[1]
  const done = new Function('presentation', 'snapshot', 'queueTrackY', 'toValue', 'return ' + callback)
  presentation.setQueue(true)
  const showing = done(presentation, presentation.getSnapshot(), queueTrackY, -800)
  presentation.handleQueueBack()
  showing({ finished: false })
  assert.deepEqual(writes, [])
  const hiding = done(presentation, presentation.getSnapshot(), queueTrackY, 0)
  hiding({ finished: false })
  assert.deepEqual(writes, [0])
  assert.equal(presentation.getSnapshot().queuePhase, 'hidden')
}

{
  const names = load(fs.readFileSync('src/navigation/screenNames.ts', 'utf8'))
  const subscription = { remove() {} }
  let appear, disappear, appState, current, owner
  const events = {
    registerComponentDidAppearListener(fn) { appear = fn; return subscription },
    registerComponentDidDisappearListener(fn) { disappear = fn; return subscription },
  }
  const runtime = load("const global = require('appGlobal')\n" + runtimeSrc, {
    appGlobal: { state_event: new (require('node:events').EventEmitter)() },
    react: { useMemo: fn => owner ??= fn(), useLayoutEffect: fn => fn() },
    'react-native': { AppState: {
      currentState: 'active',
      addEventListener(_, fn) { appState = fn; return subscription },
    } },
    'react-native-navigation': { Navigation: { events: () => events } },
    '@/components/common/StatusBar': {},
    '@/store/setting/state': { default: { setting: {} } },
    '@/store/theme/state': { default: { theme: { isDark: false } } },
    './screenNames': names,
    './windowPolicy': {
      ...windowPolicy,
      createStatusBarScheduler: () => ({ update(next) { current = next }, dispose() {} }),
    },
  })
  const stop = runtime.initScreenRuntime()
  const unmount = runtime.registerHomeRoot('home')
  assert.equal(runtime.isScreenFocused('home'), true)
  const home = { componentType: 'Component', componentId: 'home', componentName: names.HOME_SCREEN }
  const modal = { ...home, componentId: 'modal', componentName: names.PACT_MODAL }
  appear(home)
  appear(modal)
  appState('background')
  disappear(home)
  disappear(modal)
  appState('active')
  appear(modal)
  appear(home)
  assert.equal(runtime.isScreenFocused('home'), false)
  assert.equal(current.owner.componentId, 'modal')
  disappear(modal)
  assert.equal(runtime.isScreenFocused('home'), true)

  const { player, animations } = playerCase()
  function checkWindow(surface, dark) {
    runtime.usePlayerWindow('home', {
      mode: 'overlay', overlayPhase: player.phase, overlayOwnsStatusBar: player.ownsStatusBar,
      pageIndex: PAGE_COVER, queuePhase: 'hidden', standaloneDismissing: false,
    }, true)
    assert.equal(current.owner.surface, surface, player.phase)
    assert.equal(current.isDark, dark, player.phase)
  }
  const hand = player.startDrag('mini')
  checkWindow('home', false)
  player.releaseDrag(hand, -100, 0)
  checkWindow('home', false)
  animations.at(-1).done(true)
  checkWindow('player', true)
  player.close()
  checkWindow('player', true)
  animations.at(-1).done(true)
  checkWindow('home', false)
  unmount()
  assert.equal(runtime.isScreenFocused('home'), false)
  stop()
}

{
  const presentation = createPresentation(PAGE_LYRIC)
  const awake = (extra = {}) => shouldKeepScreenAwake({
    appActive: true, screenFocused: true, isCurrentOwner: true, mode: 'overlay',
    overlayPhase: 'open', standaloneDismissing: false, ...presentation.getSnapshot(), ...extra,
  })
  assert.equal(awake(), true)
  presentation.reset(PAGE_LYRIC, true)
  assert.equal(awake(), false)
  assert.equal(awake({ appActive: false }), false)
  assert.equal(awake({ appActive: true }), false)
  presentation.setQueue(false)
  const old = presentation.getSnapshot()
  assert.equal(awake(), false)
  presentation.setQueue(true)
  presentation.finishQueueAnimation(old)
  assert.equal(presentation.getSnapshot().queuePhase, 'showing')
  assert.equal(awake(), false)
  presentation.setQueue(false)
  presentation.finishQueueAnimation(presentation.getSnapshot())
  assert.equal(awake(), true)
  for (const changes of [
    { pageIndex: PAGE_COVER }, { overlayPhase: 'opening' }, { screenFocused: false },
    { appActive: false }, { isCurrentOwner: false }, { standaloneDismissing: true },
    { queuePhase: 'dragShowing' }, { queuePhase: 'dragHiding' },
  ]) assert.equal(awake(changes), false)
  assert.equal(awake({ mode: 'standalone', overlayPhase: undefined }), true)
  assert.equal(awake({ mode: 'horizontal', pageIndex: PAGE_COVER }), true)
}

{
  const frames = []
  const cancelled = []
  const native = []
  const classicModes = []
  const policies = []
  const status = createStatusBarScheduler({
    apply: (id, policy) => policies.push(policy),
    setImmersiveStatusBar: (hidden, classic) => {
      native.push(hidden)
      classicModes.push(classic)
    },
    requestFrame: fn => frames.push(fn) - 1,
    cancelFrame: id => cancelled.push(id),
  })
  const owner = { componentId: 'same', surface: 'home', instance: 1 }
  const initial = { owner, appActive: true, focused: true, hide: true, isDark: false, classic: false }
  status.update(initial)
  status.update({ ...initial, hide: false })
  frames[0]()
  assert.deepEqual(native, [true, false])
  assert.deepEqual(cancelled, [0])
  assert.equal(policies.at(-1).visible, true)
  status.update(initial)
  status.update({ ...initial, owner: { ...owner, surface: 'player' }, isDark: true })
  frames[1]()
  assert.deepEqual(native, [true, false, true, true])
  assert.equal(policies.at(-1).style, 'light')
  frames[2]()
  assert.equal(native.length, 5)
  status.update({ ...initial, hide: false })
  status.update({ ...initial, hide: false, classic: true })
  status.update({ ...initial, hide: false })
  assert.deepEqual(classicModes.slice(-3), [false, true, false])
  for (const change of [{ appActive: false }, { focused: false }, { owner: null }]) {
    status.update(initial)
    const stale = frames.at(-1)
    status.update({ ...initial, ...change })
    const count = native.length
    stale()
    assert.equal(native.length, count)
  }
  status.update(initial)
  status.dispose()
  const count = native.length
  frames.at(-1)()
  assert.equal(native.length, count)
}

async function checkBufferResume() {
  const State = { Paused: 'paused', Playing: 'playing', Buffering: 'buffering' }
  let buffered = 20
  let onState, progress, cleanup
  const timers = new Set()
  const source = fs.readFileSync('src/plugins/player/hook.ts', 'utf8')
  const { useBufferProgress } = load("const { setInterval, clearInterval } = require('timers')\n" + source, {
    timers: {
      setInterval(fn, ms) {
        assert.equal(ms, 1000)
        const timer = { tick: fn }
        timers.add(timer)
        return timer
      },
      clearInterval: timer => timers.delete(timer),
    },
    react: {
      useState: value => [value, next => { progress = next }],
      useEffect: fn => { cleanup = fn() },
    },
    'react-native-track-player': {
      State, Event: { PlaybackState: 'state' },
      default: {
        getBufferedPosition: async () => buffered,
        getDuration: async () => 100,
        getState: async () => State.Paused,
        addEventListener(_, fn) { onState = fn; return { remove() {} } },
      },
    },
  })
  useBufferProgress()
  const flush = () => new Promise(resolve => setImmediate(resolve))
  await flush()
  assert.equal(progress, 0.2)
  onState({ state: State.Buffering })
  await flush()
  assert.equal(timers.size, 1)
  onState({ state: State.Paused })
  assert.equal(timers.size, 0)
  buffered = 60
  onState({ state: State.Playing })
  await flush()
  assert.equal(progress, 0.6)
  onState({ state: State.Playing })
  await flush()
  assert.equal(timers.size, 1)
  buffered = 101
  await [...timers][0].tick()
  assert.equal(timers.size, 0)
  onState({ state: State.Playing })
  assert.equal(timers.size, 0)
  cleanup()
}

checkBufferResume().then(() => {
  console.log('Navigation, frosted glass, player gestures, back dispatch, window policy & buffer tests passed')
}).catch(error => {
  console.error(error)
  process.exitCode = 1
})
