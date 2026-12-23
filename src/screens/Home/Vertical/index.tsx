import Content from './Content'
import BottomTabBar from './BottomTabBar'
import PlayerBar from '@/components/player/PlayerBar'
import commonState from '@/store/common/state'

export default ({ componentId }: { componentId: string }) => {
  const activeComponentId = commonState.componentIds[commonState.componentIds.length - 1]?.id ?? componentId
  return (
    <>
      <Content />
      <PlayerBar componentId={activeComponentId} isHome />
      <BottomTabBar />
    </>
  )
}
