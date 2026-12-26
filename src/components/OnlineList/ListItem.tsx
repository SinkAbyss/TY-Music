import { createContext, memo, useContext } from 'react'
import { type RowInfo } from '@/utils/tools'
import SongRow from '@/components/common/SongRow'
import { useIsWyLiked } from '@/store/user/hook'
import { handleLikeMusic } from './listAction'

export { ITEM_HEIGHT } from '@/components/common/SongRow'

// Only rank views supply this data. Keep personal counts out of player and saved song metadata.
export const RankContext = createContext<ReadonlyMap<string, { position: number, count: number | null, score: number }> | null>(null)

export default memo(
  ({
    item,
    index,
    showSource,
    onPress,
    onLongPress,
    onShowMenu,
    selectedList,
    rowInfo,
    isShowAlbumName,
    playingId,
    isShowInterval,
    showCover = true,
    hideMenu = false,
  }: {
    item: LX.Music.MusicInfoOnline
    index: number
    showSource?: boolean
    onPress: (item: LX.Music.MusicInfoOnline, index: number) => void
    onLongPress?: (item: LX.Music.MusicInfoOnline, index: number) => void
    onShowMenu: (
      item: LX.Music.MusicInfoOnline,
      index: number,
      position: { x: number; y: number; w: number; h: number }
    ) => void
    selectedList: LX.Music.MusicInfoOnline[]
    rowInfo: RowInfo
    isShowAlbumName: boolean
    isShowInterval: boolean
    playingId?: string | null
    listId?: string
    showCover?: boolean
    hideMenu?: boolean
  }) => {
    // 换源仅改变展示，菜单和多选仍使用原始条目。
    const displayInfo = item.meta.toggleMusicInfo ?? item
    const rank = useContext(RankContext)?.get(item.id)
    const isLiked = useIsWyLiked(displayInfo.meta.songId)
    const historySource = (item as LX.Music.MusicInfoOnline & { playHistorySource?: LX.Player.PlayHistorySource }).playHistorySource

    return (
      <SongRow
        item={displayInfo}
        index={index}
        width={rowInfo.rowWidth}
        selected={selectedList.includes(item)}
        playing={playingId === item.id}
        showCover={showCover}
        showSource={showSource}
        isShowAlbumName={isShowAlbumName}
        isShowInterval={isShowInterval}
        rank={rank}
        historySource={historySource}
        liked={isLiked}
        onLike={displayInfo.source === 'wy' ? () => handleLikeMusic(displayInfo) : undefined}
        onPress={() => onPress(item, index)}
        onLongPress={onLongPress && (() => onLongPress(item, index))}
        onShowMenu={hideMenu ? undefined : position => onShowMenu(item, index, position)}
      />
    )
  },
  (prevProps, nextProps) => {
    return !!(
      prevProps.rowInfo.rowWidth === nextProps.rowInfo.rowWidth &&
      prevProps.item === nextProps.item &&
      prevProps.index === nextProps.index &&
      prevProps.showSource === nextProps.showSource &&
      prevProps.isShowAlbumName === nextProps.isShowAlbumName &&
      prevProps.isShowInterval === nextProps.isShowInterval &&
      prevProps.listId === nextProps.listId &&
      (prevProps.playingId === prevProps.item.id) === (nextProps.playingId === nextProps.item.id) &&
      prevProps.hideMenu === nextProps.hideMenu &&
      prevProps.onPress === nextProps.onPress &&
      prevProps.onLongPress === nextProps.onLongPress &&
      prevProps.onShowMenu === nextProps.onShowMenu &&
      (prevProps.item as any).playHistorySource === (nextProps.item as any).playHistorySource &&
      nextProps.selectedList.includes(nextProps.item) ==
      prevProps.selectedList.includes(nextProps.item) &&
      prevProps.showCover === nextProps.showCover
    )
  }
)
