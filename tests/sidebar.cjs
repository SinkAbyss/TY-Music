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
assert.equal(tabs.isHeaderBackNavId('nav_setting'), false)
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
assert.equal(tabs.getBackTargetNavId('nav_setting', 'nav_mine'), 'nav_mine')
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

// Settings visibility check: sync hidden from visible groups.
const settingMain = fs.readFileSync('src/screens/Home/Views/Setting/Main.tsx', 'utf8')
const groupsBlock = settingMain.match(/export const groups = \[[\s\S]*?\] as const/)[0]
assert.equal(groupsBlock.includes("'sync'"), false)

// OneDrive UI entry points removed.
assert.equal(fs.existsSync('src/screens/Home/Views/OneDrive/index.tsx'), false)
const dlSelector = fs.readFileSync('src/components/DownloadTargetSelector.tsx', 'utf8')
assert.equal(dlSelector.includes('下载到 OneDrive'), false)

// i18n keys check across zh-cn, zh-tw, en-us.
const requiredKeys = [
  'tab_discover',
  'tab_netease',
  'tab_library',
  'tab_mine',
  'nav_mine',
  'nav_liked_songs',
  'nav_download',
  'setting_startup_tab',
  'setting_startup_tab_last',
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
  'theme_tianyi_light',
  'theme_tianyi_dark',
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
]
for (const langFile of ['src/lang/zh-cn.json', 'src/lang/zh-tw.json', 'src/lang/en-us.json']) {
  const dict = JSON.parse(fs.readFileSync(langFile, 'utf8'))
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
assert.ok(searchViewSrc.includes('wasSearchRef.current'))
assert.ok(searchViewSrc.includes('resetSearchView()'))
assert.ok(searchViewSrc.includes("setSearchState('')"))
assert.ok(searchViewSrc.includes("headerBarRef.current?.setText('')"))

// 1.4 Tianyi light/dark minimalist themes & default settings checks.
const themesSrc = fs.readFileSync('src/theme/themes/themes.ts', 'utf8')
assert.ok(themesSrc.includes('"id": "tianyi_light"'))
assert.ok(themesSrc.includes('"id": "tianyi_dark"'))
const defaultSettingSrc = fs.readFileSync('src/config/defaultSetting.ts', 'utf8')
assert.ok(defaultSettingSrc.includes("'theme.id': 'tianyi_light'"))
assert.ok(defaultSettingSrc.includes("'theme.darkId': 'tianyi_dark'"))
assert.ok(defaultSettingSrc.includes("'common.isAutoTheme': true"))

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
assert.ok(geomStd.expanded.size >= 240 && geomStd.expanded.size <= 336)
assert.equal(geomStd.expanded.left, Math.round((390 - geomStd.expanded.size) / 2))
assert.equal(geomStd.deltaX, geomStd.collapsed.cx - geomStd.expanded.cx)
assert.equal(geomStd.deltaY, geomStd.collapsed.cy - geomStd.expanded.cy)
assert.ok(geomStd.minScale > 0.1 && geomStd.minScale < 0.25)

const geomSmall = coverGeomMod.computeMorphCoverGeometry(320, 540, 24)
assert.ok(geomSmall.expanded.size >= 160 && geomSmall.expanded.size <= 268)
assert.ok(geomSmall.coverAreaHeight >= 180)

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
  'src/screens/Home/Views/Setting/settings/Player/PlayDetailShortcuts.tsx',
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
assert.ok(homeVerticalSrc.includes('Easing.bezier(0.22, 1, 0.36, 1)'))
assert.ok(homeVerticalSrc.includes('registerHomeOverlayHandlers'))

const morphSheetSrc = fs.readFileSync('src/screens/Home/Vertical/MorphingPlayerSheet.tsx', 'utf8')
assert.ok(morphSheetSrc.includes('<MorphClip'))
assert.ok(morphSheetSrc.includes('overlayMode'))
assert.ok(morphSheetSrc.includes('computeMorphCoverGeometry'))
assert.ok(morphSheetSrc.includes('transition="none"'))
assert.ok(morphSheetSrc.includes("pointerEvents={keyboardHidden ? 'none' : 'box-none'}"))
assert.ok(morphSheetSrc.includes('StyleSheet.create('))
assert.equal(morphSheetSrc.includes('createStyle('), false, 'MorphingPlayerSheet must use raw dp StyleSheet.create to match MorphClipView')
assert.ok(morphSheetSrc.includes('coverBorderRadius'))
assert.ok(morphSheetSrc.includes('coverElevation'))
assert.ok(morphSheetSrc.includes('MiniPlayerBar'))
assert.ok(morphSheetSrc.includes('{!playerOpen && !keyboardHidden ? <MiniCapsuleProgressBar /> : null}'))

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
assert.ok(playDetailVerticalSrc.includes('Navigation.mergeOptions(componentId'))
assert.ok(playDetailVerticalSrc.includes('registerComponentDidAppearListener'))
assert.ok(playDetailVerticalSrc.includes('resolveVisiblePlayDetailShortcuts'))
assert.ok(playDetailVerticalSrc.includes('styles.purePlayBtn'))
assert.equal(playDetailVerticalSrc.includes('borderRadius: cardRadius'), false)
assert.equal(playDetailVerticalSrc.includes("from 'react-native-pager-view'"), false)
assert.equal(playDetailVerticalSrc.includes('componentIds.comment'), false)
assert.equal(playDetailVerticalSrc.includes('<RNStatusBar'), false)

const lyricSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/Lyric.tsx', 'utf8')
assert.ok(lyricSrc.includes('OpticalBlur'))
assert.equal(lyricSrc.includes('textShadowRadius'), false)

const picSrc = fs.readFileSync('src/screens/PlayDetail/Vertical/Pic.tsx', 'utf8')
assert.ok(picSrc.includes('spinValue.setValue(0)'))
assert.ok(picSrc.includes('transform: isCoverSpin ? [{ rotate: spin }] : []'))

const migrateSrc = fs.readFileSync('src/config/migrateSetting.ts', 'utf8')
assert.ok(migrateSrc.includes("compareVer((setting.version as string) || '2.0', '2.1') < 0"))
assert.ok(migrateSrc.includes("setting['playDetail.isCoverSpin'] = false"))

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
assert.ok(settingIndexSrc.includes('handleHomeOverlayBackPress()'))
const localMusicSrc = fs.readFileSync('src/screens/Home/Views/LocalMusic/index.tsx', 'utf8')
assert.ok(localMusicSrc.includes('handleHomeOverlayBackPress()'))
assert.ok(localMusicSrc.indexOf('styles.groupHeader') < localMusicSrc.indexOf('styles.listStage'))
assert.ok(homeVerticalSrc.includes('if (!finished || token !== expandAnimTokenRef.current) return'))
assert.ok(homeVerticalSrc.includes('componentId={componentId}'))
assert.ok(homeVerticalSrc.includes('suppressStatusBar={playerOpen}'))
assert.ok(homeVerticalSrc.includes('paused={(!drawerOpen && !drawerDragging) || pauseHomeGlass}'))
assert.ok(homeVerticalSrc.includes('setOpenQueueSignal(0)'))
assert.ok(homeVerticalSrc.includes('onOverlayDismissCancel={handleOverlayDismissCancel}'))
assert.ok(homeVerticalSrc.includes('if (overlayActiveRef.current) return false'))
assert.ok(homeVerticalSrc.includes("if (navId === 'nav_setting') return false"))
assert.ok(homeVerticalSrc.includes("BackHandler.addEventListener('hardwareBackPress'"))
assert.ok(queueSheetSrc.includes('scaleSizeH(60)'))
assert.ok(queueSheetSrc.includes('removingRef'))

assert.ok(playDetailVerticalSrc.includes('useRef(0)'))
assert.ok(homeVerticalSrc.includes('FrostedGlassPauseContext'))

const utilsPkgJava = fs.readFileSync('android/app/src/main/java/com/lxnetease/music/mobile/utils/UtilsPackage.java', 'utf8')
assert.ok(utilsPkgJava.includes('new FrostedGlassViewManager()'))
assert.ok(utilsPkgJava.includes('new OpticalBlurViewManager()'))
assert.ok(utilsPkgJava.includes('new MorphClipViewManager()'))

assert.ok(localMusicSrc.includes('HomeExpandProgressContext'))
assert.ok(playDetailVerticalSrc.includes('computeMorphCoverGeometry'))
assert.ok(playDetailVerticalSrc.includes('Easing.bezier(0.22, 1, 0.36, 1)'))
assert.ok(coverBackdropSrc.includes('backdropOpacity'))
assert.ok(picSrc.includes('coverSize'))
assert.ok(picSrc.includes('hidden = false'))

assert.ok(picSrc.includes('spinTokenRef'))
assert.ok(playDetailVerticalSrc.includes('shouldPauseFlow'))

const coreThemeSrc = fs.readFileSync('src/core/theme.ts', 'utf8')
assert.ok(coreThemeSrc.includes("'theme.darkId': id"))
assert.ok(coreThemeSrc.includes("'common.isAutoTheme': false"))

console.log('Stage 1 navigation, frosted glass, shortcuts & PlayDetail tests passed')
