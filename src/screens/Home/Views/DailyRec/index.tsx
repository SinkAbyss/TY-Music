import { HomeToolbar } from '@/screens/Home/HomeToolbar'
import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { memo, useRef, useState, useCallback, useEffect } from 'react'
import { TouchableOpacity, View, StyleSheet } from 'react-native'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'
import RecPlaylists from './RecPlaylists'
import RecSongs from './RecSongs'
import StylizedModal, { type StylizedSelection, loadStylizedSelection } from './StylizedModal'
import { useI18n } from '@/lang'
import SonglistDetail from '../../../SonglistDetail'
import { type ListInfoItem } from '@/store/songlist/state'

const Tabs = ({
  activeTab,
  onTabChange,
  isStylized,
  setIsStylized,
  onOpenModal
}: {
  activeTab: 'songs' | 'playlists'
  onTabChange: (tab: 'songs' | 'playlists') => void
  isStylized: boolean
  setIsStylized: (v: boolean) => void
  onOpenModal: () => void
}) => {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  return (
    <View style={[styles.tabsContainer, { backgroundColor: surface }]}>
      {(['songs', 'playlists'] as const).map(id => (
        <TouchableOpacity
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === id }}
          style={[styles.tab, activeTab === id && { backgroundColor: theme['c-primary-background-active'] }]}
          onPress={() => onTabChange(id)}
        >
          <Text size={14} numberOfLines={1} adjustsFontSizeToFit
            style={activeTab === id && styles.bold}
            color={activeTab === id ? theme['c-primary-font'] : theme['c-font-label']}>
            {id === 'songs' ? t('daily_tracks') : t('daily_lists')}
          </Text>
        </TouchableOpacity>
      ))}
      {activeTab === 'songs' && (
        <View style={styles.actions}>
          <TouchableOpacity style={styles.filter} onPress={onOpenModal}>
            <SvgIcon name="sliders" size={16} color={theme['c-primary-font']} />
            <Text size={12} numberOfLines={1} adjustsFontSizeToFit color={theme['c-primary-font']}>
              {t('daily_filter')}
            </Text>
          </TouchableOpacity>
          {isStylized && (
            <TouchableOpacity accessibilityLabel={t('daily_reset')} style={styles.reset} onPress={() => setIsStylized(false)}>
              <SvgIcon name="close-x" size={16} color={theme['c-font']} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  )
}

export default memo(() => {
  const [activeTab, setActiveTab] = useState<'songs' | 'playlists'>('songs')
  const [isStylized, setIsStylized] = useState(false)
  const [showStylizedModal, setShowStylizedModal] = useState(false)
  const [stylizedSelection, setStylizedSelection] = useState<StylizedSelection>(null)

  useEffect(() => {
    loadStylizedSelection().then(data => {
      if (data) setStylizedSelection(data)
    })
  }, [])

  const pagerViewRef = useRef<PagerView>(null)
  const [selectedPlaylist, setSelectedPlaylist] = useState<ListInfoItem | null>(null)
  const theme = useTheme()
  const handleTabChange = (newTab: 'songs' | 'playlists') => {
    if (activeTab === newTab) return
    setActiveTab(newTab)
    pagerViewRef.current?.setPage(newTab === 'songs' ? 0 : 1)
  }

  const onPageSelected = useCallback((event: PagerViewOnPageSelectedEvent) => {
    const newTab = event.nativeEvent.position === 0 ? 'songs' : 'playlists'
    if (newTab !== activeTab) {
      setActiveTab(newTab)
    }
  }, [activeTab])

  const handleOpenDetail = useCallback((playlistInfo: ListInfoItem) => {
    setSelectedPlaylist(playlistInfo)
  }, [])

  const handleCloseDetail = useCallback(() => {
    setSelectedPlaylist(null)
  }, [])

  useHomeBack(Boolean(selectedPlaylist), handleCloseDetail)

  return (
    <View style={{ flex: 1 }}>
      <View style={[{ flex: 1 }, selectedPlaylist ? { opacity: 0 } : null]} pointerEvents={selectedPlaylist ? 'none' : 'auto'}>
        <HomeToolbar bar={
          <Tabs
            activeTab={activeTab}
            onTabChange={handleTabChange}
            isStylized={isStylized}
            setIsStylized={setIsStylized}
            onOpenModal={() => setShowStylizedModal(true)}
          />
        }>
          <PagerView
            ref={pagerViewRef}
            style={{ flex: 1 }}
            initialPage={0}
            onPageSelected={onPageSelected}
            scrollEnabled={true}
          >
            <View key="1">
              <RecSongs isStylized={isStylized} stylizedSelection={stylizedSelection} />
            </View>
            <View key="2">
              <RecPlaylists onOpenDetail={handleOpenDetail} />
            </View>
          </PagerView>
        </HomeToolbar>
        <StylizedModal
          visible={showStylizedModal}
          onClose={() => setShowStylizedModal(false)}
          onConfirm={(selection) => {
            setStylizedSelection(selection)
            setShowStylizedModal(false)
            setIsStylized(true)
          }}
        />
      </View>
      {selectedPlaylist && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-content-background'] }]}>
          <SonglistDetail info={selectedPlaylist} onBack={handleCloseDetail} initialScrollToInfo={null} />
        </View>
      )}
    </View>
  )
})

const styles = createStyle({
  tabsContainer: {
    marginHorizontal: 14, marginBottom: 6, padding: 5, flexDirection: 'row',
    alignItems: 'center', borderRadius: 18, gap: 4,
  },
  tab: { flexShrink: 1, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 14 },
  bold: { fontWeight: '700' },
  actions: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center' },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 8 },
  reset: { padding: 8 },
})
