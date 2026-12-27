import { useSettingValue } from '@/store/setting/hook'
import { HomeTopInsetContext } from './homeOverlayBridge'
import { memo, useCallback, useRef, useState } from 'react'
import { ToolbarBottomContext } from '../HomeToolbar'
import { StyleSheet, View } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
import Header, { FLOATING_HEADER_BAR_HEIGHT } from './Header'
import Main from './Main'

const Content = memo(
  ({
    onToggleDrawer,
  }: {
    onToggleDrawer?: () => void
  }) => {
    const floating = useSettingValue('theme.headerStyle') === 'floating'
    const backdrop = useSettingValue('theme.headerBackdrop')
    const clipBelowHeader = floating && backdrop === 'none'
    const headerHeight = useStatusbarHeight() + FLOATING_HEADER_BAR_HEIGHT
    const bottoms = useRef(new Set<number>())
    const [toolbarBottom, setToolbarBottom] = useState(0)
    const report = useCallback((bottom: number) => {
      const update = () => setToolbarBottom(Math.max(0, ...bottoms.current))
      bottoms.current.add(bottom)
      update()
      return () => {
        bottoms.current.delete(bottom)
        update()
      }
    }, [])

    return (
      <View collapsable={false} style={styles.root}>
        {/* Android 在 View 边界裁切，padding 无法阻止子页滚入标题区。 */}
        <View style={[
          styles.body,
          !floating && { paddingTop: headerHeight },
          clipBelowHeader && { marginTop: headerHeight, overflow: 'hidden' },
        ]}>
          <HomeTopInsetContext.Provider value={floating && !clipBelowHeader ? headerHeight : 0}>
            <ToolbarBottomContext.Provider value={report}>
              <Main />
            </ToolbarBottomContext.Provider>
          </HomeTopInsetContext.Provider>
        </View>
        <Header toolbarBottom={toolbarBottom} onToggleDrawer={onToggleDrawer} />
      </View>
    )
  },
)

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  body: {
    flex: 1,
  },
})

export default Content
