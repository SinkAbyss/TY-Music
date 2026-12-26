import { useSettingValue } from '@/store/setting/hook'

const zh_cn = {
  month: '月度总结',
  year: '年度总结',
  today: '那年今日',
  previousYear: '上一年',
  nextYear: '下一年',
  peakDay: '听得最久的一天',
  peakMonth: '听得最久的月份',
  peakPeriod: '听得最久的时段',
  byPeriod: '各时段听歌时长',
  byMonth: '每月听歌时长',
  songs: '常听歌曲',
  artists: '常听歌手',
  emptyYear: '这一年没有听歌记录',
  emptyToday: '往年的今天还没有听歌记录',
  yearsAgo: (n: number) => `${n} 年前的今天`,
  memory: (n: number, song: string) => `${n} 年前的今天，你听了《${song}》`,
  plays: (n: number) => `${n} 次`,
  periods: {
    dawn: '清晨', morning: '上午', noon: '午间', afternoon: '午后',
    evening: '傍晚', night: '晚上', lateNight: '深夜',
  },
}

const zh_tw: typeof zh_cn = {
  month: '月度總結',
  year: '年度總結',
  today: '那年今日',
  previousYear: '上一年',
  nextYear: '下一年',
  peakDay: '聽得最久的一天',
  peakMonth: '聽得最久的月份',
  peakPeriod: '聽得最久的時段',
  byPeriod: '各時段聽歌時長',
  byMonth: '每月聽歌時長',
  songs: '常聽歌曲',
  artists: '常聽歌手',
  emptyYear: '這一年沒有聽歌紀錄',
  emptyToday: '往年的今天還沒有聽歌紀錄',
  yearsAgo: n => `${n} 年前的今天`,
  memory: (n, song) => `${n} 年前的今天，你聽了《${song}》`,
  plays: n => `${n} 次`,
  periods: {
    dawn: '清晨', morning: '上午', noon: '午間', afternoon: '午後',
    evening: '傍晚', night: '晚上', lateNight: '深夜',
  },
}

const en_us: typeof zh_cn = {
  month: 'Monthly',
  year: 'Yearly',
  today: 'On this day',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  peakDay: 'Most time in a day',
  peakMonth: 'Most time in a month',
  peakPeriod: 'Peak listening period',
  byPeriod: 'Listening time by time of day',
  byMonth: 'Listening time by month',
  songs: 'Top songs',
  artists: 'Top artists',
  emptyYear: 'No listens this year',
  emptyToday: 'No listens on this date in past years',
  yearsAgo: n => n === 1 ? 'One year ago today' : `${n} years ago today`,
  memory: (n, song) => `${en_us.yearsAgo(n)}, you listened to “${song}”`,
  plays: n => n === 1 ? '1 play' : `${n} plays`,
  periods: {
    dawn: 'Early morning', morning: 'Morning', noon: 'Midday', afternoon: 'Afternoon',
    evening: 'Evening', night: 'Night', lateNight: 'Late night',
  },
}

const texts = { zh_cn, zh_tw, en_us }
export const useMemoriesText = () => texts[useSettingValue('common.langId') ?? 'zh_cn']
