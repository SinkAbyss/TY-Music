import { useImperativeHandle, forwardRef, useState } from 'react'
import { type Position } from '@/components/common/Menu'
import SongMenuSheet from '@/components/SongMenuSheet'

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfo
}

export interface PlayDetailMenuProps {
  onSongInfo: (selectInfo: SelectInfo) => void
  onAdd: (selectInfo: SelectInfo) => void
  onDownload: (selectInfo: SelectInfo) => void
  onCopyName: (selectInfo: SelectInfo) => void
  onMusicSourceDetail: (selectInfo: SelectInfo) => void
  onDislikeMusic: (selectInfo: SelectInfo) => void
  onArtistDetail: (selectInfo: SelectInfo) => void
  onAlbumDetail: (selectInfo: SelectInfo) => void
  onSimilarSongs: (selectInfo: SelectInfo) => void
  onLike: (selectInfo: SelectInfo) => void
  onPlayMv: (selectInfo: SelectInfo) => void
}

export interface PlayDetailMenuType {
  show: (selectInfo: SelectInfo, position: Position) => void
}

export type { Position }

export default forwardRef<PlayDetailMenuType, PlayDetailMenuProps>((props, ref) => {
  const [selection, setSelection] = useState<SelectInfo | null>(null)
  useImperativeHandle(ref, () => ({
    show(info) {
      setSelection({ ...info })
    },
  }))

  if (!selection) return null
  return <SongMenuSheet selection={selection} actions={props} />
})
