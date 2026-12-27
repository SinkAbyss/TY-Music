import { useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useHorizontalMode } from '@/utils/hooks'
import PageContent from '@/components/PageContent'
import { setComponentId, setNavActiveId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import { navigations } from '@/navigation'
import ArtistSelectorManager from '@/components/ArtistSelectorManager'
import settingState from '@/store/setting/state'
import { useI18n } from '@/lang'
import { BackHandler, View } from 'react-native'
import { toast } from '@/utils/tools'
import commonState from '@/store/common/state'
import { isScreenFocused, registerHomeRoot } from '@/navigation/screenRuntime'

import { setSearchText as setSearchState } from '@/core/search/search'
import WebLoginManager from "@/components/WebLoginManager.tsx";
import DownloadBall from "@/components/DownloadBall";
import YouTubeLoginManager from "@/components/YouTubeLoginManager.tsx";
import VideoPlayerManager from "@/components/VideoPlayerManager.tsx";
import GlobalSearchSuggestions from '@/components/GlobalSearchSuggestions';
import StartupGreeting from '@/components/StartupGreeting';
import { HomeDetailContext, HomeHeaderContext, HomeInteractionContext, type HomeHeader } from './HomeInteractionContext'
import { createHomeBack } from './homeBack'
import { getHomeLayers, openHomePlayerOverlay, subscribeOverlay } from './Vertical/homeOverlayBridge'
import { derivePlayerView } from './Vertical/playerOverlay'

const overlayActive = () => derivePlayerView(getHomeLayers()?.player.phase ?? 'closed').overlayActive

interface Props {
  componentId: string
}

export default ({ componentId }: Props) => {
  const isHorizontalMode = useHorizontalMode()
  const t = useI18n()
  const [detail, setDetail] = useState<HomeHeader['navId'] | null>(null)
  const [header, setHeader] = useState<HomeHeader | null>(null)
  const [router] = useState(createHomeBack)
  useLayoutEffect(() => {
    router.visit(commonState.navActiveId)
    global.state_event.on('navActiveIdUpdated', router.visit)
    return () => { global.state_event.off('navActiveIdUpdated', router.visit) }
  }, [router])
  const aboveHome = useSyncExternalStore(subscribeOverlay, overlayActive)
  useLayoutEffect(() => registerHomeRoot(componentId), [componentId])

  useEffect(() => {
    setComponentId(COMPONENT_IDS.home, componentId)

    if (settingState.setting['player.startupPushPlayDetailScreen']) {
      if (!openHomePlayerOverlay(false)) {
        navigations.pushPlayDetailScreen(componentId, true)
      }
    }

    const handleGlobalSearch = (text: string) => {
      setSearchState(text)
      setNavActiveId('nav_search')
    }

    global.app_event.on('triggerSearch', handleGlobalSearch)

    return () => {
      global.app_event.off('triggerSearch', handleGlobalSearch)
    }

  }, [componentId])

  const back = useCallback(() => router.dispatch({
    homeFocused: isScreenFocused(componentId),
    layers: getHomeLayers(),
    navId: commonState.navActiveId,
    lastNavId: commonState.lastNavActiveId,
    navigate: setNavActiveId,
    exit: () => BackHandler.exitApp(),
    prompt: () => toast(t('exit_app_tip_double_press')),
  }), [componentId, router, t])
  const interaction = useMemo(() => ({
    setHeader,
    setDetail,
    register: router.register,
    registerQueue: router.registerQueue,
    back,
  }), [router, back])

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back)
    return () => subscription.remove()
  }, [back])

  return (
    <GlobalSearchSuggestions>
      <HomeInteractionContext.Provider value={interaction}>
        <View style={{ flex: 1, zIndex: aboveHome ? 101 : 0 }}>
          <PageContent>
            <HomeHeaderContext.Provider value={header}>
              <HomeDetailContext.Provider value={detail}>
                {isHorizontalMode ? <Horizontal componentId={componentId} /> : <Vertical componentId={componentId} />}
              </HomeDetailContext.Provider>
            </HomeHeaderContext.Provider>
          </PageContent>
        </View>
      </HomeInteractionContext.Provider>
      <ArtistSelectorManager />
      <WebLoginManager />
      {/*<YouTubeLoginManager />*/}
      <VideoPlayerManager />
      <DownloadBall />
      {/* 问候语仍在底部显示，整层允许点击穿透。 */}
      <StartupGreeting />
    </GlobalSearchSuggestions>
  )
}
