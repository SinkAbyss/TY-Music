import { useImperativeHandle, forwardRef, useState } from 'react'
import { type Position } from '@/components/common/Menu'
import SongMenuSheet from '@/components/SongMenuSheet'

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfoOnline
  selectedList: LX.Music.MusicInfoOnline[]
  index: number
  single: boolean
}

export interface ListMenuProps {
  onPlay: (selectInfo: SelectInfo) => void
  onPlayLater: (selectInfo: SelectInfo) => void
  onAdd: (selectInfo: SelectInfo) => void
  onDownload: (selectInfo: SelectInfo) => void
  onCopyName: (selectInfo: SelectInfo) => void
  onMusicSourceDetail: (selectInfo: SelectInfo) => void
  onDislikeMusic: (selectInfo: SelectInfo) => void
  onArtistDetail: (selectInfo: SelectInfo) => void
  onAlbumDetail: (selectInfo: SelectInfo) => void
  onSimilarSongs: (selectInfo: SelectInfo) => void
  onBeforeComment?: () => void
  onLike: (selectInfo: SelectInfo) => void
  onPlayMv: (selectInfo: SelectInfo) => void
  onMove?: (selectInfo: SelectInfo) => void
  onRemove?: (selectInfo: SelectInfo) => void
  listId?: string
  isCreator?: boolean
}
export interface ListMenuType {
  show: (selectInfo: SelectInfo, position: Position) => void
}

export type { Position }

export default forwardRef<ListMenuType, ListMenuProps>((props, ref) => {
  const [selection, setSelection] = useState<SelectInfo | null>(null)
  useImperativeHandle(ref, () => ({
    show(info) {
      setSelection({ ...info })
    },
  }))

  if (!selection) return null
  const actions = props.isCreator ? props : { ...props, onMove: undefined, onRemove: undefined }
  return <SongMenuSheet selection={selection} actions={actions} />
})
