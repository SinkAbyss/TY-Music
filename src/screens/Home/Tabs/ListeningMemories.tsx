import { memo, useEffect, useRef, useState } from 'react'
import { ScrollView, SectionList, TouchableOpacity, View } from 'react-native'
import Popup, { type PopupType } from '@/components/common/Popup'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { getMonthlySummary, getYearlySummary, getOnThisDaySummary } from '@/core/player/listeningLog'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { dateFormat, formatPlayTime2 } from '@/utils/common'
import { createStyle } from '@/utils/tools'
import { useMemoriesText } from './listeningMemoriesText'

type Translate = ReturnType<typeof useI18n>
type Report = LX.Player.MonthlySummary | LX.Player.YearlySummary
type Page = 'month' | 'year' | 'today'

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
  const labelColor = useTheme()['c-font-label']
  const stats = [
    [t('mine_total_duration'), overview && durationText(overview.totalSeconds, t)],
    [t('mine_total_plays'), overview?.totalPlays],
    [t('mine_unique_songs'), overview?.uniqueSongs],
    [t('mine_active_days'), overview?.activeDays],
  ] as const
  return (
    <View style={styles.row}>
      {stats.map(([label, value], index) => (
        <View key={label} style={[styles.stat, index === 0 && styles.durationStat]}>
          <Text size={19} numberOfLines={1} adjustsFontSizeToFit style={styles.figure}>
            {value ?? '—'}
          </Text>
          <Text size={12} numberOfLines={1} adjustsFontSizeToFit color={labelColor}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  )
}

function ReportContent({ report }: { report: Report }) {
  const theme = useTheme()
  const t = useI18n()
  const text = useMemoriesText()
  const label = theme['c-font-label']
  const accent = theme['c-primary-font']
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
  const max = Math.max(...distribution.map(item => item.totalSeconds))
  const rankings: Array<{
    title: string
    items: Array<LX.Player.ListeningArtist & { songId?: string; singer?: string }>
  }> = [
    { title: text.songs, items: report.topSongs },
    { title: text.artists, items: report.topArtists },
  ]
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} nestedScrollEnabled>
      <ListeningStats overview={report} />
      <View style={[styles.highlight, { backgroundColor: theme['c-primary-background-active'] }]}>
        <Text size={13}>{yearly ? text.peakMonth : text.peakDay}</Text>
        <Text size={16} style={styles.bold}>{'month' in best ? best.month : best.day}</Text>
        <Text size={13}>
          {t('mine_day_summary', {
            count: best.totalPlays,
            duration: durationText(best.totalSeconds, t),
          })}
        </Text>
        <Text size={14} style={styles.bold}>
          {text.peakPeriod} · {text.periods[report.favoritePeriod]}
        </Text>
      </View>
      <View style={styles.block}>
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
        <View key={title} style={styles.block}>
          <Text style={styles.bold}>{title}</Text>
          {items.map((item, index) => (
            <View key={item.songId ?? item.name} style={styles.line}>
              <Text size={14} color={accent} style={styles.bold}>{index + 1}</Text>
              <View style={styles.track}>
                <Text size={14} numberOfLines={1}>{item.name || t('mine_untitled')}</Text>
                {item.songId && (
                  <Text size={12} color={label} numberOfLines={1}>
                    {item.singer || t('song_info_unknown_singer')}
                  </Text>
                )}
              </View>
              <View style={styles.count}>
                <Text size={13}>{text.plays(item.totalPlays)}</Text>
                <Text size={12} color={label}>{durationText(item.totalSeconds, t)}</Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  )
}

interface MemoriesProps {
  active: boolean
  revision: number
  month: string
  today: string
  syncToday: () => void
  refresh: () => void
}

export default memo(function ListeningMemories({
  active, revision, month, today, syncToday, refresh,
}: MemoriesProps) {
  const t = useI18n()
  const theme = useTheme()
  const text = useMemoriesText()
  const popup = useRef<PopupType>(null)
  const [page, setPage] = useState<Page>()
  const [selectedTarget, setTarget] = useState<string>()
  const yearly = page === 'year'
  const target = selectedTarget ?? (yearly ? month.slice(0, 4) : month)
  const [report, setReport] = useState<Report | null>()
  const [memories, setMemories] = useState<LX.Player.OnThisDaySummary | null>()

  useEffect(() => {
    if (!active) return
    let cancelled = false
    void getOnThisDaySummary(today)
      .then(result => { if (!cancelled) setMemories(result) })
      .catch(() => { if (!cancelled) setMemories(null) })
    return () => { cancelled = true }
  }, [active, revision, today])

  useEffect(() => {
    if (!active || !page || page === 'today') return
    let cancelled = false
    const request = page === 'month' ? getMonthlySummary(target) : getYearlySummary(target)
    void request
      .then(result => { if (!cancelled) setReport(result) })
      .catch(() => { if (!cancelled) setReport(null) })
    return () => { cancelled = true }
  }, [active, revision, page, target])

  const open = (key: Page) => {
    syncToday()
    setPage(key)
    setTarget(undefined)
    setReport(undefined)
    popup.current?.setVisible(true)
  }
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
  const recent = groups?.[0]
  const label = theme['c-font-label']
  const status = (failed: boolean) => failed ? (
    <TouchableOpacity accessibilityRole="button" onPress={refresh}>
      <Text size={14} style={styles.empty}>{t('mine_read_error')}</Text>
    </TouchableOpacity>
  ) : <Text size={14} color={label} style={styles.empty}>{t('loading')}</Text>

  return (
    <>
      <View style={styles.line}>
        {(['month', 'year', 'today'] as const).map(key => (
          <TouchableOpacity
            key={key}
            accessibilityRole="button"
            onPress={() => open(key)}
            style={[styles.entry, { backgroundColor: theme['c-button-background'] }]}
          >
            <Text size={13} style={styles.bold} numberOfLines={1} adjustsFontSizeToFit>
              {text[key]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {recent && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => open('today')}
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
      <Popup ref={popup} title={page && text[page]} onHide={() => setPage(undefined)}>
        {page === 'today' ? (
          groups ? (
            <SectionList
              style={styles.scroll}
              contentContainerStyle={styles.records}
              nestedScrollEnabled
              sections={groups.map(group => ({ ...group, key: group.year, data: group.records }))}
              keyExtractor={record => record.id}
              renderItem={({ item }) => <ListeningRow record={item} />}
              renderSectionHeader={({ section }) => (
                <View style={[styles.highlight, { backgroundColor: theme['c-content-background'] }]}>
                  <Text style={styles.bold}>{text.yearsAgo(section.yearsAgo)} · {section.day}</Text>
                  <Text size={13} color={label}>
                    {t('mine_day_summary', {
                      count: section.totalPlays,
                      duration: durationText(section.totalSeconds, t),
                    })}
                  </Text>
                </View>
              )}
              ListEmptyComponent={<Text color={label} style={styles.empty}>{text.emptyToday}</Text>}
            />
          ) : status(memories === null)
        ) : page ? (
          <>
            <View style={styles.navigator}>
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
        ) : null}
      </Popup>
    </>
  )
})

const styles = createStyle({
  entry: {
    flex: 1,
    borderRadius: 12,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bold: { fontWeight: '700' },
  navigator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  left: { transform: [{ rotate: '180deg' }] },
  muted: { opacity: 0.35 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28, gap: 18 },
  records: { paddingHorizontal: 16, paddingBottom: 28 },
  highlight: { borderRadius: 14, padding: 12, gap: 6 },
  block: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  period: { width: 90 },
  month: { width: 24 },
  value: { width: 72, textAlign: 'right', fontVariant: ['tabular-nums'] },
  bar: { flex: 1, height: 8, borderRadius: 4 },
  fill: { height: 8, borderRadius: 4 },
  count: { alignItems: 'flex-end', gap: 3 },
  empty: { textAlign: 'center', padding: 28 },
  row: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  durationStat: { flex: 1.25 },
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
