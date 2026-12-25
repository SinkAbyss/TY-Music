import { memo, useContext, useEffect, useReducer, useRef, useState } from 'react'
import { AppState, FlatList, TouchableOpacity, View } from 'react-native'
import Popup, { type PopupType } from '@/components/common/Popup'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import {
  formatLocalDay,
  getListeningLogsByMonth,
  getListeningOverview,
  getMonthFromDay,
} from '@/core/player/listeningLog'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { dateFormat, formatPlayTime2 } from '@/utils/common'
import { createStyle } from '@/utils/tools'
import { HomeLeafContext } from '../HomeInteractionContext'

type Metric = 'duration' | 'plays'
type Translate = ReturnType<typeof useI18n>
type ListeningDay = { seconds: number; records: LX.Player.ListeningLogRecord[] }

// 月分片已按收听时间倒序排列。保留每次播放，点开日期时直接复用对应的记录。
const groupMonth = (month: string, records: LX.Player.ListeningLogRecord[]) => {
  const days = new Map<string, ListeningDay>()
  let seconds = 0
  for (const record of records) {
    let day = days.get(record.day)
    if (!day) {
      day = { seconds: 0, records: [] }
      days.set(record.day, day)
    }
    day.records.push(record)
    day.seconds += record.listenedSec
    seconds += record.listenedSec
  }
  return { month, days, seconds, plays: records.length }
}

const durationText = (seconds: number, t: Translate) => {
  if (seconds < 60) return t('mine_seconds', { count: seconds })
  const minutes = Number((seconds / 60).toFixed(1))
  if (minutes < 60) return t('mine_minutes', { count: minutes })
  return t('mine_hours', { count: Number((seconds / 3600).toFixed(1)) })
}

// 每个月使用相同的档位，跨月时同一种颜色代表相同的收听范围。
const heatLevel = (day: ListeningDay | undefined, metric: Metric) => {
  if (!day) return 0
  const value = metric === 'duration' ? day.seconds / 60 : day.records.length
  const thresholds = metric === 'duration' ? [10, 30, 60] : [3, 10, 20]
  return 1 + thresholds.filter(limit => value >= limit).length
}

const ListeningRow = memo(({ record }: { record: LX.Player.ListeningLogRecord }) => {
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

export default memo(function ListeningArchive() {
  const t = useI18n()
  const theme = useTheme()
  const visible = useContext(HomeLeafContext)?.active ?? true
  const [foreground, setForeground] = useState(AppState.currentState !== 'background')
  const active = visible && foreground
  const [revision, refresh] = useReducer(value => value + 1, 0)
  const [overview, setOverview] = useState<LX.Player.ListeningOverview | null>()
  const [data, setData] = useState<ReturnType<typeof groupMonth> | null>()
  const [metric, setMetric] = useState<Metric>('duration')
  const [pastMonth, setPastMonth] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState('')
  const popup = useRef<PopupType>(null)

  const today = formatLocalDay(Date.now())
  const currentMonth = getMonthFromDay(today)
  // 打开明细时跨过月末，保留所选日期的分片，关闭后再切到新月份。
  const month = selectedDay ? getMonthFromDay(selectedDay) : pastMonth ?? currentMonth
  const [year, monthNumber] = month.split('-').map(Number)
  const offset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7
  const dayCount = new Date(year, monthNumber, 0).getDate()
  const currentData = data?.month === month ? data : undefined
  const detail = currentData?.days.get(selectedDay)

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      setForeground(state === 'active')
    })
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    if (!active) return
    global.app_event.on('listeningLogUpdated', refresh)
    return () => {
      global.app_event.off('listeningLogUpdated', refresh)
    }
  }, [active])

  useEffect(() => {
    if (!active) return
    let cancelled = false
    void getListeningLogsByMonth(month)
      .then(records => {
        if (!cancelled) setData(groupMonth(month, records))
      })
      .catch(() => {
        if (!cancelled) setData(null)
      })
    return () => {
      cancelled = true
    }
  }, [active, month, revision])

  useEffect(() => {
    if (!active) return
    let cancelled = false
    void getListeningOverview()
      .then(result => {
        if (!cancelled) setOverview(result)
      })
      .catch(() => {
        if (!cancelled) setOverview(null)
      })
    return () => {
      cancelled = true
    }
  }, [active, revision])

  const changeMonth = (step: number) => {
    const target = dateFormat(new Date(year, monthNumber - 1 + step, 1), 'Y-M')
    setPastMonth(target < currentMonth ? target : null)
  }

  const stats = [
    [t('mine_total_duration'), overview && durationText(overview.totalSeconds, t)],
    [t('mine_total_plays'), overview?.totalPlays],
    [t('mine_unique_songs'), overview?.uniqueSongs],
    [t('mine_active_days'), overview?.activeDays],
  ] as const
  const labelColor = theme['c-font-label']
  const colors = [
    theme['c-button-background'],
    theme['c-primary-alpha-900'],
    theme['c-primary-alpha-800'],
    theme['c-primary-alpha-700'],
    theme.isDark ? theme['c-primary-alpha-600'] : theme['c-primary-alpha-500'],
  ]
  const daySummary = (day: ListeningDay) =>
    t('mine_day_summary', { count: day.records.length, duration: durationText(day.seconds, t) })
  let caption = data === null ? '' : t('loading')
  if (currentData) {
    if (!currentData.plays) caption = t('mine_empty_month')
    else if (metric === 'duration') {
      caption = t('mine_month_duration', { duration: durationText(currentData.seconds, t) })
    } else caption = t('mine_month_plays', { count: currentData.plays })
  }
  const readError = (
    <TouchableOpacity accessibilityRole="button" onPress={refresh}>
      <Text size={13} style={styles.center}>{t('mine_read_error')}</Text>
    </TouchableOpacity>
  )

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme['c-content-background'],
          borderColor: theme['c-border-background'],
        },
      ]}
    >
      <View style={[styles.spread, styles.heading]}>
        <Text size={16} style={styles.bold}>{t('mine_listening_archive_title')}</Text>
        <Text size={11} color={labelColor}>{t('mine_listening_archive_subtitle')}</Text>
      </View>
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

      <View style={[styles.spread, styles.toolbar, { borderTopColor: theme['c-border-background'] }]}>
        <View style={styles.month}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('mine_previous_month')}
            onPress={() => changeMonth(-1)}
            style={[styles.arrow, styles.left]}
          >
            <SvgIcon name="chevron-right" size={18} color={theme['c-font']} />
          </TouchableOpacity>
          <Text size={15} numberOfLines={1} adjustsFontSizeToFit style={styles.monthText}>
            {t('mine_month', { year, month: monthNumber })}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('mine_next_month')}
            disabled={month >= currentMonth}
            onPress={() => changeMonth(1)}
            style={[styles.arrow, month >= currentMonth && styles.muted]}
          >
            <SvgIcon name="chevron-right" size={18} color={theme['c-font']} />
          </TouchableOpacity>
        </View>
        <View style={[styles.switch, { backgroundColor: theme['c-button-background'] }]}>
          {(['duration', 'plays'] as const).map(key => (
            <TouchableOpacity
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: metric === key }}
              onPress={() => setMetric(key)}
              style={[
                styles.option,
                metric === key && { backgroundColor: theme['c-primary-background-active'] },
              ]}
            >
              <Text
                size={12}
                color={metric === key ? theme['c-font'] : labelColor}
                style={metric === key && styles.bold}
              >
                {key === 'duration' ? t('mine_duration') : t('mine_plays')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View>
        <View style={styles.row}>
          {t('mine_weekdays').split(' ').map(weekday => (
            <Text
              key={weekday}
              size={12}
              color={labelColor}
              style={styles.weekday}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {weekday}
            </Text>
          ))}
        </View>
        {Array.from({ length: Math.ceil((offset + dayCount) / 7) }, (_, week) => (
          <View key={week} style={styles.row}>
            {Array.from({ length: 7 }, (_, column) => {
              const n = week * 7 + column - offset + 1
              if (n < 1 || n > dayCount) return <View key={column} style={styles.cell} />
              const date = `${month}-${String(n).padStart(2, '0')}`
              const day = currentData?.days.get(date)
              const future = date > today
              return (
                <TouchableOpacity
                  key={column}
                  accessibilityRole="button"
                  accessibilityLabel={day ? `${date} · ${daySummary(day)}` : date}
                  disabled={future || !currentData}
                  style={styles.cell}
                  onPress={() => {
                    setSelectedDay(date)
                    popup.current?.setVisible(true)
                  }}
                >
                  <View
                    style={[
                      styles.day,
                      { backgroundColor: colors[heatLevel(day, metric)] },
                      date === today && { borderColor: theme['c-primary-font'], borderWidth: 1.5 },
                      future && styles.muted,
                    ]}
                  >
                    <Text
                      size={13}
                      color={day ? theme['c-font'] : labelColor}
                      style={day && styles.bold}
                    >
                      {n}
                    </Text>
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        ))}
      </View>
      <View style={styles.spread}>
        <Text size={12} color={labelColor} style={styles.caption}>{caption}</Text>
        <View style={styles.legend}>
          <Text size={11} color={labelColor}>{t('mine_less')}</Text>
          {colors.map((color, index) => (
            <View key={index} style={[styles.swatch, { backgroundColor: color }]} />
          ))}
          <Text size={11} color={labelColor}>{t('mine_more')}</Text>
        </View>
      </View>
      {data === null || overview === null ? readError : null}
      {pastMonth ? (
        <TouchableOpacity accessibilityRole="button" onPress={() => setPastMonth(null)}>
          <Text size={13} color={theme['c-primary-font']} style={styles.center}>
            {t('mine_this_month')}
          </Text>
        </TouchableOpacity>
      ) : null}

      <Popup
        ref={popup}
        title={detail ? `${selectedDay} · ${daySummary(detail)}` : selectedDay}
        onHide={() => setSelectedDay('')}
      >
        <FlatList
          data={detail?.records}
          keyExtractor={record => record.id}
          renderItem={({ item }) => <ListeningRow record={item} />}
          style={styles.records}
          contentContainerStyle={styles.recordsContent}
          ListEmptyComponent={
            data === null ? readError : (
              <Text size={14} color={labelColor} style={styles.empty}>{t('mine_empty_day')}</Text>
            )
          }
        />
      </Popup>
    </View>
  )
})

const styles = createStyle({
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  row: { flexDirection: 'row' },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heading: { flexWrap: 'wrap' },
  bold: { fontWeight: '700' },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  durationStat: { flex: 1.25 },
  figure: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  toolbar: { borderTopWidth: 1, paddingTop: 10, flexWrap: 'wrap' },
  month: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, marginLeft: -8 },
  monthText: { flexShrink: 1, fontWeight: '600' },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  left: { transform: [{ rotate: '180deg' }] },
  muted: { opacity: 0.35 },
  switch: { flexDirection: 'row', padding: 3, borderRadius: 20 },
  option: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, alignItems: 'center' },
  weekday: { flex: 1, textAlign: 'center', paddingBottom: 6 },
  cell: { flex: 1, padding: 2 },
  day: { minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  caption: { flex: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 11, height: 11, borderRadius: 3 },
  center: { textAlign: 'center', paddingVertical: 6 },
  records: { flexGrow: 0, flexShrink: 1 },
  recordsContent: { paddingHorizontal: 16, paddingBottom: 20 },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  digits: { fontVariant: ['tabular-nums'] },
  track: { flex: 1, gap: 3 },
  empty: { textAlign: 'center', paddingVertical: 32 },
})
