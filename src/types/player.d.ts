import type { Track as RNTrack } from 'react-native-track-player'

declare global {
  namespace LX {
    namespace Player {
      interface MusicInfo {
        id: string | null
        pic: string | null | undefined
        lrc: string | null
        tlrc: string | null
        rlrc: string | null
        lxlrc: string | null
        rawlrc: string | null
        // url: string | null
        name: string
        alias?: string
        singer: string
        album: string
      }

      interface LyricInfo extends LX.Music.LyricInfo {
        rawlrcInfo: LX.Music.LyricInfo
      }

      type PlayMusic = LX.Music.MusicInfo | LX.Download.ListItem

      type PlayMusicInfo = Readonly<{
        /**
         * 当前播放歌曲的列表 id
         */
        musicInfo: PlayMusic
        /**
         * 当前播放歌曲的列表 id
         */
        listId: string
        /**
         * 是否属于 “稍后播放”
         */
        isTempPlay: boolean
      }>

      interface PlayInfo {
        /**
         * 当前正在播放歌曲 index
         */
        playIndex: number
        /**
         * 播放器的播放列表 id
         */
        playerListId: string | null
        /**
         * 播放器播放歌曲 index
         */
        playerPlayIndex: number
      }

      interface TempPlayListItem {
        /**
         * 播放列表id
         */
        listId: string | null
        /**
         * 歌曲信息
         */
        musicInfo: PlayMusic
        /**
         * 是否添加到列表顶部
         */
        isTop?: boolean
      }

      interface SavedPlayInfo {
        time: number
        maxTime: number
        listId: string
        index: number
        tempMeta?: LX.List.MyTempListInfo['meta'] | null
      }

      type PlayHistorySource = 'Search' | 'Rec' | 'Detail' | 'List'

      interface PlayHistoryItem {
        id: string
        musicInfo: LX.Music.MusicInfo
        playedAt: number
        playTime: number
        maxTime: number
        listId: string | null
        source: PlayHistorySource
      }

      interface ListeningLogRecord {
        id: string
        songId: string
        name: string
        singer: string
        album: string
        source: LX.Source
        picUrl?: string
        day: string
        playedAt: number
        endedAt: number
        listenedSec: number
        durationSec: number
        listId?: string | null
      }

      interface ListeningLogIndex {
        version: number
        generation?: number
        months: string[]
        seededFromPlayHistory?: boolean
      }

      interface ListeningTotals {
        totalPlays: number
        totalSeconds: number
      }

      interface ListeningOverview extends ListeningTotals {
        uniqueSongs: number
        activeDays: number
      }

      type ListeningPeriod = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'evening' | 'night' | 'lateNight'
      type ListeningMonth = ListeningTotals & { month: string }
      type ListeningDay = ListeningTotals & { day: string }
      type ListeningArtist = ListeningTotals & { name: string }

      interface ListeningSummary extends ListeningOverview {
        periods: Array<ListeningTotals & { period: ListeningPeriod }>
        favoritePeriod: ListeningPeriod | null
        topSongs: Array<ListeningTotals & { songId: string; name: string; singer: string }>
        topArtists: ListeningArtist[]
      }

      interface MonthlySummary extends ListeningSummary {
        month: string
        peakDay: ListeningDay | null
      }

      interface YearlySummary extends ListeningSummary {
        year: string
        months: ListeningMonth[]
        favoriteMonth: ListeningMonth | null
        availableYears: string[]
      }

      interface OnThisDaySummary {
        today: string
        groups: Array<ListeningDay & {
          year: string
          yearsAgo: number
          records: ListeningLogRecord[]
        }>
      }

      interface SongListeningStats {
        songId: string
        playCount: number
        totalSeconds: number
        firstPlayedAt: number | null
        lastPlayedAt: number | null
      }

      interface Track extends RNTrack {
        musicId: string
        // original: PlayMusic
        // quality: LX.Quality
      }
    }
  }
}
