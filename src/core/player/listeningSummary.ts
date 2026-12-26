type LogRecord = LX.Player.ListeningLogRecord
type Totals = LX.Player.ListeningTotals
type Summary = LX.Player.ListeningSummary

// 与单曲首次收听卡片使用相同的本地时段，深夜为 00:00 至 04:59。
const periods: LX.Player.ListeningPeriod[] = [
  'dawn', 'morning', 'noon', 'afternoon', 'evening', 'night', 'lateNight',
]
const periodIndex = (hour: number) => {
  if (hour < 5) return 6
  if (hour < 9) return 0
  if (hour < 12) return 1
  if (hour < 14) return 2
  if (hour < 18) return 3
  if (hour < 21) return 4
  return 5
}

// 以日志保存的本地日期归档，不因后来切换时区而重新分配日期。
const validDay = (day: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const [year, month, date] = day.split('-').map(Number)
  const value = new Date(year, month - 1, date)
  return value.getFullYear() === year && value.getMonth() === month - 1 && value.getDate() === date
}

const emptyTotals = (): Totals => ({ totalPlays: 0, totalSeconds: 0 })
const addPlay = (totals: Totals, record: LogRecord) => {
  totals.totalPlays++
  totals.totalSeconds += record.listenedSec
}

const topFive = <T extends Totals>(items: Iterable<T>) =>
  [...items]
    .sort((a, b) => b.totalPlays - a.totalPlays || b.totalSeconds - a.totalSeconds)
    .slice(0, 5)

// 峰值以收听时长为主，时长相同再比较次数，完全相同则保留首项。
const peak = <T extends Totals>(items: Iterable<T>) => {
  let best: T | null = null
  for (const item of items) {
    if (!item.totalPlays) continue
    if (
      !best ||
      item.totalSeconds > best.totalSeconds ||
      (item.totalSeconds === best.totalSeconds && item.totalPlays > best.totalPlays)
    ) {
      best = item
    }
  }
  return best
}

const summarize = (records: readonly LogRecord[]) => {
  const days = new Map<string, LX.Player.ListeningDay>()
  const songs = new Map<string, Summary['topSongs'][number]>()
  const artists = new Map<string, LX.Player.ListeningArtist>()
  const distribution = periods.map(period => ({ period, ...emptyTotals() }))
  const totals = emptyTotals()

  for (const record of records) {
    const { day, songId, name, singer, playedAt } = record
    addPlay(totals, record)
    addPlay(distribution[periodIndex(new Date(playedAt).getHours())], record)

    const daily = days.get(day) ?? { day, ...emptyTotals() }
    addPlay(daily, record)
    days.set(day, daily)

    const song = songs.get(songId) ?? { songId, name, singer, ...emptyTotals() }
    addPlay(song, record)
    songs.set(songId, song)

    // 合唱曲为每位歌手各记一次，忽略空名和同一条记录中的重复署名。
    const names = new Set(
      singer.split(/[、；;，]|\s+[/&]\s+/).map(part => part.trim()).filter(Boolean)
    )
    for (const artistName of names) {
      const artist = artists.get(artistName) ?? { name: artistName, ...emptyTotals() }
      addPlay(artist, record)
      artists.set(artistName, artist)
    }
  }

  const summary: Summary = {
    ...totals,
    uniqueSongs: songs.size,
    activeDays: days.size,
    periods: distribution,
    favoritePeriod: peak(distribution)?.period ?? null,
    topSongs: topFive(songs.values()),
    topArtists: topFive(artists.values()),
  }
  return { summary, days }
}

export const buildMonthlySummary = (
  month: string,
  records: readonly LogRecord[]
): LX.Player.MonthlySummary => {
  const { summary, days } = summarize(
    records.filter(record => record.day.slice(0, 7) === month && validDay(record.day))
  )
  return { month, ...summary, peakDay: peak(days.values()) }
}

export const buildYearlySummary = (
  year: string,
  records: readonly LogRecord[]
): LX.Player.YearlySummary => {
  const years = new Set<string>()
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: year + '-' + String(index + 1).padStart(2, '0'),
    ...emptyTotals(),
  }))
  const selected: LogRecord[] = []
  for (const record of records) {
    if (!validDay(record.day)) continue
    const recordYear = record.day.slice(0, 4)
    years.add(recordYear)
    if (recordYear !== year) continue
    selected.push(record)
    addPlay(months[Number(record.day.slice(5, 7)) - 1], record)
  }
  return {
    year,
    ...summarize(selected).summary,
    months,
    favoriteMonth: peak(months),
    availableYears: [...years].sort().reverse(),
  }
}

export const buildOnThisDaySummary = (
  today: string,
  records: readonly LogRecord[]
): LX.Player.OnThisDaySummary => {
  if (!validDay(today)) return { today, groups: [] }
  const currentYear = today.slice(0, 4)
  const byYear = new Map<string, LX.Player.OnThisDaySummary['groups'][number]>()
  for (const record of records) {
    const { day } = record
    const year = day.slice(0, 4)
    if (year >= currentYear || day.slice(4) !== today.slice(4) || !validDay(day)) continue
    let group = byYear.get(year)
    if (!group) {
      group = {
        year,
        day,
        yearsAgo: Number(currentYear) - Number(year),
        records: [],
        ...emptyTotals(),
      }
      byYear.set(year, group)
    }
    group.records.push(record)
    addPlay(group, record)
  }
  const groups = [...byYear.values()].sort((a, b) => a.yearsAgo - b.yearsAgo)
  for (const group of groups) group.records.sort((a, b) => a.playedAt - b.playedAt)
  return { today, groups }
}
