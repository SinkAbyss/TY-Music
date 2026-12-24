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

// 4-Tab routing model tests.
const tabs = load(fs.readFileSync('src/screens/Home/tabs.ts', 'utf8'), {
  '@/config/constant': { NAV_MENUS },
})

assert.deepEqual(
  tabs.PRIMARY_TABS.map(item => item.id),
  ['discover', 'netease', 'library', 'mine'],
)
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

console.log('4-Tab navigation & grouping tests passed')
