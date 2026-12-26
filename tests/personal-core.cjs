const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('fs')
const vm = require('vm')
function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync('src/core/' + file + '.ts','utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
  }).outputText
  const exports = {}
  new Function('require','exports',code)(key => { assert.ok(key in mocks, key); return mocks[key] },exports)
  return exports
}
async function test(){
  const calls = []
  const player = {isPlay:true,playMusicInfo:{musicInfo:{source:'wy',meta:{songId:12}},listId:'wy__42'}}
  const settings = { 'player.wyReportOnEnd': true, 'common.wy_cookie': 'mock' }
  const p = load('player/scrobble',{
    '@/store/setting/state':{default:{setting:settings}},'@/store/player/state':{default:player},'@/store/list/state':{},'@/config/constant':{LIST_IDS:{}},
    '@/utils/musicSdk/wy/user':{default:{scrobble:async(...args)=>calls.push(args)}}
  })
  p.updateScrobbleInfo()
  p.updateScrobbleTotalTime(220)
  for(let i=1;i<=125;i++)p.updateScrobblePlayTime(i)
  assert.equal(calls.length,0)
  p.seekScrobble(170)
  p.updateScrobblePlayTime(171)
  p.finishScrobble()
  p.finishScrobble()
  assert.deepEqual(calls,[[12,'42',126]])
  p.updateScrobbleInfo()
  p.updateScrobblePlayTime(1)
  p.finishScrobble()
  assert.equal(calls.length,1)
  settings['player.wyReportOnEnd'] = false
  p.updateScrobbleInfo()
  p.updateScrobbleTotalTime(150)
  for(let i=1;i<=74;i++)p.updateScrobblePlayTime(i)
  assert.equal(calls.length,1)
  p.updateScrobblePlayTime(75)
  assert.deepEqual(calls[1],[12,'42',75])
  settings['player.wyReportOnEnd'] = true
  p.updateScrobblePlayTime(76)
  p.finishScrobble()
  assert.equal(calls.length,2)
  let release, reads=0
  const setting = {'common.wy_cookie':'a','common.apiSource':'user_api_a'}
  const state = {default:{setting}}
  const values = {}
  const account = load('wyAccount',{
    '@/store/setting/state':state,'@/utils/log':{log:{warn(){}}},
    '@/store/user/action.ts':new Proxy({}, {get:(_,key)=>value=>{values[key]=value}}),
    '@/utils/musicSdk/wy/user':{default:{getUid: async cookie=>cookie,getUserPlaylists:uid=>++reads && uid==='a'?new Promise(r=>{release=r}):[uid],getLikedSongList:async()=>[],getAllSublist:async()=>[],getAllSubAlbumList:async()=>[]}}
  })
  const first = account.reloadWyAccount('a')
  await Promise.resolve()
  const pending=account.refreshWyPlaylists('a','a')
  assert.equal(reads,1)
  setting['common.wy_cookie']='b'
  await account.reloadWyAccount('b')
  release(['a'])
  await Promise.all([first,pending])
  assert.deepEqual(values.setWySubscribedPlaylists,['b'])
  assert.equal(values.setWyUid,'b')
  await account.reloadWyAccount('')
  assert.equal(values.setWyUid,null)
  const scripts=load('mergeSource/mergeScript')
  let request, init
  const entries=[0,1].map(index=>({index,name:'mock'+index,script:(index?"globalThis.":"")+"lx.on('request',()=>"+index+");lx.send('inited',{sources:{wy:{actions:['musicUrl'],qualitys:['128k','flac']},tx:{actions:['musicUrl'],qualitys:['128k']}}})"}))
  vm.runInNewContext(scripts.buildMergedScript(entries,{wy:1,tx:0},{},{quality:'128k',at:'test'}),{lx:{on:(event,fn)=>{request=fn},send:(_,data)=>{init=data}},setTimeout,console})
  assert.equal(await request({source:'wy'}),1)
  assert.equal(await request({source:'tx'}),0)
  assert.deepEqual(Object.keys(init.sources),['wy','tx'])
  assert.equal(init.sources.wy.qualitys.join(','),'128k')
  await assert.rejects(request({source:'mg'}),/no handler/)
  global.lx={}
  let hit=false,fail=false,unregistered=false,removed=[]
  const merge=load('mergeSource/mergeSources',{
    './mergeScript':scripts,'./mergeProbeSongs':{prepareProbeSongs:async()=>Object.fromEntries(scripts.MERGE_PLATFORMS.map(key=>[key,{}]))},
    '@/core/apiSource':{setApiSource:id=>{
      setting['common.apiSource']=id
      global.lx.apiInitPromise=[Promise.resolve(!(fail&&id==='new'))]
      if(hit && !(unregistered && id==='new'))global.lx.apis.wy={getMusicUrl:()=>({promise:Promise.resolve({url:'https://example.invalid'})})}
    }},
    '@/utils/data':{addUserApi:async()=>({id:'new'}),getUserApiScript:async()=>'/* mock */'},
    '@/store/userApi':{state:{list:[{id:'user_api_a',name:'A'},{id:'user_api_b',name:scripts.MERGED_API_NAME}]},action:{addUserApi(){}}},
    '@/core/userApi':{removeUserApi:async ids=>removed.push(...ids)},'@/store/setting/state':state,
    '@/plugins/storage':{getData:async()=>null,saveData:async()=>{}}
  })
  await assert.rejects(merge.runMergeSources(),/没有平台达标/)
  hit=true
  fail=true
  await assert.rejects(merge.runMergeSources(),/初始化失败/)
  assert.equal(setting['common.apiSource'],'user_api_a')
  assert.deepEqual(removed,['new'])
  fail=false
  unregistered=true
  await assert.rejects(merge.runMergeSources(),/未成功注册/)
  assert.equal(setting['common.apiSource'],'user_api_a')
  assert.deepEqual(removed,['new','new'])
  removed.pop()
  unregistered=false
  await assert.rejects(merge.runMergeSources({isCancelled:()=>true}),/cancelled/)
  const result=await merge.runMergeSources()
  assert.equal(result.hitCount,1)
  assert.equal(result.outcomes.filter(o=>o.kind==='none').length,4)
  assert.equal(setting['common.apiSource'],'new')
  assert.deepEqual(removed,['new'])

  // Persistent listening log tests: session accumulation, seek/pause guard, checkpoint idempotency, monthly sharding, legacy seed, and backup restore.
  const store = {
    index: null,
    months: new Map(),
    legacyHistory: [
      {
        id: 'old_1',
        musicInfo: { id: 'wy_old', name: '旧歌', singer: '歌手A', source: 'wy', meta: { albumName: '旧专' } },
        playedAt: new Date(2025, 0, 10, 12, 0, 0).getTime(),
        playTime: 135,
        maxTime: 210,
        listId: 'wy__1',
        source: 'List',
      },
      {
        id: 'old_short',
        musicInfo: { id: 'wy_short', name: '太短', singer: '歌手B', source: 'wy', meta: {} },
        playedAt: new Date(2025, 0, 11, 12, 0, 0).getTime(),
        playTime: 5,
        maxTime: 200,
        listId: null,
        source: 'List',
      },
      {
        id: 'old_od',
        musicInfo: { id: 'od_1', name: '网盘歌', singer: '歌手C', source: 'local', meta: { oneDrive: true } },
        playedAt: new Date(2025, 0, 12, 12, 0, 0).getTime(),
        playTime: 180,
        maxTime: 200,
        listId: null,
        source: 'List',
      },
    ],
  }
  let logUpdates = 0
  global.app_event = { listeningLogUpdated() { logUpdates++ } }
  const localMusicMod = load('localMusic', {
    '@/utils/fs': { readDir: async () => [], existsFile: async () => false },
    '@/utils/localMediaMetadata': { readMetadata: async () => null, readPic: async () => '' },
    '@/utils': { formatPlayTime2: v => String(v) },
  })
  const ll = load('player/listeningLog', {
    '@/core/oneDrive/utils': {
      isOneDriveMusicInfo: info => !!info && info.source === 'local' && !!info.meta?.oneDrive,
    },
    '@/core/localMusic': localMusicMod,
    '@/utils/data': {
      getListeningLogIndex: async () => (store.index ? JSON.parse(JSON.stringify(store.index)) : null),
      saveListeningLogIndex: async idx => { store.index = JSON.parse(JSON.stringify(idx)) },
      getListeningLogMonth: async m => JSON.parse(JSON.stringify(store.months.get(m) || [])),
      saveListeningLogMonth: async (m, recs) => { store.months.set(m, JSON.parse(JSON.stringify(recs))) },
      removeListeningLogMonth: async m => { store.months.delete(m) },
      getPlayHistory: async () => JSON.parse(JSON.stringify(store.legacyHistory)),
    },
  })

  // Seed legacy playHistory once (skipping short & OneDrive).
  const seeded = await ll.getAllListeningLogs()
  assert.equal(seeded.length, 1)
  assert.equal(seeded[0].id, 'legacy_old_1')
  assert.equal(seeded[0].day, '2025-01-10')
  assert.equal(store.index.seededFromPlayHistory, true)

  const songA = { id: 'wy_100', name: '普通DISCO', singer: '洛天依', source: 'wy', meta: { albumName: '专辑A', picUrl: 'https://img/a.jpg' } }
  const songShort = { id: 'local_2', name: '过场曲', singer: '洛天依', source: 'local', meta: { albumName: '专辑B' } }
  const songOd = { id: 'od_2', name: '云盘曲', singer: '未知', source: 'local', meta: { oneDrive: true } }
  const t1 = new Date(2026, 11, 23, 18, 0, 0).getTime()

  // Under 30s on normal track should not record.
  ll.startListeningSession(songA, 'wy__1', t1, 0, 200)
  for (let s = 1; s <= 15; s++) ll.updateListeningProgress(s, true, t1 + s * 1000)
  ll.finishListeningSession(t1 + 16000)
  await ll.flushPendingListeningWrites()
  assert.equal((await ll.getAllListeningLogs()).length, 1)

  // Continuous play + pause (ignored) + seek jump (ignored) + checkpoint + finish => single idempotent record with exact listenedSec.
  ll.startListeningSession(songA, 'wy__1', t1 + 20000, 0, 200)
  for (let s = 1; s <= 35; s++) ll.updateListeningProgress(s, true, t1 + 20000 + s * 1000)
  ll.updateListeningProgress(36, false, t1 + 60000) // paused: ignored
  ll.checkpointListeningSession(t1 + 61000)
  ll.seekListeningSession(150) // seek jump: must NOT add 115s
  for (let s = 151; s <= 165; s++) ll.updateListeningProgress(s, true, t1 + 70000 + (s - 150) * 1000)
  ll.finishListeningSession(t1 + 90000)
  await ll.flushPendingListeningWrites()

  const afterSongA = await ll.getListeningLogsByDay('2026-12-23')
  assert.equal(afterSongA.length, 1)
  assert.equal(afterSongA[0].listenedSec, 50) // 35 + 15
  assert.equal(afterSongA[0].album, '专辑A')

  // Replay same song (e.g. single loop) records a distinct second play.
  ll.startListeningSession(songA, 'wy__1', t1 + 100000, 0, 200)
  for (let s = 1; s <= 32; s++) ll.updateListeningProgress(s, true, t1 + 100000 + s * 1000)
  ll.finishListeningSession(t1 + 135000)
  await ll.flushPendingListeningWrites()
  assert.equal((await ll.getListeningLogsByDay('2026-12-23')).length, 2)

  // Short track (<60s): >=50% and >=10s counts as valid.
  ll.startListeningSession(songShort, null, t1 + 150000, 0, 40)
  for (let s = 1; s <= 22; s++) ll.updateListeningProgress(s, true, t1 + 150000 + s * 1000)
  ll.finishListeningSession(t1 + 175000)

  // OneDrive track is ignored.
  ll.startListeningSession(songOd, null, t1 + 180000, 0, 200)
  assert.equal(ll.hasActiveListeningSession(), false)
  await ll.flushPendingListeningWrites()

  // Cross-year retention & overview calculation.
  const overview = await ll.getListeningOverview()
  assert.equal(overview.totalPlays, 4) // 1 legacy (2025-01-10) + 2 songA + 1 songShort
  assert.equal(overview.uniqueSongs, 3)
  assert.equal(overview.activeDays, 2)
  assert.equal(overview.totalSeconds, 135 + 50 + 32 + 22)
  assert.deepEqual(store.index.months, ['2025-01', '2026-12'])
  assert.ok(logUpdates >= 3)

  // Restore backup replaces logs, deduplicates, drops invalid records, corrects invalid calendar dates, and prunes stale month shards.
  const restoredCount = await ll.replaceAllListeningLogs([
    { id: 'r1', songId: 's1', name: '歌1', singer: '手1', album: '', source: 'wy', day: '2026-99-99', playedAt: new Date(2026, 5, 1, 9, 0, 0).getTime(), endedAt: new Date(2026, 5, 1, 9, 3, 0).getTime(), listenedSec: 180, durationSec: 200 },
    { id: 'r1', songId: 's1', name: '歌1新', singer: '手1', album: '', source: 'wy', day: '2026-06-01', playedAt: new Date(2026, 5, 1, 9, 0, 0).getTime(), endedAt: new Date(2026, 5, 1, 9, 3, 0).getTime(), listenedSec: 185, durationSec: 200 },
    { id: 'r2', songId: 's2', name: '坏日期纠正', singer: '手2', album: '', source: 'wy', day: '2026-02-31', playedAt: new Date(2026, 5, 2, 10, 0, 0).getTime(), endedAt: new Date(2026, 5, 2, 10, 1, 0).getTime(), listenedSec: 60, durationSec: 120 },
    { id: '', songId: 'bad', playedAt: 0, listenedSec: 10 },
  ])
  assert.equal(restoredCount, 2)
  assert.deepEqual(store.index.months, ['2026-06'])
  assert.equal(store.months.has('2025-01'), false)
  assert.equal(store.months.has('2026-12'), false)
  const restoredAll = await ll.getAllListeningLogs()
  assert.equal(restoredAll.find(r => r.id === 'r1').listenedSec, 185)
  assert.equal(restoredAll.find(r => r.id === 'r2').day, '2026-06-02')

  // Corrupted non-empty backup array (including out-of-range Date timestamp) must reject and preserve existing archive.
  await assert.rejects(() => ll.replaceAllListeningLogs([null, { id: '', playedAt: 0 }]), /无效/)
  await assert.rejects(() => ll.replaceAllListeningLogs([
    { id: 'overflow_ts', songId: 's1', name: '坏时间戳', singer: 'x', album: '', source: 'wy', day: '2026-99-99', playedAt: 8640000000000001, listenedSec: 60, durationSec: 120 },
  ]), /无效/)
  assert.equal((await ll.getAllListeningLogs()).length, 2)

  // Backup import validates listeningLogs BEFORE overwriting lists/playHistory.
  const backupActionsSrc = fs.readFileSync('src/screens/Home/Views/Setting/settings/Backup/actions.ts', 'utf8')
  const validatePos = backupActionsSrc.indexOf('validateListeningLogsForRestore(data.listeningLogs)')
  const overwriteListsPos = backupActionsSrc.indexOf('await overwriteListFull(upgradeRestoredListsLocalPaths(validLists))')
  assert.ok(validatePos > -1 && overwriteListsPos > -1 && validatePos < overwriteListsPos)

  // Copy-on-Write generation switch: failing mid-restore on second month must NOT overwrite existing active month shard.
  let failOnMonth = '2026-07__g2'
  const llCow = load('player/listeningLog', {
    '@/core/oneDrive/utils': { isOneDriveMusicInfo: () => false },
    '@/core/localMusic': localMusicMod,
    '@/utils/data': {
      getListeningLogIndex: async () => (store.index ? JSON.parse(JSON.stringify(store.index)) : null),
      saveListeningLogIndex: async idx => { store.index = JSON.parse(JSON.stringify(idx)) },
      getListeningLogMonth: async m => JSON.parse(JSON.stringify(store.months.get(m) || [])),
      saveListeningLogMonth: async (m, recs) => {
        if (m === failOnMonth) throw new Error('simulated mid-restore failure')
        store.months.set(m, JSON.parse(JSON.stringify(recs)))
      },
      removeListeningLogMonth: async m => { store.months.delete(m) },
      getPlayHistory: async () => [],
    },
  })
  await assert.rejects(() => llCow.replaceAllListeningLogs([
    { id: 'new_m1', songId: 's9', name: '覆盖月1', singer: '手9', album: '', source: 'wy', day: '2026-06-05', playedAt: new Date(2026, 5, 5, 9, 0, 0).getTime(), endedAt: new Date(2026, 5, 5, 9, 2, 0).getTime(), listenedSec: 120, durationSec: 200 },
    { id: 'new_m2', songId: 's10', name: '失败月2', singer: '手10', album: '', source: 'wy', day: '2026-07-05', playedAt: new Date(2026, 6, 5, 9, 0, 0).getTime(), endedAt: new Date(2026, 6, 5, 9, 2, 0).getTime(), listenedSec: 120, durationSec: 200 },
  ]), /mid-restore/)
  // Active generation 1 (2026-06) remains intact with original 2 records!
  assert.equal(store.index.generation, 1)
  assert.equal((await llCow.getListeningLogsByMonth('2026-06')).length, 2)

  // Wall-clock priority during speed slider drift: native advances 2x (30s media in 15s wall time) even when setting still reports 1x => does NOT pass 30s threshold.
  const t2 = new Date(2026, 6, 10, 10, 0, 0).getTime()
  ll.startListeningSession(songA, null, t2, 0, 200, 1)
  for (let i = 1; i <= 15; i++) ll.updateListeningProgress(i * 2, true, t2 + i * 1000, 200, 1)
  ll.finishListeningSession(t2 + 16000)
  await ll.flushPendingListeningWrites()
  assert.equal((await ll.getListeningLogsByDay('2026-07-10')).length, 0)

  ll.startListeningSession(songA, null, t2 + 20000, 0, 200, 2)
  for (let i = 1; i <= 30; i++) ll.updateListeningProgress(i * 2, true, t2 + 20000 + i * 1000, 200, 2)
  ll.finishListeningSession(t2 + 51000)
  await ll.flushPendingListeningWrites()
  const rateRecords = await ll.getListeningLogsByDay('2026-07-10')
  assert.equal(rateRecords.length, 1)
  assert.equal(rateRecords[0].listenedSec, 30)

  // Playing switch tail compensation: 29.6s + 0.5s active playback before switch => 30s valid; paused switch does NOT compensate pause time.
  const tSwitch = new Date(2026, 6, 10, 11, 0, 0).getTime()
  ll.startListeningSession(songA, null, tSwitch, 0, 200, 1)
  for (let s = 1; s <= 29; s++) ll.updateListeningProgress(s, true, tSwitch + s * 1000, 200, 1)
  ll.updateListeningProgress(29.6, true, tSwitch + 29600, 200, 1)
  ll.finishListeningSession(tSwitch + 30100, { wasPlaying: true })
  await ll.flushPendingListeningWrites()
  assert.equal((await ll.getListeningLogsByDay('2026-07-10')).length, 2)

  ll.startListeningSession(songA, null, tSwitch + 40000, 0, 200, 1)
  for (let s = 1; s <= 29; s++) ll.updateListeningProgress(s, true, tSwitch + 40000 + s * 1000, 200, 1)
  ll.updateListeningProgress(29.6, true, tSwitch + 69600, 200, 1)
  ll.pauseListeningSession(tSwitch + 69700)
  ll.finishListeningSession(tSwitch + 70500, { wasPlaying: false })
  await ll.flushPendingListeningWrites()
  assert.equal((await ll.getListeningLogsByDay('2026-07-10')).length, 2)

  // Natural completion tail compensation on 10s short track (last poll at 9.2s + 0.8s tail => 10s valid).
  const t3 = new Date(2026, 6, 11, 10, 0, 0).getTime()
  ll.startListeningSession(songShort, null, t3, 0, 10, 1)
  for (let s = 1; s <= 9; s++) ll.updateListeningProgress(s, true, t3 + s * 1000, 10, 1)
  ll.updateListeningProgress(9.2, true, t3 + 9200, 10, 1)
  ll.finishListeningSession(t3 + 10000, { completed: true })
  await ll.flushPendingListeningWrites()
  const shortCompleted = await ll.getListeningLogsByDay('2026-07-11')
  assert.equal(shortCompleted.length, 1)
  assert.equal(shortCompleted[0].listenedSec, 10)

  // Retry seed from MineTab while current song already wrote to playHistory must exclude current song.
  const retryStore = { index: null, months: new Map() }
  const tSeed = new Date(2026, 6, 15, 10, 0, 0).getTime()
  const llSeedGuard = load('player/listeningLog', {
    '@/core/oneDrive/utils': { isOneDriveMusicInfo: () => false },
    '@/core/localMusic': localMusicMod,
    '@/utils/data': {
      getListeningLogIndex: async () => (retryStore.index ? JSON.parse(JSON.stringify(retryStore.index)) : null),
      saveListeningLogIndex: async idx => { retryStore.index = JSON.parse(JSON.stringify(idx)) },
      getListeningLogMonth: async m => JSON.parse(JSON.stringify(retryStore.months.get(m) || [])),
      saveListeningLogMonth: async (m, recs) => { retryStore.months.set(m, JSON.parse(JSON.stringify(recs))) },
      removeListeningLogMonth: async m => { retryStore.months.delete(m) },
      getPlayHistory: async () => [
        { id: 'current_dup', musicInfo: songA, playedAt: tSeed + 5000, playTime: 120, maxTime: 200, listId: null, source: 'List' },
      ],
    },
  })
  llSeedGuard.startListeningSession(songA, null, tSeed, 0, 200, 1)
  const overviewWhilePlaying = await llSeedGuard.getListeningOverview()
  assert.equal(overviewWhilePlaying.totalPlays, 0)

  // Cross-midnight restored session archives under the actual playback day, not the restore day.
  const restoreNight = new Date(2026, 6, 12, 23, 55, 0).getTime()
  const playNextMorning = new Date(2026, 6, 13, 0, 5, 0).getTime()
  ll.startListeningSession(songA, null, restoreNight, 60, 240, 1)
  for (let s = 1; s <= 35; s++) ll.updateListeningProgress(60 + s, true, playNextMorning + s * 1000, 240, 1)
  ll.finishListeningSession(playNextMorning + 36000)
  await ll.flushPendingListeningWrites()
  assert.equal((await ll.getListeningLogsByDay('2026-07-12')).length, 0)
  assert.equal((await ll.getListeningLogsByDay('2026-07-13')).length, 1)

  // Failed checkpoint write must NOT block final finish write from retrying.
  let failNextMonthSave = true
  const llRetry = load('player/listeningLog', {
    '@/core/oneDrive/utils': { isOneDriveMusicInfo: () => false },
    '@/core/localMusic': localMusicMod,
    '@/utils/data': {
      getListeningLogIndex: async () => (store.index ? JSON.parse(JSON.stringify(store.index)) : null),
      saveListeningLogIndex: async idx => { store.index = JSON.parse(JSON.stringify(idx)) },
      getListeningLogMonth: async m => JSON.parse(JSON.stringify(store.months.get(m) || [])),
      saveListeningLogMonth: async (m, recs) => {
        if (failNextMonthSave) {
          failNextMonthSave = false
          throw new Error('simulated disk busy')
        }
        store.months.set(m, JSON.parse(JSON.stringify(recs)))
      },
      removeListeningLogMonth: async m => { store.months.delete(m) },
      getPlayHistory: async () => [],
    },
  })
  const t4 = new Date(2026, 6, 14, 10, 0, 0).getTime()
  llRetry.startListeningSession(songA, null, t4, 0, 200, 1)
  for (let s = 1; s <= 30; s++) llRetry.updateListeningProgress(s, true, t4 + s * 1000, 200, 1)
  await llRetry.flushPendingListeningWrites()
  assert.equal((await llRetry.getListeningLogsByDay('2026-07-14')).length, 0) // checkpoint failed
  llRetry.finishListeningSession(t4 + 31000) // finish retries at same 30s
  await llRetry.flushPendingListeningWrites()
  assert.equal((await llRetry.getListeningLogsByDay('2026-07-14')).length, 1)

  // Legacy backup without listeningLogs can still import playHistory even after archive was seeded.
  const importedLegacy = await ll.importLegacyPlayHistoryToListeningLogs([
    {
      id: 'backup_hist_1',
      musicInfo: { id: 'wy_legacy_bak', name: '旧备份歌', singer: '歌手Z', source: 'wy', meta: { albumName: '旧专Z' } },
      playedAt: new Date(2026, 7, 1, 12, 0, 0).getTime(),
      playTime: 90,
      maxTime: 180,
      listId: null,
      source: 'List',
    },
  ])
  assert.equal(importedLegacy, true)
  assert.equal((await ll.getListeningLogsByDay('2026-08-01')).length, 1)

  // Per-song listening stats (first listen timestamp + play count + total seconds) & moment formatting.
  const songAStats = await ll.getSongListeningStats('wy_100')
  assert.equal(songAStats.playCount, 4) // 2x test (30s) + playing switch (30s) + cross-midnight (35s) + retry test (30s)
  assert.equal(songAStats.totalSeconds, 30 + 30 + 35 + 30)
  assert.equal(songAStats.firstPlayedAt, t2 + 20000 + 1000)
  const moment = ll.formatFirstListenMoment(new Date(2026, 5, 6, 21, 43, 0).getTime())
  assert.equal(moment.period, '长夏的晚上')
  assert.equal(moment.timeText, '2026.06.06 21:43')

  // Portable local music path conversion (Android primary SAF URI -> /storage/emulated/0/...) & backup settings preservation.
  assert.equal(
    localMusicMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/primary%3AMusic%2FLocal/document/primary%3AMusic%2FLocal'),
    '/storage/emulated/0/Music/Local',
  )
  assert.equal(
    localMusicMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/primary%3A..%2Fsecret'),
    'content://com.android.externalstorage.documents/tree/primary%3A..%2Fsecret',
  )
  assert.equal(
    localMusicMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/1234-5678%3AMusic'),
    'content://com.android.externalstorage.documents/tree/1234-5678%3AMusic',
  )
  assert.equal(
    localMusicMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/home%3AMusic%2FHiRes'),
    '/storage/emulated/0/Documents/Music/HiRes',
  )
  assert.equal(
    localMusicMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/home%3A'),
    '/storage/emulated/0/Documents',
  )
  assert.equal(
    localMusicMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/home%3A..%2Fsecret'),
    'content://com.android.externalstorage.documents/tree/home%3A..%2Fsecret',
  )

  // scanLocalMusic skips non-existent optional default download dir when storage permission is granted,
  // but still reports errors when permission is missing, dir exists yet fails readDir, or path is non-optional.
  const existingDirs = new Set(['/storage/emulated/0/Music/MySongs'])
  const scanFsMod = load('localMusic', {
    '@/utils/fs': {
      existsFile: async p => existingDirs.has(p),
      readDir: async p => {
        if (p === '/storage/emulated/0/Music/MySongs') {
          return [{ isDirectory: false, isFile: true, name: 'a.flac', path: '/storage/emulated/0/Music/MySongs/a.flac', size: 1000, lastModified: 100 }]
        }
        throw new Error('permission denied')
      },
    },
    '@/utils/localMediaMetadata': { readMetadata: async () => ({ name: 'A', singer: 'S', albumName: 'Al', interval: 120, bitrate: 900, ext: 'flac' }), readPic: async () => '' },
    '@/utils': { formatPlayTime2: v => String(v) },
  })
  const defaultDlDir = '/storage/emulated/0/Music/LX-N Music'
  const scanOk = await scanFsMod.scanLocalMusic([defaultDlDir, '/storage/emulated/0/Music/MySongs'], new Set(), () => false, {
    optionalPaths: new Set([defaultDlDir]),
    hasStoragePermission: true,
  })
  assert.deepEqual(scanOk.errors, [])
  assert.equal(scanOk.entries.length, 1)

  const scanNoPerm = await scanFsMod.scanLocalMusic([defaultDlDir], new Set(), () => false, {
    optionalPaths: new Set([defaultDlDir]),
    hasStoragePermission: false,
  })
  assert.deepEqual(scanNoPerm.errors, [defaultDlDir])

  existingDirs.add(defaultDlDir)
  const scanExistsButDenied = await scanFsMod.scanLocalMusic([defaultDlDir], new Set(), () => false, {
    optionalPaths: new Set([defaultDlDir]),
    hasStoragePermission: true,
  })
  assert.deepEqual(scanExistsButDenied.errors, [defaultDlDir])
  existingDirs.delete(defaultDlDir)

  const scanMissingUserDir = await scanFsMod.scanLocalMusic(['/storage/emulated/0/Music/Deleted'], new Set(), () => false, {
    optionalPaths: new Set([defaultDlDir]),
    hasStoragePermission: true,
  })
  assert.deepEqual(scanMissingUserDir.errors, ['/storage/emulated/0/Music/Deleted'])

  // If existsFile itself throws on an optional default dir, treat as error and preserve cached entries.
  const scanProbeErrorMod = load('localMusic', {
    '@/utils/fs': {
      externalStorageDirectoryPath: '/storage/emulated/10',
      existsFile: async () => { throw new Error('io failure') },
      readDir: async () => { throw new Error('permission denied') },
    },
    '@/utils/localMediaMetadata': { readMetadata: async () => null, readPic: async () => '' },
    '@/utils': { formatPlayTime2: v => String(v) },
  })
  assert.equal(
    scanProbeErrorMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/primary%3AMusic'),
    '/storage/emulated/10/Music',
  )
  assert.equal(
    scanProbeErrorMod.resolvePortableLocalPath('content://com.android.externalstorage.documents/tree/home%3AAudio'),
    '/storage/emulated/10/Documents/Audio',
  )
  const cachedEntry = {
    modifiedAt: 100,
    bitrate: 320,
    size: 500,
    rootPath: defaultDlDir,
    musicInfo: { id: `${defaultDlDir}/keep.mp3`, name: 'keep', singer: 's', source: 'local', interval: '01:00', meta: { albumName: '', filePath: `${defaultDlDir}/keep.mp3`, songId: `${defaultDlDir}/keep.mp3`, picUrl: '', ext: 'mp3' } },
  }
  const scanProbeErr = await scanProbeErrorMod.scanLocalMusic([defaultDlDir], new Set(), () => false, {
    previousEntries: [cachedEntry],
    optionalPaths: new Set([defaultDlDir]),
    hasStoragePermission: true,
  })
  assert.deepEqual(scanProbeErr.errors, [defaultDlDir])
  assert.equal(scanProbeErr.entries.length, 1)
  assert.equal(scanProbeErr.entries[0].musicInfo.id, cachedEntry.musicInfo.id)

  // Local song listening stats match seamlessly across legacy SAF URI and converted standard path.
  const safSongStats = ll.computeSongListeningStats([
    {
      id: 'saf_log_1',
      songId: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fhaibian.flac',
      name: '海边城',
      singer: '洛天依',
      album: '海边城',
      source: 'local',
      day: '2026-12-20',
      playedAt: new Date(2026, 11, 20, 20, 0, 0).getTime(),
      endedAt: new Date(2026, 11, 20, 20, 3, 0).getTime(),
      listenedSec: 180,
      durationSec: 200,
    },
  ], '/storage/emulated/0/Music/haibian.flac')
  assert.equal(safSongStats.playCount, 1)
  assert.equal(safSongStats.totalSeconds, 180)

  const compareVer = (a, b) => {
    const pa = String(a || '0').split('.').map(Number)
    const pb = String(b || '0').split('.').map(Number)
    const len = Math.max(pa.length, pb.length)
    for (let i = 0; i < len; i++) {
      const diff = (pa[i] || 0) - (pb[i] || 0)
      if (diff !== 0) return diff > 0 ? 1 : -1
    }
    return 0
  }
  const defaultSettingMod = load('../config/defaultSetting', {})
  assert.equal(defaultSettingMod.default['theme.surfaceMaterial'], 'transparent')
  assert.equal(defaultSettingMod.default.version, '2.6')
  assert.equal(defaultSettingMod.default['theme.miniPlayerStyle'], 'floating')
  const themes = load('../theme/themes/themes')
  const migrateSettingMod = load('../config/migrateSetting', {
    '@/config/defaultSetting': defaultSettingMod,
    '@/utils': { compareVer },
    '@/theme/themes/themes': themes,
    '@/theme/themes/presets': load('../theme/themes/presets', { './themes': themes }),
  })
  const backupDataMod = load('backupData', {
    '@/core/localMusic': localMusicMod,
    '@/config/defaultSetting': defaultSettingMod,
    '@/config/migrateSetting': migrateSettingMod,
  })
  for (const style of [undefined, null, 'Classic', ['classic'], 'floating', 'classic']) {
    const legacy = { version: '2.5', 'theme.miniPlayerStyle': style }
    const expected = style === 'classic' ? 'classic' : 'floating'
    for (const settings of [
      migrateSettingMod.default(legacy),
      backupDataMod.normalizeBackupSettingsForRestore(legacy).settings,
      backupDataMod.normalizeBackupSettingsForRestore({ ...legacy, version: '2.6' }).settings,
    ]) assert.equal(settings['theme.miniPlayerStyle'], expected)
  }
  const wallpaperPaths = {
    'theme.customBgPicPath': '/test/global.jpg',
    'theme.playerBgPicPath': '/test/player.jpg',
  }
  for (const oldMode of ['flow', 'theme']) {
    const legacy = {
      version: '2.2', ...wallpaperPaths, 'theme.background': 'cover',
      'theme.playerBackground': oldMode, 'theme.blur': 9, 'theme.picOpacity': 0,
    }
    for (const migrated of [
      migrateSettingMod.default(legacy),
      backupDataMod.normalizeBackupSettingsForRestore(legacy).settings,
      backupDataMod.normalizeBackupSettingsForRestore({ ...legacy, version: undefined }).settings,
    ]) {
      assert.equal(migrated['theme.background'], 'default')
      assert.equal(migrated['theme.playerBackground'], 'followUi')
      for (const [key, value] of Object.entries(wallpaperPaths)) assert.equal(migrated[key], value)
      assert.equal(migrated['theme.headerStyle'], 'floating')
      assert.equal(migrated['theme.surfaceMaterial'], 'transparent')
      assert.equal(migrated['theme.headerBackdrop'], 'progressive')
      assert.equal(migrated['playDetail.style'], 'default')
      assert.equal(migrated['playDetail.dynamicFlow'], true)
      assert.equal(migrated['playDetail.immersiveAutoTone'], true)
      assert.equal(migrated['theme.playerBlur'], 9)
      assert.equal(migrated['theme.playerPicOpacity'], 0)
    }
  }
  assert.match(backupActionsSrc, /fullSettings: Partial<LX.AppSetting> = \{ \.\.\.settingState.setting \}[\s\S]*?settings: fullSettings,/)
  const fullSettings = {
    ...defaultSettingMod.default, ...wallpaperPaths,
    'theme.surfaceMaterial': 'regular',
    'theme.miniPlayerStyle': 'classic',
    'theme.headerBackdrop': 'mask',
    'theme.headerStyle': 'classic', 'theme.playerBackground': 'darkFlow',
    'playDetail.style': 'immersive', 'playDetail.dynamicFlow': false,
    'playDetail.immersiveAutoTone': false, 'theme.playerBlur': 31, 'theme.playerPicOpacity': 55,
  }
  const oldHeader = { version: '2.3', 'theme.headerStyle': 'floating' }
  const previousSettings = { version: '2.4', 'theme.headerBackdrop': 'none' }
  const restored = backupDataMod.normalizeBackupSettingsForRestore(previousSettings).settings
  assert.equal(restored['theme.surfaceMaterial'], 'transparent')
  assert.equal(restored['theme.headerBackdrop'], 'none')
  const migratedSolid = migrateSettingMod.default({ ...previousSettings, 'theme.surfaceMaterial': 'solid' })
  assert.equal(migratedSolid['theme.surfaceMaterial'], 'solid')
  const invalidMaterial = { ...previousSettings, 'theme.surfaceMaterial': 1 }
  assert.deepEqual([
    migrateSettingMod.default(invalidMaterial),
    backupDataMod.normalizeBackupSettingsForRestore(invalidMaterial).settings,
    backupDataMod.normalizeBackupSettingsForRestore({ ...invalidMaterial, version: defaultSettingMod.default.version }).settings,
  ].map(settings => settings['theme.surfaceMaterial']), ['transparent', 'transparent', 'transparent'])
  assert.equal(backupDataMod.normalizeBackupSettingsForRestore(oldHeader).settings['theme.headerBackdrop'], 'progressive')
  assert.equal(migrateSettingMod.default({ ...oldHeader, 'theme.headerBackdrop': 'none' })['theme.headerBackdrop'], 'none')
  const roundTrip = backupDataMod.normalizeBackupSettingsForRestore(JSON.parse(JSON.stringify(fullSettings)))
  for (const key of Object.keys(fullSettings).filter(key => /^(theme|playDetail)\./.test(key))) {
    assert.equal(roundTrip.settings[key], fullSettings[key], key)
  }

  const restoredSettings = backupDataMod.normalizeBackupSettingsForRestore({
    version: '2.0',
    'playDetail.isCoverSpin': true,
    'common.wy_cookie': 'MUSIC_U=secret_local_only;',
    'sync.webdav.password': 'wd_pass',
    'localMusic.paths': JSON.stringify([
      'content://com.android.externalstorage.documents/tree/primary%3AMusic%2FFlac',
      '/storage/emulated/0/Music/Flac/',
    ]),
    'download.path': 'content://com.android.externalstorage.documents/tree/ABCD-1234%3ADownloads',
  })
  assert.equal(restoredSettings.settings['common.wy_cookie'], 'MUSIC_U=secret_local_only;')
  assert.equal(restoredSettings.settings['sync.webdav.password'], 'wd_pass')
  assert.equal(restoredSettings.settings['playDetail.isCoverSpin'], true)
  assert.equal(restoredSettings.settings['playDetail.style'], 'circle')
  assert.equal(migrateSettingMod.default({ version: '2.0' })['playDetail.isCoverSpin'], false)
  assert.equal('version' in restoredSettings.settings, false)
  assert.deepEqual(JSON.parse(restoredSettings.settings['localMusic.paths']), [
    '/storage/emulated/0/Music/Flac',
  ])
  assert.equal(restoredSettings.hasUnmappedContentPaths, true)

  const restoredV21 = backupDataMod.normalizeBackupSettingsForRestore({
    version: '2.1',
    'playDetail.isCoverSpin': true,
  })
  assert.equal(restoredV21.settings['playDetail.isCoverSpin'], true)
  assert.equal(restoredV21.settings['playDetail.style'], 'circle')
  const spinning = { version: '2.2', 'playDetail.isCoverSpin': true }
  assert.equal(migrateSettingMod.default(spinning)['playDetail.style'], 'circle')
  assert.equal(migrateSettingMod.default({ ...spinning, 'playDetail.style': 'immersive' })['playDetail.style'], 'immersive')
  assert.throws(() => backupDataMod.normalizeBackupSettingsForRestore({ 'theme.playerBgPicPath': null }), /背景图片路径/)
  assert.throws(() => backupDataMod.normalizeBackupSettingsForRestore({ 'theme.accentColor': 123 }), /主题颜色/)
  assert.equal('version' in restoredV21.settings, false)
  const manualDark = { version: '2.1', 'common.isAutoTheme': true, 'theme.id': 'tianyi_dark' }
  assert.equal(migrateSettingMod.default(manualDark)['theme.mode'], 'dark')
  assert.equal(backupDataMod.normalizeBackupSettingsForRestore(manualDark).settings['theme.mode'], 'dark')
  assert.equal(migrateSettingMod.default({ ...manualDark, 'theme.id': 'tianyi_light' })['theme.mode'], 'system')
  assert.equal(backupDataMod.normalizeBackupSettingsForRestore({ 'theme.accentColor': '#66ccff' }).settings['theme.accentColor'], '#66CCFF')

  // 换图写入失败必须保留旧图，共用图片仅在最后一个引用成功移除后清理。
  const oldImage = 'file:///test/backgrounds/bg_1.jpg'
  const bgState = { setting: { 'theme.customBgPicPath': oldImage, 'theme.playerBgPicPath': oldImage, 'theme.playerBackground': 'custom' } }
  const imageOps = []
  let failWrite = false
  const { replaceBackgroundImage } = load('backgroundImage', {
    '@/config/constant': { storageDataPrefix: { setting: 'settings' } },
    '@/store/setting/state': { default: bgState },
    '@/store/setting/action': { default: { updateSetting: patch => { bgState.setting = { ...bgState.setting, ...patch } } } },
    '@/plugins/storage': { saveDataAtomic: async () => {
      if (failWrite) throw Error('disk full')
      imageOps.push('saved')
    } },
    '@/utils/fs': { privateStorageDirectoryPath: '/test', existsFile: async () => true, unlink: async path => imageOps.push(path) },
  })
  await replaceBackgroundImage(false, 'file:///test/backgrounds/bg_2.jpg')
  assert.deepEqual(imageOps, ['saved'])
  failWrite = true
  await assert.rejects(replaceBackgroundImage(true, 'file:///test/backgrounds/bg_3.jpg'), /disk full/)
  assert.equal(bgState.setting['theme.playerBgPicPath'], oldImage)
  assert.equal(bgState.setting['theme.playerBackground'], 'custom')
  assert.deepEqual(imageOps, ['saved', '/test/backgrounds/bg_3.jpg'])
  failWrite = false
  await replaceBackgroundImage(true, '')
  assert.deepEqual(imageOps, ['saved', '/test/backgrounds/bg_3.jpg', 'saved', '/test/backgrounds/bg_1.jpg'])

  // Corrupted user theme missing themeColors/extInfo must be rejected before restore; real LX.Theme structure (c-primary/c-850/c-450 + extInfo) must pass.
  assert.throws(
    () => backupDataMod.validateBackupUserThemes([{ id: 'bad', name: '坏主题', isDark: false, config: {} }]),
    /损坏/,
  )
  const validThemes = backupDataMod.validateBackupUserThemes([
    {
      id: 'ty_custom',
      name: '天依',
      isDark: false,
      config: {
        themeColors: {
          'c-primary': '#66ccff',
          'c-850': '#222222',
          'c-450': '#666666',
        },
        extInfo: {
          'c-main-background': '#ffffff',
        },
      },
    },
  ])
  assert.equal(validThemes.length, 1)

  // Corrupted lists / userApis must be rejected upfront; optional tempList must stay undefined when omitted.
  assert.throws(() => backupDataMod.validateBackupLists({ defaultList: [], loveList: [], userList: 'bad' }), /损坏/)
  assert.throws(() => backupDataMod.validateBackupUserApis({ list: [] }), /不完整/)

  const upgradedLists = backupDataMod.upgradeRestoredListsLocalPaths({
    defaultList: [{
      id: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fa.mp3',
      name: 'a',
      singer: 'b',
      source: 'local',
      meta: { filePath: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fa.mp3', songId: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fa.mp3', ext: 'mp3', albumName: '' },
    }],
    loveList: [],
    userList: [],
  })
  assert.equal(upgradedLists.defaultList[0].id, '/storage/emulated/0/Music/a.mp3')
  assert.equal(upgradedLists.defaultList[0].meta.filePath, '/storage/emulated/0/Music/a.mp3')
  assert.equal(upgradedLists.tempList, undefined)

  // PlayHistory local SAF paths are upgraded too.
  const upgradedHistory = backupDataMod.upgradeRestoredPlayHistoryLocalPaths([
    {
      id: 'h1',
      musicInfo: {
        id: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fb.flac',
        name: 'b',
        singer: 'c',
        source: 'local',
        meta: { filePath: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fb.flac', songId: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fb.flac', ext: 'flac', albumName: '' },
      },
      playedAt: 1000,
      playTime: 60,
      maxTime: 180,
      listId: null,
      source: 'List',
    },
  ])
  assert.equal(upgradedHistory[0].musicInfo.id, '/storage/emulated/0/Music/b.flac')
  assert.equal(upgradedHistory[0].musicInfo.meta.filePath, '/storage/emulated/0/Music/b.flac')

  // Local backup tasks keep remote ownership intact (never turn remote tasks into local ones) and convert local SAF filePaths.
  const localTasks = backupDataMod.normalizeLocalBackupDownloadTasks([
    { id: 't1', status: 'downloading', isRemoteSynced: false, filePath: 'content://com.android.externalstorage.documents/tree/primary%3AMusic/document/primary%3AMusic%2Fdl.mp3', musicInfo: { id: 'm1', source: 'wy' }, progress: { percent: 0.5, downloaded: 10, total: 20, speed: '1MB/s' } },
    { id: 't2', status: 'completed', isRemoteSynced: true, filePath: '/other-device/song.mp3', musicInfo: { id: 'm2', source: 'wy' }, progress: { percent: 1, downloaded: 20, total: 20, speed: '' } },
  ])
  assert.equal(localTasks[0].status, 'paused')
  assert.equal(localTasks[0].isRemoteSynced, false)
  assert.equal(localTasks[0].filePath, '/storage/emulated/0/Music/dl.mp3')
  assert.equal(localTasks[1].status, 'completed')
  assert.equal(localTasks[1].isRemoteSynced, true)
  assert.equal(localTasks[1].filePath, '/other-device/song.mp3')

  // Verify Backup/actions.ts performs upfront validation for themes/lists/userApis and syncs wySession/apiSource/searchActions.
  assert.ok(backupActionsSrc.indexOf('validateBackupUserThemes(data.userThemes)') < overwriteListsPos)
  assert.ok(backupActionsSrc.indexOf('validateBackupLists(data.lists)') < overwriteListsPos)
  assert.ok(backupActionsSrc.indexOf('validateBackupUserApis(data.userApis)') < overwriteListsPos)
  assert.ok(backupActionsSrc.includes('setWyCookie(nextCookie)'))
  assert.ok(backupActionsSrc.includes('nextCookie !== undefined && nextCookie === prevCookie'))
  assert.ok(backupActionsSrc.includes("typeof activeApiSource === 'string'"))
  assert.ok(backupActionsSrc.includes('searchActions.setHistoryWord(searchHistory)'))

  // Verify request.js disables OkHttp CookieJar (credentials: 'omit') for NetEase and explicit Cookie headers
  // so stale/guest native CookieManager entries never overwrite restored or switched cookies.
  const requestCode = ts.transpileModule(fs.readFileSync('src/utils/request.js', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, allowJs: true },
  }).outputText
  const reqSetting = { 'common.wy_cookie': 'MUSIC_U=restored_u; __csrf=restored_csrf' }
  const fetchCalls = []
  const prevFetch = global.fetch
  global.fetch = async (url, opts) => {
    fetchCalls.push({ url, opts })
    return {
      status: 200,
      statusText: 'OK',
      url,
      ok: true,
      headers: { map: {} },
      text: async () => '{"code":200}',
    }
  }
  try {
    const reqExports = {}
    const reqMocks = {
      'react-native-background-timer': { default: { setTimeout: () => 1, clearTimeout() {} } },
      './message': { requestMsg: { unachievable: 'u', timeout: 't', notConnectNetwork: 'n' } },
      './musicSdk/options': { bHh: '' },
      'pako': { deflateRaw: x => x },
      '@/store/setting/state': { default: { setting: reqSetting } },
      '@/utils/tools': { toast() {} },
    }
    new Function('require', 'exports', requestCode)(key => { assert.ok(key in reqMocks, key); return reqMocks[key] }, reqExports)

    await reqExports.httpFetch('https://music.163.com/weapi/nuser/account/get', {
      method: 'post',
      headers: { cookie: 'MUSIC_U=explicit_u; __csrf=explicit_csrf' },
    }).promise
    assert.equal(fetchCalls[0].opts.credentials, 'omit')
    assert.equal(fetchCalls[0].opts.headers.cookie, 'MUSIC_U=explicit_u; __csrf=explicit_csrf')

    await reqExports.httpFetch('https://music.163.com/weapi/artist/sublist', { method: 'post' }).promise
    assert.equal(fetchCalls[1].opts.credentials, 'omit')
    assert.equal(fetchCalls[1].opts.headers.cookie, 'MUSIC_U=restored_u; __csrf=restored_csrf')

    reqSetting['common.wy_cookie'] = ''
    await reqExports.httpFetch('https://music.163.com/weapi/toplist', { method: 'get' }).promise
    assert.equal(fetchCalls[2].opts.credentials, 'omit')
    assert.equal('cookie' in fetchCalls[2].opts.headers, false)

    await reqExports.httpFetch('https://example.com/api', { headers: { Cookie: 'sid=1' } }).promise
    assert.equal(fetchCalls[3].opts.credentials, 'omit')

    await reqExports.httpFetch('https://example.com/public', {}).promise
    assert.equal(fetchCalls[4].opts.credentials, undefined)

    await reqExports.httpFetch('https://music.163.com/custom', { credentials: 'include' }).promise
    assert.equal(fetchCalls[5].opts.credentials, 'include')
  } finally {
    global.fetch = prevFetch
  }

  // Verify songList.getListDetail uses current account cookie for normal IDs and scopes ###token to that call only.
  const songListCode = ts.transpileModule(fs.readFileSync('src/utils/musicSdk/wy/songList.js', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, allowJs: true },
  }).outputText
  const songListCalls = []
  const songListSetting = { 'common.wy_cookie': 'MUSIC_U=account_u; __csrf=account_csrf' }
  const songListExports = {}
  const songListMocks = {
    './utils/crypto': { weapi: data => data, linuxapi: data => data },
    '../../request': {
      httpFetch: (url, opts) => {
        songListCalls.push({ url, opts })
        return {
          promise: Promise.resolve({
            statusCode: 200,
            body: {
              code: 200,
              playlist: { trackIds: [], name: 'P', coverImgUrl: '', description: '', playCount: 0, creator: { nickname: 'N' }, userId: 1 },
              privileges: [],
            },
          }),
        }
      },
    },
    '../../index': { formatPlayTime: x => x, sizeFormate: x => x, dateFormat: x => x, formatPlayCount: x => String(x) },
    './musicDetail': { default: { getList: async () => ({ list: [] }) } },
    './utils/index': { eapiRequest: () => ({ promise: Promise.resolve({}) }) },
    '../utils': { formatSingerName: () => '' },
    '@/store/setting/state': { default: { setting: songListSetting } },
  }
  new Function('require', 'exports', songListCode)(key => { assert.ok(key in songListMocks, key); return songListMocks[key] }, songListExports)
  await songListExports.default.getListDetail('12345', 1)
  assert.equal(songListCalls[0].opts.headers.cookie, 'MUSIC_U=account_u; __csrf=account_csrf')
  assert.equal(songListCalls[0].opts.form.csrf_token, 'account_csrf')
  await songListExports.default.getListDetail('67890###temp_token', 1)
  assert.equal(songListCalls[1].opts.headers.cookie, 'MUSIC_U=temp_token')
  await songListExports.default.getListDetail('12345', 1)
  assert.equal(songListCalls[2].opts.headers.cookie, 'MUSIC_U=account_u; __csrf=account_csrf')

  // Verify wySession clears guest MUSIC_A and replays raw Set-Cookie headers on refreshWySession without losing Domain/Expires.
  const loginCookieCode = ts.transpileModule(fs.readFileSync('src/utils/musicSdk/wy/loginCookie.js', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, allowJs: true },
  }).outputText
  const loginCookieExports = {}
  new Function('require', 'exports', loginCookieCode)(() => { throw new Error('unexpected require') }, loginCookieExports)
  const rawSetCookie = 'MUSIC_U=new_u; Domain=.163.com; Path=/; Expires=Fri, 31 Dec 2027 23:59:59 GMT; HttpOnly; Secure, __csrf=new_csrf; Domain=.music.163.com; Path=/'
  const extractedSetCookies = loginCookieExports.extractSetCookieHeaders({ 'Set-Cookie': rawSetCookie })
  assert.equal(extractedSetCookies.length, 2)
  assert.ok(extractedSetCookies[0].includes('Domain=.163.com'))
  assert.ok(extractedSetCookies[0].includes('Expires=Fri, 31 Dec 2027 23:59:59 GMT'))

  const wySessionSetting = { 'common.wy_cookie': 'MUSIC_U=old_u; __csrf=old_csrf' }
  const nativeSetFromRespCalls = []
  const nativeSetCalls = []
  let nativeFlushCount = 0
  const wySessionMod = load('wySession', {
    'react-native': { AppState: { addEventListener() {} }, Platform: { OS: 'android' } },
    '@react-native-cookies/cookies': {
      default: {
        setFromResponse: async (url, header) => { nativeSetFromRespCalls.push({ url, header }) },
        set: async (url, obj) => { nativeSetCalls.push({ url, obj }) },
        flush: async () => { nativeFlushCount++ },
      },
    },
    '@/store/setting/state': { default: { setting: wySessionSetting } },
    '@/core/common': { updateSetting: patch => Object.assign(wySessionSetting, patch) },
    '@/plugins/storage': { getData: async () => null, saveData: async () => {} },
    '@/utils/tools': { toMD5: s => `md5_${s}` },
    '@/utils/musicSdk/wy/user': {
      default: {
        refreshLoginWithHeaders: async () => ({
          cookie: 'MUSIC_U=new_u; __csrf=new_csrf',
          setCookies: extractedSetCookies,
        }),
      },
    },
    '@/utils/musicSdk/wy/loginCookie': loginCookieExports,
  })
  await wySessionMod.refreshWySession()
  assert.equal(wySessionSetting['common.wy_cookie'], 'MUSIC_U=new_u; __csrf=new_csrf')
  assert.equal(nativeSetCalls.length, 0)
  assert.deepEqual(nativeSetFromRespCalls.map(c => c.header), extractedSetCookies)
  assert.ok(nativeFlushCount >= 1)
  const wySessionSrc = fs.readFileSync('src/core/wySession.ts', 'utf8')
  assert.ok(wySessionSrc.includes("'MUSIC_A'"))

  console.log('Playback, account switch, merge routing, listening log, song stats, full backup and rollback passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
