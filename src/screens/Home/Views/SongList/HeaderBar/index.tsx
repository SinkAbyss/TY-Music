import { forwardRef, useImperativeHandle, useRef } from 'react'
import { View } from 'react-native'

// import { useGetter, useDispatch } from '@/store'
import SortTab, { type SortTabProps, type SortTabType } from './SortTab'
// import Tag from './Tag'
// import OpenList from './OpenList'
import { createStyle } from '@/utils/tools'
// import { BorderWidths } from '@/theme'
import SourceSelector, { type SourceSelectorType, type SourceSelectorProps } from './SourceSelector'
import {ListInfoItem, type Source} from '@/store/songlist/state'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import Tag, { type TagType, type TagProps } from './Tag'
import OpenList, { type OpenListType } from './OpenList'
// import { BorderWidths } from '@/theme'

export interface HeaderBarProps {
  onSortChange: SortTabProps['onSortChange']
  onTagChange: TagProps['onTagChange']
  onSourceChange: SourceSelectorProps['onSourceChange']
  onOpenDetail: (item: ListInfoItem) => void;
}

export interface HeaderBarType {
  setSource: (source: Source, sortId: string, tagName: string, tagId: string) => void
}

export default forwardRef<HeaderBarType, HeaderBarProps>(
  ({ onSortChange, onTagChange, onSourceChange, onOpenDetail }, ref) => {
    const sortTabRef = useRef<SortTabType>(null)
    const tagRef = useRef<TagType>(null)
    const openListRef = useRef<OpenListType>(null)
    const sourceSelectorRef = useRef<SourceSelectorType>(null)
    const theme = useTheme()
    const surface = useCardSurface()

    useImperativeHandle(
      ref,
      () => ({
        setSource(source, sortId, tagName, tagId) {
          sortTabRef.current?.setSource(source, sortId)
          tagRef.current?.setSelectedTagInfo(source, tagName, tagId)
          sourceSelectorRef.current?.setSource(source)
          openListRef.current?.setInfo(source)
        },
      }),
      []
    )

    return (
      <View style={[styles.searchBar, { backgroundColor: surface }]}>
        <SortTab ref={sortTabRef} onSortChange={onSortChange} />
        <Tag ref={tagRef} onTagChange={onTagChange} />
        <OpenList ref={openListRef} onOpenDetail={onOpenDetail} />
        <SourceSelector
          style={{ backgroundColor: theme['c-primary-background'], borderRadius: 14, maxWidth: '44%', minWidth: 74 }}
          ref={sourceSelectorRef}
          onSourceChange={onSourceChange}
        />
      </View>
    )
  }
)

const styles = createStyle({
  searchBar: {
    flexDirection: 'row',
    height: 48,
    padding: 5,
    marginHorizontal: 14,
    marginBottom: 5,
    borderRadius: 18,
    zIndex: 2,
  },
})
