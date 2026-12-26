import { memo, useEffect, useReducer, useState } from 'react'
import { AppState, ScrollView, SectionList, TouchableOpacity, View } from 'react-native'
import { setNavActiveId } from '@/core/common'
import commonState from '@/store/common/state'
import { useHeaderTopInset, useMiniPlayerInset } from '../Vertical/homeOverlayBridge'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { formatLocalDay, subscribeListeningArchive, getMonthlySummary, getYearlySummary, getOnThisDaySummary } from '@/core/player/listeningLog'
import { useI18n } from '@/lang'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { dateFormat, formatPlayTime2 } from '@/utils/common'
import { createStyle } from '@/utils/tools'
import { useMemoriesText } from './listeningMemoriesText'

type Translate = ReturnType<typeof useI18n>
type Report = LX.Player.MonthlySummary | LX.Player.YearlySummary
type Page = 'nav_month' | 'nav_year' | 'nav_today'

export const durationText = (seconds: number, t: Translate) => {
  if (seconds < 60) return t('mine_seconds', { count: seconds })
  const minutes = Number((seconds / 60).toFixed(1))
  if (minutes < 60) return t('mine_minutes', { count: minutes })
  return t('mine_hours', { count: Number((seconds / 3600).toFixed(1)) })
}

export const ListeningRow = memo(({ record }: { record: LX.Player.ListeningLogRecord }) => {
  const theme = useTheme()
  const t = useI18n()
  return (
    <View style={[styles.record, { borderTopColor: theme['c-border-background'] }]}>
      <Text size={12} color={theme['c-font-label']} style={styles.digits}>
        {dateFormat(record.playedAt, 'h:m')}
      </Text>
      <View style={styles.track}>
        <Text size={15} numberOfLines={1}>{record.name || t('mine_untitled')}</Text>
        <Text size={12} color={theme['c-font-label']} numberOfLines={1}>
          {record.singer || t('song_info_unknown_singer')}
        </Text>
      </View>
      <Text size={13} style={styles.digits}>{formatPlayTime2(record.listenedSec)}</Text>
    </View>
  )
})

export function ListeningStats({ overview }: { overview?: LX.Player.ListeningOverview | null }) {
  const t = useI18n()
  const theme = useTheme()
  const seconds = overview?.totalSeconds
  const time = seconds == null ? '—' : seconds < 3600 ? durationText(seconds, t)
    : t('mine_hours', { count: Math.floor(seconds / 3600) }) + ' ' +
      t('mine_minutes', { count: Math.floor(seconds % 3600 / 60) })
  return (
    <View style={[styles.hero, { backgroundColor: theme['c-primary-alpha-900'] }]}>
      <View pointerEvents="none" style={styles.disc}>
        <SvgIcon name="album-disc" rawSize={138} color={theme['c-primary']} />
      </View>
      <Text size={13} color={theme['c-font-label']}>{t('mine_total_duration')}</Text>
      <Text size={31} numberOfLines={1} adjustsFontSizeToFit color={theme['c-primary-font']} style={styles.figure}>
        {time}
      </Text>
      <View style={styles.line}>
        {[[t('mine_unique_songs'), overview?.uniqueSongs], [t('mine_active_days'), overview?.activeDays]].map(([label, value]) => (
          <View key={label} style={styles.track}>
            <Text size={18} style={styles.figure}>{value ?? '—'}</Text>
            <Text size={12} color={theme['c-font-label']}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function ReportContent({ report }: { report: Report }) {
  const theme = useTheme()
  const t = useI18n()
  const text = useMemoriesText()
  const label = theme['c-font-label']
  const accent = theme['c-primary-font']
  const surface = useCardSurface()
  const bottom = useMiniPlayerInset()
  const yearly = 'months' in report
  const best = yearly ? report.favoriteMonth : report.peakDay
  if (!best || !report.favoritePeriod) {
    return (
      <Text color={label} style={styles.empty}>
        {yearly ? text.emptyYear : t('mine_empty_month')}
      </Text>
    )
  }

  const distribution = yearly ? report.months : report.periods
  const max = Math.max(1, ...distribution.map(item => item.totalSeconds))
  const rankings: Array<{
    title: string
    items: Array<LX.Player.ListeningArtist & { songId?: string; singer?: string }>
  }> = [
    { title: text.songs, items: report.topSongs },
    { title: text.artists, items: report.topArtists },
  ]
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingBottom: bottom + 20 }]}>
      <View style={[styles.panel, { backgroundColor: surface }]}>
        <ListeningStats overview={report} />
      </View>
      <View style={[styles.block, { backgroundColor: surface }]}>
        <View style={styles.line}>
          <SvgIcon name="star-filled" size={19} color={accent} />
          <Text size={14} color={label}>{yearly ? text.peakMonth : text.peakDay}</Text>
        </View>
        <View style={styles.line}>
          <Text size={23} style={[styles.track, styles.figure]}>{'month' in best ? best.month : best.day}</Text>
          <Text size={16} color={accent} style={styles.bold}>{durationText(best.totalSeconds, t)}</Text>
        </View>
        <Text size={13} color={label}>{text.peakPeriod} · {text.periods[report.favoritePeriod]}</Text>
      </View>
      <View style={[styles.block, { backgroundColor: surface }]}>
        <Text style={styles.bold}>{yearly ? text.byMonth : text.byPeriod}</Text>
        {distribution.map(item => {
          const isPeak = 'month' in item
            ? 'month' in best && item.month === best.month
            : item.period === report.favoritePeriod
          const name = 'month' in item ? item.month.slice(5) : text.periods[item.period]
          return (
            <View key={name} style={styles.line}>
              <Text
                size={12}
                style={[yearly ? styles.month : styles.period, isPeak && styles.bold]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {name}
              </Text>
              <View style={[styles.bar, { backgroundColor: theme['c-button-background'] }]}>
                <View style={[styles.fill, {
                  width: `${100 * item.totalSeconds / max}%`,
                  backgroundColor: isPeak ? accent : theme['c-primary-alpha-500'],
                }]} />
              </View>
              <Text size={12} style={styles.value}>{durationText(item.totalSeconds, t)}</Text>
            </View>
          )
        })}
      </View>
      {rankings.map(({ title, items }) => items.length > 0 && (
        <View key={title} style={[styles.block, { backgroundColor: surface }]}>
          <Text style={styles.bold}>{title}</Text>
          {items.map((item, index) => (
            <View key={item.songId ?? item.name} style={styles.line}>
              <Text size={16} color={index < 3 ? accent : label} style={styles.figure}>0{index + 1}</Text>
              <View style={styles.track}>
                <Text size={14} numberOfLines={1}>{item.name || t('mine_untitled')}</Text>
                {item.songId && (
                  <Text size={12} color={label} numberOfLines={1}>
                    {item.singer || t('song_info_unknown_singer')}
                  </Text>
                )}
              </View>
              <Text size={13} color={label} style={styles.digits}>{durationText(item.totalSeconds, t)}</Text>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  )
}

function useMemories(active: boolean, revision: number, today: string) {
  const [memories, setMemories] = useState<LX.Player.OnThisDaySummary | null>()

  useEffect(() => {
    if (!active) return
    let cancelled = false
    void getOnThisDaySummary(today)
      .then(result => { if (!cancelled) setMemories(result) })
      .catch(() => { if (!cancelled) setMemories(null) })
    return () => { cancelled = true }
  }, [active, revision, today])
  return memories
}

export const MemoryLinks = memo(function MemoryLinks({
  active, revision, month, today, syncToday, onReportMonth,
}: {
  active: boolean
  revision: number
  month: string
  today: string
  syncToday: () => void
  onReportMonth: (month: string) => void
}) {
  const t = useI18n()
  const theme = useTheme()
  const text = useMemoriesText()
  const memories = useMemories(active, revision, today)
  const recent = memories?.today === today ? memories.groups[0] : undefined
  const open = (key: Page) => {
    syncToday()
    onReportMonth(month)
    setNavActiveId(key)
  }
  return (
    <>
      <View style={styles.line}>
        {(['nav_month', 'nav_year', 'nav_today'] as const).map(key => (
          <TouchableOpacity
            key={key}
            accessibilityRole="button"
            onPress={() => open(key)}
            style={[styles.entry, { backgroundColor: theme['c-primary-alpha-900'] }]}
          >
            <SvgIcon name={key === 'nav_month' ? 'calendar' : key === 'nav_year' ? 'rank-bars' : 'history-clock'} size={19} color={theme['c-primary-font']} />
            <Text size={13} style={styles.bold} numberOfLines={1} adjustsFontSizeToFit>
              {t(key)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {recent && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => open('nav_today')}
          style={[
            styles.line,
            styles.highlight,
            { backgroundColor: theme['c-primary-background-active'] },
          ]}
        >
          <SvgIcon name="history-clock" size={18} color={theme['c-primary-font']} />
          <Text size={13} numberOfLines={2} style={styles.track}>
            {text.memory(recent.yearsAgo, recent.records[0].name || t('mine_untitled'))}
          </Text>
          <SvgIcon name="chevron-right" size={16} color={theme['c-font']} />
        </TouchableOpacity>
      )}
    </>
  )
})

const savedSummaryTargets: Partial<Record<Page, string>> = {}

export default memo(function ListeningMemories({ page, month }: { page: Page, month: string }) {
  const t = useI18n()
  const theme = useTheme()
  const surface = useCardSurface()
  const top = useHeaderTopInset()
  const bottom = useMiniPlayerInset()
  const text = useMemoriesText()
  const [revision, refresh] = useReducer(value => value + 1, 0)
  const [active, setActive] = useState(AppState.currentState === 'active')
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setActive(state === 'active'))
    return () => listener.remove()
  }, [])
  useEffect(() => {
    if (active) return subscribeListeningArchive(refresh)
  }, [active])
  const today = formatLocalDay(Date.now())
  const memories = useMemories(active && page === 'nav_today', revision, today)
  const [selectedTarget, setTarget] = useState<string | undefined>(() => savedSummaryTargets[page])
  const yearly = page === 'nav_year'
  const initial = month || today.slice(0, 7)
  const target = selectedTarget ?? (yearly ? initial.slice(0, 4) : initial)
  const [report, setReport] = useState<Report | null>()

  useEffect(() => {
    savedSummaryTargets[page] = target
  }, [page, target])
  useEffect(() => {
    return () => {
      if (commonState.navActiveId !== page) delete savedSummaryTargets[page]
    }
  }, [page])

  useEffect(() => {
    if (!active || page === 'nav_today') return
    let cancelled = false
    const request = page === 'nav_month' ? getMonthlySummary(target) : getYearlySummary(target)
    void request
      .then(result => { if (!cancelled) setReport(result) })
      .catch(() => { if (!cancelled) setReport(null) })
    return () => { cancelled = true }
  }, [active, revision, page, target])

  const [year, monthNumber] = target.split('-').map(Number)
  const change = (step: number) => {
    const next = yearly
      ? String(year + step)
      : dateFormat(new Date(year, monthNumber - 1 + step, 1), 'Y-M')
    setTarget(next)
    setReport(undefined)
  }
  const latest = yearly ? today.slice(0, 4) : today.slice(0, 7)
  const reportTarget = report && ('month' in report ? report.month : report.year)
  const groups = memories?.today === today ? memories.groups : undefined
  const label = theme['c-font-label']
  const status = (failed: boolean) => failed ? (
    <TouchableOpacity accessibilityRole="button" onPress={refresh}>
      <Text size={14} style={styles.empty}>{t('mine_read_error')}</Text>
    </TouchableOpacity>
  ) : <Text size={14} color={label} style={styles.empty}>{t('loading')}</Text>

  return (
    <View style={{ flex: 1, paddingTop: top }}>
      {page === 'nav_today' ? (
        groups ? (
          <SectionList
            style={styles.scroll}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 20 }}
            stickySectionHeadersEnabled={false}
            sections={groups.map(group => ({ ...group, key: group.year, data: group.records }))}
            keyExtractor={record => record.id}
            renderItem={({ item }) => (
              <View style={{ backgroundColor: surface, paddingHorizontal: 16 }}>
                <ListeningRow record={item} />
              </View>
            )}
            renderSectionFooter={() => <View style={[styles.footer, { backgroundColor: surface }]} />}
            renderSectionHeader={({ section }) => (
              <View style={[styles.yearHead, { backgroundColor: surface }]}>
                <SvgIcon name="album-disc" size={44} color={theme['c-primary-font']} />
                <View style={styles.track}>
                  <Text size={21} style={styles.figure}>{section.year}</Text>
                  <Text size={12} color={label}>{text.yearsAgo(section.yearsAgo)} · {section.day.slice(5)}</Text>
                </View>
                <Text size={14} style={styles.bold}>{durationText(section.totalSeconds, t)}</Text>
              </View>
            )}
            ListEmptyComponent={<Text color={label} style={styles.empty}>{text.emptyToday}</Text>}
          />
        ) : status(memories === null)
      ) : (
        <>
          <View style={[styles.navigator, { backgroundColor: surface }]}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.arrow, styles.left]}
              accessibilityLabel={yearly ? text.previousYear : t('mine_previous_month')}
              onPress={() => change(-1)}
            >
              <SvgIcon name="chevron-right" size={18} color={theme['c-font']} />
            </TouchableOpacity>
            <Text style={styles.bold}>
              {yearly ? target : t('mine_month', { year, month: monthNumber })}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={target >= latest}
              accessibilityLabel={yearly ? text.nextYear : t('mine_next_month')}
              style={[styles.arrow, target >= latest && styles.muted]}
              onPress={() => change(1)}
            >
              <SvgIcon name="chevron-right" size={18} color={theme['c-font']} />
            </TouchableOpacity>
          </View>
          {report && reportTarget === target ? <ReportContent report={report} /> : status(report === null)}
        </>
      )}
    </View>
  )
})

const styles = createStyle({
  entry: {
    flex: 1,
    borderRadius: 12,
    minHeight: 62,
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bold: { fontWeight: '700' },
  hero: { borderRadius: 18, padding: 16, gap: 9, overflow: 'hidden' },
  disc: { position: 'absolute', right: -30, top: -20, opacity: 0.12 },
  panel: { borderRadius: 20, padding: 4 },
  yearHead: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 16,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
  },
  footer: { height: 12, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  navigator: { marginHorizontal: 16, marginVertical: 6, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  left: { transform: [{ rotate: '180deg' }] },
  muted: { opacity: 0.35 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 14 },
  highlight: { borderRadius: 14, padding: 12, gap: 6 },
  block: { padding: 16, borderRadius: 20, gap: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  period: { width: 90 },
  month: { width: 24 },
  value: { width: 72, textAlign: 'right', fontVariant: ['tabular-nums'] },
  bar: { flex: 1, height: 8, borderRadius: 4 },
  fill: { height: 8, borderRadius: 4 },
  empty: { textAlign: 'center', padding: 28 },
  figure: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  digits: { fontVariant: ['tabular-nums'] },
  track: { flex: 1, gap: 3 },
})
