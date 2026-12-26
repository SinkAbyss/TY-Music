import { memo } from 'react'
import { type RowInfo } from '@/utils/tools'
import SongRow from '@/components/common/SongRow'
import { type BadgeType } from '@/components/common/Badge'
import { useAssertApiSupport } from '@/store/common/hook'

export { ITEM_HEIGHT } from '@/components/common/SongRow'

export default memo(
  ({
    item,
    index,
    activeIndex,
    onPress,
    onShowMenu,
    onLongPress,
    selectedList,
    rowInfo,
    isShowAlbumName,
    isShowInterval,
    showCover,
    hideMenu = false,
    showSource = true,
    qualityTag,
  }: {
    item: LX.Music.MusicInfo
    index: number
    activeIndex: number
    onPress: (item: LX.Music.MusicInfo, index: number) => void
    onLongPress?: (item: LX.Music.MusicInfo, index: number) => void
    onShowMenu?: (
      item: LX.Music.MusicInfo,
      index: number,
      position: { x: number; y: number; w: number; h: number }
    ) => void
    selectedList: LX.Music.MusicInfo[]
    rowInfo: RowInfo
    isShowAlbumName: boolean
    isShowInterval: boolean
    showCover: boolean
    // 本地音乐复用歌单行，只展示音质并隐藏操作入口。
    hideMenu?: boolean
    showSource?: boolean
    qualityTag?: { type: BadgeType, text: string }
  }) => {
    // 换源仅改变展示，菜单和多选仍使用原始条目。
    const displayInfo = item.meta.toggleMusicInfo ?? item
    const supported = useAssertApiSupport(displayInfo.source)

    return (
      <SongRow
        item={displayInfo}
        index={index}
        width={rowInfo.rowWidth}
        selected={selectedList.includes(item)}
        playing={activeIndex === index}
        showCover={showCover}
        showSource={showSource}
        isShowAlbumName={isShowAlbumName}
        isShowInterval={isShowInterval}
        supported={supported}
        qualityTag={qualityTag}
        onPress={() => onPress(item, index)}
        onLongPress={() => onLongPress?.(item, index)}
        onShowMenu={hideMenu ? undefined : position => onShowMenu?.(item, index, position)}
      />
    )
  },
  (prevProps, nextProps) => {
    return !!(
      prevProps.rowInfo.rowWidth === nextProps.rowInfo.rowWidth &&
      prevProps.item === nextProps.item &&
      prevProps.hideMenu === nextProps.hideMenu &&
      prevProps.showSource === nextProps.showSource &&
      prevProps.qualityTag === nextProps.qualityTag &&
      prevProps.onPress === nextProps.onPress &&
      prevProps.index === nextProps.index &&
      prevProps.isShowAlbumName === nextProps.isShowAlbumName &&
      prevProps.isShowInterval === nextProps.isShowInterval &&
      prevProps.activeIndex != nextProps.index &&
      nextProps.activeIndex != nextProps.index &&
      nextProps.selectedList.includes(nextProps.item) ==
      prevProps.selectedList.includes(nextProps.item) &&
      prevProps.showCover === nextProps.showCover
    )
  }
)
