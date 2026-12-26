import { memo } from 'react'
import Svg, { Path, Rect, Line, Circle } from 'react-native-svg'
import { scaleSizeW } from '@/utils/pixelRatio'

interface SvgIconProps {
  name: string
  size?: number
  rawSize?: number
  color?: string
}

/**
 * 日历图标 - 用于每日推荐
 * 参考网易云音乐每日推荐的日历样式
 */
const CalendarIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* 日历主体 */}
    <Rect x="2" y="3" width="20" height="19" rx="2" ry="2" stroke={color} strokeWidth="1.6" fill="none" />
    {/* 顶部横线（日历头部） */}
    <Line x1="2" y1="8" x2="22" y2="8" stroke={color} strokeWidth="1.6" />
    {/* 左侧挂钩 */}
    <Line x1="7" y1="1" x2="7" y2="5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    {/* 右侧挂钩 */}
    <Line x1="17" y1="1" x2="17" y2="5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    {/* 日期点 - 2x3 布局 */}
    <Circle cx="7" cy="12.5" r="1.2" fill={color} />
    <Circle cx="12" cy="12.5" r="1.2" fill={color} />
    <Circle cx="17" cy="12.5" r="1.2" fill={color} />
    <Circle cx="7" cy="17" r="1.2" fill={color} />
    <Circle cx="12" cy="17" r="1.2" fill={color} />
    <Circle cx="17" cy="17" r="1.2" fill={color} />
  </Svg>
)

/**
 * 用户图标 - 用于关注的歌手
 * 简洁的用户轮廓图标
 */
const ArtistIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* 头部 */}
    <Circle cx="12" cy="8.5" r="4.5" stroke={color} strokeWidth="1.6" fill="none" />
    {/* 身体 */}
    <Path
      d="M3.5 22c0-4.694 3.806-8.5 8.5-8.5s8.5 3.806 8.5 8.5"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
      fill="none"
    />
  </Svg>
)

/**
 * 专辑/唱片图标 - 用于收藏的专辑
 * 参考网易云音乐收藏专辑的黑胶唱片样式
 */
const AlbumDiscIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* 外圈 */}
    <Circle cx="12" cy="12" r="11" stroke={color} strokeWidth="1.8" fill="none" />
    {/* 内圈（唱片中心孔） */}
    <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth="1.8" fill="none" />
    {/* 中心点 */}
    <Circle cx="12" cy="12" r="1" fill={color} />
  </Svg>
)

// 本地音乐使用手机轮廓，与导航栏现有线性图标保持一致。
const PhoneIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="5.5" y="1.5" width="13" height="21" rx="2.5" stroke={color} strokeWidth="1.8" />
    <Line x1="10" y1="4.5" x2="14" y2="4.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Circle cx="12" cy="19.5" r="0.9" fill={color} />
  </Svg>
)

const HeartbeatIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 1165 1024" fill="none">
    <Path
      d="M582.103 1023.979c-0.017 0-0.037 0-0.057 0-9.91 0-19.135-2.929-26.858-7.969l0.189 0.116-0.366-0.236c-37.014-20.47-322.334-182.265-474.13-387.408-50.491-68.21-80.819-154.003-80.819-246.879 0-19.704 1.365-39.089 4.006-58.067l-0.25 2.192c14.344-104.705 67.037-196.32 148.366-258.045 92.559-70.283 201.609-86.225 315.345-45.86 43.791 16.083 81.683 36.31 116.21 60.947l-1.48-1.003c33.048-23.634 70.939-43.86 111.372-58.853l3.359-1.091c113.788-40.337 222.838-24.422 315.37 45.86 81.33 61.829 134.022 153.471 148.366 258.045 2.401 16.818 3.771 36.242 3.771 55.986 0 92.851-30.314 178.622-81.584 247.955l0.802-1.136c-152.712 206.19-440.415 368.797-474.783 387.643-7.598 4.895-16.869 7.819-26.821 7.853h-0.009zM347.59 105.694c-43.425 0-89.994 12.46-135.593 47.117-59.054 44.892-97.349 111.588-107.794 187.813-1.757 12.365-2.76 26.646-2.76 41.16 0 68.639 22.431 132.040 60.363 183.271l-0.591-0.835c123.421 166.664 348.143 304.769 421.071 347.018 73.005-42.169 297.65-180.354 421.071-347.018 37.342-50.393 59.773-113.792 59.773-182.429 0-14.517-1.004-28.801-2.945-42.783l0.184 1.616c-10.471-76.199-48.74-142.895-107.82-187.813-159.125-120.933-330.108 28.27-337.384 34.684-8.691 7.859-20.268 12.668-32.969 12.668s-24.278-4.809-33.012-12.706l0.043 0.038c-5.052-4.555-93.553-81.801-201.634-81.801z"
      fill={color}
      stroke={color}
    />
    <Path
      d="M380 430 L 480 300 L 680 530 L 780 400"
      stroke={color}
      strokeWidth="70"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

const TabDiscoverIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9.2" stroke={color} strokeWidth="1.8" />
    <Path
      d="M15.4 8.6l-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </Svg>
)

const TabNeteaseIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.8 18.8h10.8a4.2 4.2 0 0 0 .7-8.34A5.8 5.8 0 0 0 7.1 8.9a4.6 4.6 0 0 0-.3 9.9z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M11.6 15.2v-4.1l3.2-.8v3.6"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="10.4" cy="15.3" r="1.2" fill={color} />
  </Svg>
)

const TabLibraryIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3.5" y="5" width="17" height="15" rx="3" stroke={color} strokeWidth="1.8" />
    <Path d="M7.5 2.5h9" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Path
      d="M10.5 15.2V9.8l5-1v4.8"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="9.2" cy="15.3" r="1.35" stroke={color} strokeWidth="1.8" />
    <Circle cx="14.2" cy="13.9" r="1.35" stroke={color} strokeWidth="1.8" />
  </Svg>
)

const TabMineIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="8.4" r="3.9" stroke={color} strokeWidth="1.8" />
    <Path
      d="M4.8 19.6c1.2-3.4 3.9-5.2 7.2-5.2s6 1.8 7.2 5.2"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </Svg>
)

const SearchGlassIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="11" cy="11" r="6.8" stroke={color} strokeWidth="1.85" />
    <Path d="M16.2 16.2L20.4 20.4" stroke={color} strokeWidth="1.85" strokeLinecap="round" />
  </Svg>
)

const BackArrowIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14.8 5.8L8.6 12l6.2 6.2"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

const ChevronRightIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9.4 6.2L15.2 12l-5.8 5.8"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

const FolderIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 6.8a2 2 0 0 1 2-2h4.2l2 2.2h6.8a2 2 0 0 1 2 2v8.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V6.8z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </Svg>
)

const HeartOutlineIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 20.1s-7.4-4.6-9.1-9.2C1.7 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.7 1.2-1.6 2.8-2.7 4.8-2.7 3.3 0 5.5 3.1 4.3 6.4-1.7 4.6-9.1 9.2-9.1 9.2z"
      stroke={color}
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
  </Svg>
)

const HistoryClockIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="8.8" stroke={color} strokeWidth="1.8" />
    <Path
      d="M12 7.5v4.8l3.2 1.9"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

const RankBarsIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.5 18.5v-5.5M12 18.5v-12M17.5 18.5v-8.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </Svg>
)

const SettingsGearIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth="1.8" />
    <Path
      d="M19.2 12a7.2 7.2 0 0 0-.1-1.1l2-1.5-1.9-3.3-2.4.8a7.4 7.4 0 0 0-1.9-1.1l-.4-2.5h-3.8l-.4 2.5a7.4 7.4 0 0 0-1.9 1.1l-2.4-.8-1.9 3.3 2 1.5a7.2 7.2 0 0 0 0 2.2l-2 1.5 1.9 3.3 2.4-.8a7.4 7.4 0 0 0 1.9 1.1l.4 2.5h3.8l.4-2.5a7.4 7.4 0 0 0 1.9-1.1l2.4.8 1.9-3.3-2-1.5c.07-.36.1-.73.1-1.1z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </Svg>
)

const DownloadTrayIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 4.5v10.2M8.3 11.4L12 15.1l3.7-3.7" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M4.8 16.5v2a1.5 1.5 0 0 0 1.5 1.5h11.4a1.5 1.5 0 0 0 1.5-1.5v-2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </Svg>
)

const ChevronDownIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.2 9.4L12 15.2l5.8-5.8" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
)

const HeartFilledIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 20.4s-7.5-4.7-9.2-9.4C1.6 7.5 3.8 4.4 7.2 4.4c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.4 0 5.6 3.1 4.4 6.6-1.7 4.7-9.2 9.4-9.2 9.4z"
      fill={color}
    />
  </Svg>
)

const DotsVerticalIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="5.5" r="1.65" fill={color} />
    <Circle cx="12" cy="12" r="1.65" fill={color} />
    <Circle cx="12" cy="18.5" r="1.65" fill={color} />
  </Svg>
)

const PlaySolidIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M7.5 5.4c0-1.15 1.26-1.85 2.24-1.25l9.4 5.75c.93.57.93 1.93 0 2.5l-9.4 5.75c-.98.6-2.24-.1-2.24-1.25V5.4z" fill={color} />
  </Svg>
)

const PauseSolidIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="6.5" y="4.8" width="3.8" height="14.4" rx="1.6" fill={color} />
    <Rect x="13.7" y="4.8" width="3.8" height="14.4" rx="1.6" fill={color} />
  </Svg>
)

const SkipPrevIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="5.2" y="5.5" width="2.2" height="13" rx="1.1" fill={color} />
    <Path d="M18.2 6.4c0-1.05-1.16-1.68-2.04-1.12l-7.7 4.86c-.82.52-.82 1.72 0 2.24l7.7 4.86c.88.56 2.04-.07 2.04-1.12V6.4z" fill={color} />
  </Svg>
)

const SkipNextIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="16.6" y="5.5" width="2.2" height="13" rx="1.1" fill={color} />
    <Path d="M5.8 6.4c0-1.05 1.16-1.68 2.04-1.12l7.7 4.86c.82.52.82 1.72 0 2.24l-7.7 4.86c-.88.56-2.04-.07-2.04-1.12V6.4z" fill={color} />
  </Svg>
)

const QueueListIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4.5 6.8h15M4.5 12h10.5M4.5 17.2h7.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Path d="M17.5 11.2v5.8a2 2 0 1 1-1.6-1.96V12.4l3.6-.8v3.6" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
)

const CommentBubbleIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5.5 18.6l1.3-3.2A7.7 7.7 0 0 1 4.5 10.6C4.5 6.4 8 3.5 12.2 3.5s7.7 2.9 7.7 7.1-3.5 7.1-7.7 7.1c-1.1 0-2.1-.2-3-.6l-3.7 1.5z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <Circle cx="9.2" cy="10.6" r="1" fill={color} />
    <Circle cx="12.2" cy="10.6" r="1" fill={color} />
    <Circle cx="15.2" cy="10.6" r="1" fill={color} />
  </Svg>
)

const SlidersIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4.5 7h15M4.5 12h15M4.5 17h15" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Circle cx="9" cy="7" r="2" fill={color} />
    <Circle cx="15.5" cy="12" r="2" fill={color} />
    <Circle cx="10.5" cy="17" r="2" fill={color} />
  </Svg>
)

const CloseXIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.8 6.8l10.4 10.4M17.2 6.8L6.8 17.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </Svg>
)

const TrashIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4.8 7h14.4M9.5 7V5.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2V7" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Path d="M6.8 7l.9 12a1.6 1.6 0 0 0 1.6 1.5h5.4a1.6 1.6 0 0 0 1.6-1.5l.9-12" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
  </Svg>
)

const MenuHamburgerIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4.5 7h15M4.5 12h15M4.5 17h15" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </Svg>
)

const SunIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="4.2" stroke={color} strokeWidth="1.8" />
    <Path
      d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </Svg>
)

const MoonIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20.2 13.6A8.4 8.4 0 1 1 10.4 3.8a6.8 6.8 0 0 0 9.8 9.8z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

const ShuffleIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M16 4h4v4M4 19l16-15M20 16v4h-4M15 15l5 5M4 5l5 5" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
)

const LocateTargetIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="5" stroke={color} strokeWidth="1.85" />
    <Circle cx="12" cy="12" r="1.4" fill={color} />
    <Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke={color} strokeWidth="1.85" strokeLinecap="round" />
  </Svg>
)

const StarOutlineIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2z"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </Svg>
)

const StarFilledIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2z"
      fill={color}
    />
  </Svg>
)

const MinusLineIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 12h12" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </Svg>
)

const LyricLinesIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4.5 6.5h15M4.5 12h11.5M4.5 17.5h8" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </Svg>
)

const InfoCircleIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="8.8" stroke={color} strokeWidth="1.8" />
    <Path d="M12 15.8v-4.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Circle cx="12" cy="8.2" r="1.05" fill={color} />
  </Svg>
)

const PlusCircleIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="8.8" stroke={color} strokeWidth="1.8" />
    <Path d="M12 8.2v7.6M8.2 12h7.6" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </Svg>
)

const RefreshCwIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M20 11a8 8 0 1 0 2 5.3" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    <Path d="M20 5v6h-6" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
)

const PlayModeLoopIcon = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M17 3l3.5 3.5L17 10M4 11V9a3.5 3.5 0 0 1 3.5-3.5h13" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M7 21l-3.5-3.5L7 14M20 13v2a3.5 3.5 0 0 1-3.5 3.5h-13" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
)

export function TyMark({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeLinecap="round">
      <Path d="M3 14A9.2 9.2 0 0 1 15 3.3M21 10a9.2 9.2 0 0 1-12 10.7" strokeWidth="1.5" opacity={0.38} />
      <Path d="M5.6 12a6.4 6.4 0 0 1 3.3-5.6M18.4 12a6.4 6.4 0 0 1-3.3 5.6" strokeWidth="1.2" opacity={0.55} />
      <Path d="M12.5 15V6.5q1 2 4 2.5" strokeWidth="2" strokeLinejoin="round" />
      <Path d="M12.5 14.5a2.8 2.3-25 1 1-5.4 1.5 2.8 2.3-25 1 1 5.4-1.5" fill={color} stroke="none" />
    </Svg>
  )
}

const lines: Record<string, string> = {
  'play-later': 'M4 5h16M4 10h9M4 15h6m5-3 6 4-6 4z',
  'list-order': 'M4 6h16M4 12h16M4 18h16m-3-3 3 3-3 3',
  'single-loop': 'M17 3l3.5 3.5L17 10M4 12V9a3.5 3.5 0 0 1 3.5-3.5h13M7 21l-3.5-3.5L7 14M20 12v3a3.5 3.5 0 0 1-3.5 3.5h-13M10 11l2-1.5v5',
  single: 'M4 5h16M4 19h16M10 10l2-1.5V15',
  share: 'M12 14V3m-4 4 4-4 4 4M7 10H5a1 1 0 0 0-1 1v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a1 1 0 0 0-1-1h-2',
  move: 'M4 6h12m-3-3 3 3-3 3M20 18H8m3-3-3 3 3 3',
  reorder: 'M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4',
  edit: 'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  video: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 9l5 3-5 3z',
  ban: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
  palette: 'M12 3a9 9 0 1 0 0 18c4 0-1-6 4-6h1a4 4 0 0 0 4-4c0-4-4-8-9-8ZM7 12h.3M9 8h.3M13 7h.3M17 10h.3',
  wave: 'M3 10v4m4.5-8v12M12 3v18m4.5-14v10M21 10v4',
  layers: 'm3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  backup: 'M7 18H6a4 4 0 0 1-.6-8A7 7 0 0 1 19 9a4.6 4.6 0 0 1-1 9h-1M12 21V10m-4 4 4-4 4 4',
  storage: 'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
  flask: 'M9 3h6m-5 0v7l-6 8a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-8V3M7 14h10',
  check: 'm5 12 4.5 4.5L19 7',
  external: 'M14 4h6v6M20 4 10 14M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4',
  upload: 'M12 15V3M7 8l5-5 5 5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
}

export const SvgIcon = memo(({ name, size = 15, rawSize, color = '#000' }: SvgIconProps) => {
  const finalSize = rawSize ?? scaleSizeW(size)

  switch (name) {
    case 'calendar':
      return <CalendarIcon size={finalSize} color={color} />
    case 'artist':
      return <ArtistIcon size={finalSize} color={color} />
    case 'album-disc':
      return <AlbumDiscIcon size={finalSize} color={color} />
    case 'phone':
      return <PhoneIcon size={finalSize} color={color} />
    case 'heartbeat':
      return <HeartbeatIcon size={finalSize} color={color} />
    case 'tab-discover':
      return <TabDiscoverIcon size={finalSize} color={color} />
    case 'tab-netease':
      return <TabNeteaseIcon size={finalSize} color={color} />
    case 'tab-library':
      return <TabLibraryIcon size={finalSize} color={color} />
    case 'tab-mine':
      return <TabMineIcon size={finalSize} color={color} />
    case 'search-glass':
      return <SearchGlassIcon size={finalSize} color={color} />
    case 'back-arrow':
      return <BackArrowIcon size={finalSize} color={color} />
    case 'chevron-right':
      return <ChevronRightIcon size={finalSize} color={color} />
    case 'folder':
      return <FolderIcon size={finalSize} color={color} />
    case 'heart-outline':
      return <HeartOutlineIcon size={finalSize} color={color} />
    case 'history-clock':
      return <HistoryClockIcon size={finalSize} color={color} />
    case 'rank-bars':
      return <RankBarsIcon size={finalSize} color={color} />
    case 'settings-gear':
      return <SettingsGearIcon size={finalSize} color={color} />
    case 'download-tray':
      return <DownloadTrayIcon size={finalSize} color={color} />
    case 'chevron-down':
      return <ChevronDownIcon size={finalSize} color={color} />
    case 'heart-filled':
      return <HeartFilledIcon size={finalSize} color={color} />
    case 'dots-vertical':
      return <DotsVerticalIcon size={finalSize} color={color} />
    case 'play-solid':
      return <PlaySolidIcon size={finalSize} color={color} />
    case 'pause-solid':
      return <PauseSolidIcon size={finalSize} color={color} />
    case 'skip-prev':
      return <SkipPrevIcon size={finalSize} color={color} />
    case 'skip-next':
      return <SkipNextIcon size={finalSize} color={color} />
    case 'queue-list':
      return <QueueListIcon size={finalSize} color={color} />
    case 'comment-bubble':
      return <CommentBubbleIcon size={finalSize} color={color} />
    case 'sliders':
      return <SlidersIcon size={finalSize} color={color} />
    case 'close-x':
      return <CloseXIcon size={finalSize} color={color} />
    case 'trash':
      return <TrashIcon size={finalSize} color={color} />
    case 'menu-hamburger':
      return <MenuHamburgerIcon size={finalSize} color={color} />
    case 'sun':
      return <SunIcon size={finalSize} color={color} />
    case 'moon':
      return <MoonIcon size={finalSize} color={color} />
    case 'shuffle':
      return <ShuffleIcon size={finalSize} color={color} />
    case 'locate-target':
      return <LocateTargetIcon size={finalSize} color={color} />
    case 'star-outline':
      return <StarOutlineIcon size={finalSize} color={color} />
    case 'star-filled':
      return <StarFilledIcon size={finalSize} color={color} />
    case 'minus-line':
      return <MinusLineIcon size={finalSize} color={color} />
    case 'lyric-lines':
      return <LyricLinesIcon size={finalSize} color={color} />
    case 'info-circle':
      return <InfoCircleIcon size={finalSize} color={color} />
    case 'plus-circle':
      return <PlusCircleIcon size={finalSize} color={color} />
    case 'refresh-cw':
      return <RefreshCwIcon size={finalSize} color={color} />
    case 'play-mode':
      return <PlayModeLoopIcon size={finalSize} color={color} />
    default:
      return lines[name] ? (
        <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24" fill="none">
          <Path d={lines[name]} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : null
  }
})

export {}
