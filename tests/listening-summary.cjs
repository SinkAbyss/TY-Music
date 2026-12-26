const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const test = require('node:test')
const ts = require('typescript')

function compile(fileName) {
  const result = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
    fileName,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  assert.deepEqual(result.diagnostics.map(d => d.messageText), [], fileName)
  return result.outputText
}

function load(name, modules = {}) {
  const exports = {}
  const code = compile('src/core/player/' + name + '.ts')
  new Function('require', 'exports', code)(key => {
    assert.ok(key in modules, key)
    return modules[key]
  }, exports)
  return exports
}

const engine = load('listeningSummary')
const { buildMonthlySummary, buildYearlySummary, buildOnThisDaySummary } = engine
function play(day, hour, listenedSec, songId, singer = '') {
  const [y, m, d] = day.split('-').map(Number)
  const playedAt = new Date(y, m - 1, d, hour).getTime()
  return {
    id: day + hour + songId, day, songId, name: songId, singer, playedAt, listenedSec,
    source: 'local', album: '', durationSec: 300, endedAt: playedAt + listenedSec * 1000,
  }
}

const logs = [
  play('2023-12-31', 23, 100, 'old'),
  play('2024-01-01', 5, 40, 'A', '甲、乙 / 甲'),
  play('2024-01-01', 9, 60, 'A', '乙 & 甲'),
  play('2024-01-02', 21, 120, 'B', '丙; 乙，乙'),
  play('2024-12-31', 1, 250, 'A', '甲'),
  play('2025-01-01', 14, 180, 'new'),
]

test('月度统计只计目标月，合唱按歌手拆分且单次去重', () => {
  const result = buildMonthlySummary('2024-01', logs)
  assert.deepEqual(
    [result.totalSeconds, result.totalPlays, result.uniqueSongs, result.activeDays],
    [220, 3, 2, 2]
  )
  assert.deepEqual(result.peakDay, { day: '2024-01-02', totalPlays: 1, totalSeconds: 120 })
  assert.equal(result.favoritePeriod, 'night')
  assert.deepEqual(result.topSongs.map(item => item.songId), ['A', 'B'])
  assert.deepEqual(result.topArtists, [
    { name: '乙', totalPlays: 3, totalSeconds: 220 },
    { name: '甲', totalPlays: 2, totalSeconds: 100 },
    { name: '丙', totalPlays: 1, totalSeconds: 120 },
  ])
  const band = play('2024-01-03', 12, 40, 'C', 'AC/DC、Simon&Garfunkel / AC/DC')
  assert.deepEqual(buildMonthlySummary('2024-01', [band]).topArtists, [
    { name: 'AC/DC', totalPlays: 1, totalSeconds: 40 },
    { name: 'Simon&Garfunkel', totalPlays: 1, totalSeconds: 40 },
  ])
})

test('七个本地时段边界与双榜前五，次数相同按时长再按输入顺序', () => {
  const rows = [5, 9, 12, 14, 18, 21, 0].map((hour, i) =>
    play('2024-02-01', hour, [40, 60, 60, 80, 50, 30, 90][i], String(i), String(i))
  )
  const result = buildMonthlySummary('2024-02', rows)
  assert.deepEqual(result.periods.map(p => p.totalSeconds), [40, 60, 60, 80, 50, 30, 90])
  assert.equal(result.favoritePeriod, 'lateNight')
  for (const list of [result.topSongs, result.topArtists]) {
    assert.deepEqual(list.map(item => item.name), ['6', '3', '1', '2', '4'])
  }
})

test('年度统计跨年隔离，补齐十二个月并倒序列出有数据的年份', () => {
  const result = buildYearlySummary('2024', logs)
  assert.deepEqual(result.availableYears, ['2025', '2024', '2023'])
  assert.deepEqual(
    [result.totalSeconds, result.totalPlays, result.uniqueSongs, result.activeDays],
    [470, 4, 2, 3]
  )
  assert.equal(result.months.length, 12)
  assert.deepEqual(result.months[1], { month: '2024-02', totalSeconds: 0, totalPlays: 0 })
  assert.deepEqual(result.favoriteMonth, { month: '2024-12', totalSeconds: 250, totalPlays: 1 })
  assert.equal(result.favoritePeriod, 'lateNight')
  assert.equal(result.topSongs[0].totalPlays, 3)
  assert.equal(result.topArtists[0].name, '甲')
})

test('那年今日排除当年和未来，年份倒序、年内按时间升序且保留重复曲目', () => {
  const rows = [...logs].reverse().concat(play('2022-01-01', 8, 50, 'C'))
  const result = buildOnThisDaySummary('2025-01-01', rows)
  assert.deepEqual(result.groups.map(g => [g.year, g.yearsAgo]), [['2024', 1], ['2022', 3]])
  assert.deepEqual(result.groups[0].records, logs.slice(1, 3))
  assert.equal(result.groups[0].totalSeconds, 100)
  assert.equal(result.groups[0].totalPlays, 2)
  assert.deepEqual(buildOnThisDaySummary('2024-01-01', logs).groups, [])
})

test('闰日不借用相邻日期，拒绝非法日期和非闰世纪年', () => {
  const rows = ['1900-02-29', '2000-02-29', '2023-02-29', '2024-02-28', '2024-02-29', '2024-03-01']
    .map(day => play(day, 9, 42, 'A'))
  const result = buildOnThisDaySummary('2028-02-29', rows)
  assert.deepEqual(result.groups.map(g => g.yearsAgo), [4, 28])
  for (const date of ['2027-02-29', '2024-04-31', '2024-13-01', '2024-2-29']) {
    assert.deepEqual(buildOnThisDaySummary(date, rows).groups, [])
  }
})

test('无记录时不产生峰值、榜单或回忆', () => {
  const monthly = buildMonthlySummary('2024-03', logs)
  const yearly = buildYearlySummary('2026', [])
  for (const summary of [monthly, yearly]) {
    assert.equal(summary.totalPlays, 0)
    assert.equal(summary.totalSeconds, 0)
    assert.equal(summary.favoritePeriod, null)
    assert.deepEqual(summary.topSongs, [])
    assert.deepEqual(summary.topArtists, [])
  }
  assert.equal(monthly.peakDay, null)
  assert.equal(yearly.favoriteMonth, null)
  assert.deepEqual(yearly.availableYears, [])
  assert.deepEqual(buildOnThisDaySummary('2026-01-01', []).groups, [])
})

test('按目标分片查询并缓存，导入和后台写入按需失效，整库恢复全部失效', async () => {
  const events = new EventEmitter()
  events.listeningLogUpdated = () => events.emit('listeningLogUpdated')
  global.app_event = events
  let index = null
  const shards = new Map()
  const reads = []
  const log = load('listeningLog', {
    './listeningSummary': engine,
    '@/core/oneDrive/utils': { isOneDriveMusicInfo: () => false },
    '@/core/localMusic': {},
    '@/utils/data': {
      getListeningLogIndex: async () => index,
      saveListeningLogIndex: async value => { index = value },
      getListeningLogMonth: async key => {
        reads.push(key)
        return [...shards.get(key)]
      },
      saveListeningLogMonth: async (key, rows) => shards.set(key, rows),
      removeListeningLogMonth: async key => shards.delete(key),
    },
  })
  const query = () => Promise.all([
    log.getMonthlySummary('2024-01'),
    log.getYearlySummary('2024'),
    log.getOnThisDaySummary('2025-01-01'),
  ])
  const counts = async () => {
    const [month, year, day] = await query()
    return [month.totalPlays, year.totalPlays, day.groups[0]?.totalPlays ?? 0]
  }
  await log.replaceAllListeningLogs(logs)
  let updates = 0
  const unsubscribe = log.subscribeListeningArchive(() => { updates++ })
  assert.deepEqual(await counts(), [3, 4, 2])
  assert.deepEqual(reads, ['2024-01__g1', '2024-01__g1', '2024-12__g1', '2024-01__g1'])
  assert.deepEqual((await query())[1].availableYears, ['2025', '2024', '2023'])
  assert.equal(reads.length, 4)
  const previousYear = await log.getYearlySummary('2023')
  await log.importLegacyPlayHistoryToListeningLogs([{
    id: 'C', musicInfo: { id: 'C', name: 'C', source: 'local' },
    playedAt: new Date(2024, 0, 1, 12).getTime(), playTime: 40, maxTime: 300,
  }])
  assert.equal(updates, 1)
  assert.deepEqual(await counts(), [4, 5, 3])
  unsubscribe()
  assert.equal(events.listenerCount('listeningLogUpdated'), 0)

  const start = new Date(2024, 0, 1, 16).getTime()
  log.startListeningSession({ id: 'D', name: 'D', source: 'local' }, null, start, 0, 180)
  for (let s = 1; s <= 31; s++) log.updateListeningProgress(s, true, start + s * 1000)
  log.finishListeningSession(start + 31000)
  await log.flushPendingListeningWrites()
  assert.deepEqual(await counts(), [5, 6, 4])
  assert.strictEqual(await log.getYearlySummary('2023'), previousYear)
  await log.replaceAllListeningLogs([])
  assert.deepEqual(await counts(), [0, 0, 0])
  delete global.app_event
})

test('档案、回忆视图和文案通过 TypeScript 语法检查', () => {
  for (const file of ['ListeningArchive.tsx', 'ListeningMemories.tsx', 'listeningMemoriesText.ts']) {
    compile('src/screens/Home/Tabs/' + file)
  }
})
