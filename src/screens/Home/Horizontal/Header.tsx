import { memo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT as _HEADER_HEIGHT } from '@/config/constant'
import { useHeaderState } from '../HomeInteractionContext'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'
import {
  PRIMARY_TABS,
  getPrimaryTabForNavId,
  isHeaderBackNavId,
} from '../tabs'

const HEADER_HEIGHT = _HEADER_HEIGHT * 0.9
const TAB_LABEL_KEY = new Map(PRIMARY_TABS.map(tab => [tab.id, tab.labelKey] as const))

export default memo(() => {
  const theme = useTheme()
  const navId = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()

  const { showBack, title: pageTitle, showSearchTypes, onSearch, back } = useHeaderState(navId)
  const activeTab = getPrimaryTabForNavId(navId)

  const title = pageTitle || (activeTab && !isHeaderBackNavId(navId)
    ? t(TAB_LABEL_KEY.get(activeTab)!)
    : t(navId as Parameters<typeof t>[0]))

  return (
    <>
      <View
        style={{
          ...styles.container,
          height: scaleSizeH(HEADER_HEIGHT) + statusBarHeight,
          paddingTop: statusBarHeight,
        }}
      >
        <View style={styles.left}>
          {showBack || navId === 'nav_setting' ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={back}
              accessibilityRole="button"
              accessibilityLabel={t('back')}
            >
              <SvgIcon name="back-arrow" size={20} color={theme['c-font']} />
            </TouchableOpacity>
          ) : null}
          <Text style={styles.title} size={18} numberOfLines={1}>
            {title}
          </Text>
        </View>

        {showSearchTypes ? (
          <SearchTypeSelector />
        ) : onSearch ? (
          <TouchableOpacity
            style={styles.searchBtn}
            onPress={onSearch}
            accessibilityRole="button"
            accessibilityLabel={t('nav_search')}
          >
            <SvgIcon name="search-glass" size={20} color={theme['c-font']} />
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    zIndex: 10,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  title: {
    flexShrink: 1,
    paddingLeft: 4,
    fontWeight: '700',
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
