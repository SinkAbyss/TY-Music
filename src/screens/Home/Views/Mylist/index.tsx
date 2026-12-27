import { useContext, useEffect, useLayoutEffect, useState } from 'react'
import { View } from 'react-native'
import { setActiveList } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import playerState from '@/store/player/state'
import { useMyList } from '@/store/list/hook'
import { HomeLeafContext, useHomeBack } from '../../HomeInteractionContext'
import MusicList from './MusicList'
import MyList from './MyList'

export default function LocalPlaylists() {
  const active = useContext(HomeLeafContext)?.active
  const lists = useMyList()
  const [detail, setDetail] = useState<{ id: string; target?: { id: string } } | null>(null)
  const open = (id: string, target?: { id: string }) => {
    setActiveList(id)
    setDetail({ id, target })
  }
  useHomeBack(!!detail, () => setDetail(null))

  useEffect(() => {
    if (detail && detail.id !== LIST_IDS.TEMP && !lists.some(list => list.id === detail.id)) {
      setDetail(null)
    }
  }, [detail, lists])

  useLayoutEffect(() => {
    if (!active) return
    const locate = async () => {
      const { listId, musicInfo } = playerState.playMusicInfo
      if (!listId || !musicInfo) return
      if (listId === LIST_IDS.TEMP || lists.some(list => list.id === listId)) {
        open(listId, { id: musicInfo.id })
      }
    }
    if (global.lx.jumpMyListPosition) {
      global.lx.jumpMyListPosition = false
      void locate()
    }
    global.app_event.on('jumpListPosition', locate)
    return () => { global.app_event.off('jumpListPosition', locate) }
  }, [active, lists])

  return (
    <>
      <View style={{ flex: 1, display: detail ? 'none' : 'flex' }}>
        <MyList onOpen={open} />
      </View>
      {detail && <MusicList key={detail.id} listId={detail.id} target={detail.target} onBack={() => setDetail(null)} />}
    </>
  )
}
