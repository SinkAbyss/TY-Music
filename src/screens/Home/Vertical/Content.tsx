import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
import Header, { FLOATING_HEADER_BAR_HEIGHT } from './Header'
import Main from './Main'

const Content = memo(
  ({
    onToggleDrawer,
    suppressStatusBar = false,
  }: {
    onToggleDrawer?: () => void
    suppressStatusBar?: boolean
  }) => {
    const statusBarHeight = useStatusbarHeight()
    return (
      <View style={styles.root}>
        {/* 主内容顶部预留悬浮头栏高度，同时悬浮圆钮层浮于上方，列表滚动可自然过渡 */}
        <View style={[styles.body, { paddingTop: statusBarHeight + FLOATING_HEADER_BAR_HEIGHT }]}>
          <Main />
        </View>
        <Header onToggleDrawer={onToggleDrawer} suppressStatusBar={suppressStatusBar} />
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
