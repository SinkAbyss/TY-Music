import { useSettingValue } from '@/store/setting/hook'
import { HomeTopInsetContext } from './homeOverlayBridge'
import { memo } from 'react'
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
    const headerHeight = useStatusbarHeight() + FLOATING_HEADER_BAR_HEIGHT
    return (
      <View style={styles.root}>
        <View style={[styles.body, !floating && { paddingTop: headerHeight }]}>
          <HomeTopInsetContext.Provider value={floating ? headerHeight : 0}>
            <Main />
          </HomeTopInsetContext.Provider>
        </View>
        <Header onToggleDrawer={onToggleDrawer} />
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
