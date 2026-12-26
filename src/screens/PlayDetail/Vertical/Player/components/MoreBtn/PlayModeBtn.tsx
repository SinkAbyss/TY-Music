import { memo } from 'react'
import { usePlayMode } from '@/screens/PlayDetail/Vertical/components/usePlayMode'
import Btn from './Btn'

export default memo(() => {
  const { iconName, cyclePlayMode } = usePlayMode()
  return <Btn icon={iconName} onPress={cyclePlayMode} />
})
