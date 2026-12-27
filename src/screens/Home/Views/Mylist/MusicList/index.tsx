import { HomeToolbar } from '@/screens/Home/HomeToolbar'
import { useCallback, useRef } from 'react'

import ListMenu, { type ListMenuType, type Position, type SelectInfo } from './ListMenu'
import {
  handleDislikeMusic,
  handlePlay,
  handlePlayLater,
  handleRemove,
  handleShare,
  handleShowMusicSourceDetail,
  handleUpdateMusicInfo,
  handleUpdateMusicPosition,
} from './listAction'
import List, { type ListType } from './List'
import ListMusicAdd, {
  type MusicAddModalType as ListMusicAddType,
} from '@/components/MusicAddModal'
import ListMusicMultiAdd, {
  type MusicMultiAddModalType as ListAddMultiType,
} from '@/components/MusicMultiAddModal'
import {createStyle, toast} from '@/utils/tools'
import { SongFilterContext } from '@/components/songFilter'
import { useInlineSearch } from '../../../InlineSearch'
import { View } from 'react-native'
import ActiveList, { type ActiveListType } from './ActiveList'
import MultipleModeBar, { type SelectMode, type MultipleModeBarType } from './MultipleModeBar'
import MusicPositionModal, { type MusicPositionModalType } from './MusicPositionModal'
import MetadataEditModal, {
  type MetadataEditType,
  type MetadataEditProps,
} from '@/components/MetadataEditModal'
import MusicDownloadModal, { type MusicDownloadModalType } from './MusicDownloadModal'
import MusicToggleModal, { type MusicToggleModalType } from './MusicToggleModal'
import {handleShowAlbumDetail, handleShowArtistDetail} from "@/components/OnlineList/listAction.ts";
import {useSettingValue} from "@/store/setting/hook.ts";
import {updateSetting} from "@/core/common.ts";
import {getMvUrl} from "@/utils/musicSdk/wy/mv.js";
import commonState from '@/store/common/state';
import SimilarSongsModal, { type SimilarSongsModalType } from '@/components/SimilarSongsModal'

export default ({ listId, target, onBack }: {
  listId: string
  target?: { id: string }
  onBack: () => void
}) => {
  const activeListRef = useRef<ActiveListType>(null)
  const { bar, open, query, close } = useInlineSearch(true, undefined, listId)
  const listRef = useRef<ListType>(null)
  const multipleModeBarRef = useRef<MultipleModeBarType>(null)
  const listMusicAddRef = useRef<ListMusicAddType>(null)
  const listMusicMultiAddRef = useRef<ListAddMultiType>(null)
  const musicPositionModalRef = useRef<MusicPositionModalType>(null)
  const musicDownloadModalRef = useRef<MusicDownloadModalType>(null)
  const downloadEnabled = useSettingValue('download.enable')
  const metadataEditTypeRef = useRef<MetadataEditType>(null)
  const listMenuRef = useRef<ListMenuType>(null)
  const musicToggleModalRef = useRef<MusicToggleModalType>(null)
  const similarSongsModalRef = useRef<SimilarSongsModalType>(null)
  const selectedInfoRef = useRef<SelectInfo>()

  const showCover = useSettingValue('list.isShowCover');
  const handleToggleView = useCallback(() => {
    updateSetting({ 'list.isShowCover': !showCover });
  }, [showCover]);

  const hancelMultiSelect = useCallback(() => {
    activeListRef.current?.setVisibleBar(false)
    multipleModeBarRef.current?.show()
    listRef.current?.setIsMultiSelectMode(true)
  }, [])
  const hancelExitSelect = useCallback(() => {
    activeListRef.current?.setVisibleBar(true)
    multipleModeBarRef.current?.exitSelectMode()
    listRef.current?.setIsMultiSelectMode(false)
  }, [])
  const hancelSwitchSelectMode = useCallback((mode: SelectMode) => {
    multipleModeBarRef.current?.setSwitchMode(mode)
    listRef.current?.setSelectMode(mode)
  }, [])
  const hancelScrollToTop = useCallback(() => {
    listRef.current?.scrollToTop()
  }, [])
  const handleShowArtist = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source !== 'local') {
      void handleShowArtistDetail(commonState.componentIds[commonState.componentIds.length - 1]?.id!, info.musicInfo);
    }
  }, []);

  const handleShowAlbum = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source !== 'local') {
      handleShowAlbumDetail(commonState.componentIds[commonState.componentIds.length - 1]?.id!, info.musicInfo);
    }
  }, []);

  const handlePlayMv = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source !== 'wy') return
    const mvId = info.musicInfo.meta.mv;
    if (!mvId) return;
    getMvUrl(mvId).then(data => {
      global.app_event.showVideoPlayer(data.url);
    }).catch(err => {
      toast(err.message || '获取MV失败');
    });
  }, []);

  const showMenu = useCallback(
    (musicInfo: LX.Music.MusicInfo, index: number, position: Position) => {
      listMenuRef.current?.show(
        {
          musicInfo,
          index,
          listId,
          single: false,
          selectedList: listRef.current!.getSelectedList(),
        },
        position
      )
    },
    [listId]
  )
  const handleAddMusic = useCallback((info: SelectInfo) => {
    if (info.selectedList.length) {
      listMusicMultiAddRef.current?.show({
        selectedList: info.selectedList,
        listId: info.listId,
        isMove: false,
      })
    } else {
      listMusicAddRef.current?.show({
        musicInfo: info.musicInfo,
        listId: info.listId,
        isMove: false,
      })
    }
  }, [])
  const handleMoveMusic = useCallback((info: SelectInfo) => {
    if (info.selectedList.length) {
      listMusicMultiAddRef.current?.show({
        selectedList: info.selectedList,
        listId: info.listId,
        isMove: true,
      })
    } else {
      listMusicAddRef.current?.show({
        musicInfo: info.musicInfo,
        listId: info.listId,
        isMove: true,
      })
    }
  }, [])
  const handleEditMetadata = useCallback((info: SelectInfo) => {
    if (info.musicInfo.source != 'local') return
    selectedInfoRef.current = info
    metadataEditTypeRef.current?.show(info.musicInfo.meta.filePath)
  }, [])
  const handleUpdateMetadata = useCallback<MetadataEditProps['onUpdate']>((info) => {
    if (!selectedInfoRef.current || selectedInfoRef.current.musicInfo.source != 'local') return
    handleUpdateMusicInfo(selectedInfoRef.current.listId, selectedInfoRef.current.musicInfo, info)
  }, [])

  return (
    <View style={styles.container}>
      <HomeToolbar bar={
        <>
          {bar}
          <View style={{ zIndex: 2 }}>
            <ActiveList
              ref={activeListRef}
              listId={listId}
              onBack={onBack}
              onShowSearchBar={open}
              onScrollToTop={hancelScrollToTop}
              showCover={showCover}
              onToggleView={handleToggleView}
            />
            <MultipleModeBar
              ref={multipleModeBarRef}
              onSwitchMode={hancelSwitchSelectMode}
              onSelectAll={(isAll) => listRef.current?.selectAll(isAll)}
              onExitSelectMode={hancelExitSelect}
            />
          </View>
        </>
      }>
        <View style={{ flex: 1 }}>
          <SongFilterContext.Provider value={{ query, close }}>
            <List
              ref={listRef}
              listId={listId}
              target={target}
              onShowMenu={showMenu}
              onMuiltSelectMode={hancelMultiSelect}
              onSelectAll={(isAll) => multipleModeBarRef.current?.setIsSelectAll(isAll)}
              showCover={showCover}
            />
          </SongFilterContext.Provider>
        </View>
      </HomeToolbar>
      <ListMusicAdd ref={listMusicAddRef} onAdded={hancelExitSelect} />
      <ListMusicMultiAdd ref={listMusicMultiAddRef} onAdded={hancelExitSelect} />
      <MusicPositionModal
        ref={musicPositionModalRef}
        onUpdatePosition={(info, postion) => {
          handleUpdateMusicPosition(
            postion,
            info.listId,
            info.musicInfo,
            info.selectedList,
            hancelExitSelect
          )
        }}
      />
      {downloadEnabled && (
        <MusicDownloadModal ref={musicDownloadModalRef} onDownloadInfo={(info) => {}} />
      )}
      <ListMenu
        ref={listMenuRef}
        onPlay={(info) => {
          handlePlay(info.listId, info.index)
        }}
        onPlayLater={(info) => {
          hancelExitSelect()
          handlePlayLater(info.listId, info.musicInfo, info.selectedList, hancelExitSelect)
        }}
        onRemove={(info) => {
          hancelExitSelect()
          handleRemove(info.listId, info.musicInfo, info.selectedList, hancelExitSelect)
        }}
        onDislikeMusic={(info) => {
          void handleDislikeMusic(info.musicInfo)
        }}
        onCopyName={(info) => {
          handleShare(info.musicInfo)
        }}
        onDownload={(info) => musicDownloadModalRef.current?.show(info.musicInfo)}
        onMusicSourceDetail={(info) => {
          void handleShowMusicSourceDetail(info.musicInfo)
        }}
        onAdd={handleAddMusic}
        onMove={handleMoveMusic}
        onEditMetadata={handleEditMetadata}
        onChangePosition={(info) => musicPositionModalRef.current?.show(info)}
        onToggleSource={(info) => musicToggleModalRef.current?.show(info)}
        onArtistDetail={handleShowArtist}
        onAlbumDetail={handleShowAlbum}
        onSimilarSongs={(info) => {
          similarSongsModalRef.current?.show(info.musicInfo)
        }}
        onPlayMv={handlePlayMv}
      />
      <MetadataEditModal ref={metadataEditTypeRef} onUpdate={handleUpdateMetadata} />
      <MusicToggleModal ref={musicToggleModalRef} />
      <SimilarSongsModal ref={similarSongsModalRef} />
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
})
