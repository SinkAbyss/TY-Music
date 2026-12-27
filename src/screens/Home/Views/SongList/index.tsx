import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useHomeBack } from '../../HomeInteractionContext'
import settingState from '@/store/setting/state'
import { type ListInfoItem } from '@/store/songlist/state'
import Content from './Content'
import TagList from './TagList'
import { useTheme } from '@/store/theme/hook'
import DrawerLayoutFixed, {
  type DrawerLayoutFixedType,
} from '@/components/common/DrawerLayoutFixed'
import { COMPONENT_IDS } from '@/config/constant'
import { scaleSizeW } from '@/utils/pixelRatio'
import type { InitState as CommonState } from '@/store/common/state'

const MAX_WIDTH = scaleSizeW(560)

export default () => {
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const [selectedList, setSelectedList] = useState<ListInfoItem | null>(null)
  const theme = useTheme()
  const [tagsOpen, setTagsOpen] = useState(false)
  useHomeBack(tagsOpen, () => drawer.current?.closeDrawer())

  useEffect(() => {
    const handleFixDrawer = (id: CommonState['navActiveId']) => {
      if (id == 'nav_songlist') drawer.current?.fixWidth()
    }
    global.state_event.on('navActiveIdUpdated', handleFixDrawer)
    return () => {
      global.state_event.off('navActiveIdUpdated', handleFixDrawer)
    }
  }, [])

  useLayoutEffect(() => {
    if (selectedList) {
      drawer.current?.closeDrawer()
      return
    }
    let openFrame: number | undefined
    const cancelOpen = () => {
      if (openFrame != null) cancelAnimationFrame(openFrame)
    }
    const handleShow = () => {
      cancelOpen()
      openFrame = requestAnimationFrame(() => {
        openFrame = undefined
        drawer.current?.openDrawer()
      })
    }
    const handleHide = () => {
      cancelOpen()
      drawer.current?.closeDrawer()
    }

    global.app_event.on('showSonglistTagList', handleShow)
    global.app_event.on('hideSonglistTagList', handleHide)

    return () => {
      cancelOpen()
      global.app_event.off('showSonglistTagList', handleShow)
      global.app_event.off('hideSonglistTagList', handleHide)
    }
  }, [selectedList])

  const navigationView = () => <TagList />
  // console.log('render drawer content')

  return (
    <DrawerLayoutFixed
      ref={drawer}
      visibleNavNames={[COMPONENT_IDS.home]}
      widthPercentage={0.8}
      widthPercentageMax={MAX_WIDTH}
      drawerLockMode={tagsOpen ? 'unlocked' : 'locked-closed'}
      onDrawerOpen={() => setTagsOpen(true)}
      onDrawerClose={() => setTagsOpen(false)}
      drawerPosition={settingState.setting['common.drawerLayoutPosition']}
      renderNavigationView={navigationView}
      drawerBackgroundColor={theme['c-content-background']}
      // style={{ elevation: 1 }}
    >
      <Content selectedList={selectedList} setSelectedList={setSelectedList} />
    </DrawerLayoutFixed>
  )
}
