import { forwardRef, useImperativeHandle, useRef } from 'react'
import { View } from 'react-native'

// import { useGetter, useDispatch } from '@/store'
// import Tag from './Tag'
// import OpenList from './OpenList'
import { createStyle } from '@/utils/tools'
// import { BorderWidths } from '@/theme'
import SourceSelector, { type SourceSelectorType } from './SourceSelector'
import { useCardSurface, useTheme } from '@/store/theme/hook'
// import { BorderWidths } from '@/theme'
import ActiveListName, { type ActiveListNameType } from './ActiveListName'

export interface HeaderBarProps {
  onShowBound: () => void
  onSourceChange: (source: LX.OnlineSource) => void
}

export interface HeaderBarType {
  setBound: (source: LX.OnlineSource, id: string, name: string) => void
}

export default forwardRef<HeaderBarType, HeaderBarProps>(({ onShowBound, onSourceChange }, ref) => {
  const activeListNameRef = useRef<ActiveListNameType>(null)
  const sourceSelectorRef = useRef<SourceSelectorType>(null)
  const theme = useTheme()
  const surface = useCardSurface()

  useImperativeHandle(
    ref,
    () => ({
      setBound(source, id, name) {
        sourceSelectorRef.current?.setSource(source)
        activeListNameRef.current?.setBound(id, name)
      },
    }),
    []
  )

  return (
    <View style={[styles.currentList, { backgroundColor: surface }]}>
      <ActiveListName ref={activeListNameRef} onShowBound={onShowBound} />
      <SourceSelector
        ref={sourceSelectorRef}
        style={{ backgroundColor: theme['c-primary-background'], borderRadius: 14 }}
        onSourceChange={onSourceChange}
      />
    </View>
  )
})

const styles = createStyle({
  currentList: {
    flexDirection: 'row',
    minHeight: 60,
    padding: 10,
    marginHorizontal: 14,
    marginBottom: 4,
    borderRadius: 20,
    gap: 10,
    zIndex: 2,
  },
})
