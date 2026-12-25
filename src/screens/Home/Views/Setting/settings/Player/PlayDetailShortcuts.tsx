import { memo, useMemo, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import {
  DEFAULT_LOCAL_SHORTCUTS,
  DEFAULT_ONLINE_SHORTCUTS,
  MAX_PLAY_DETAIL_SHORTCUTS,
  PLAY_DETAIL_SHORTCUT_CANDIDATES,
  getShortcutMeta,
  movePlayDetailShortcut,
  parsePlayDetailShortcuts,
  serializePlayDetailShortcuts,
  togglePlayDetailShortcut,
  type PlayDetailShortcutId,
} from '@/screens/PlayDetail/shortcuts'

type ScopeMode = 'online' | 'local'

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const [scope, setScope] = useState<ScopeMode>('online')
  const onlineRaw = useSettingValue('playDetail.shortcuts.online')
  const localRaw = useSettingValue('playDetail.shortcuts.local')

  const selected = useMemo<PlayDetailShortcutId[]>(() => {
    return scope === 'online'
      ? parsePlayDetailShortcuts(onlineRaw, DEFAULT_ONLINE_SHORTCUTS)
      : parsePlayDetailShortcuts(localRaw, DEFAULT_LOCAL_SHORTCUTS)
  }, [scope, onlineRaw, localRaw])

  const candidates = useMemo(() => {
    return PLAY_DETAIL_SHORTCUT_CANDIDATES.filter(item => scope === 'online' || !item.onlineOnly)
  }, [scope])

  const commit = (next: PlayDetailShortcutId[]) => {
    const serialized = serializePlayDetailShortcuts(next)
    if (scope === 'online') {
      updateSetting({ 'playDetail.shortcuts.online': serialized })
    } else {
      updateSetting({ 'playDetail.shortcuts.local': serialized })
    }
  }

  const handleToggle = (id: PlayDetailShortcutId) => {
    commit(togglePlayDetailShortcut(selected, id))
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    commit(movePlayDetailShortcut(selected, index, direction))
  }

  const handleReset = () => {
    commit(scope === 'online' ? [...DEFAULT_ONLINE_SHORTCUTS] : [...DEFAULT_LOCAL_SHORTCUTS])
  }

  return (
    <SubTitle title={t('setting_play_detail_shortcuts')}>
      <View style={styles.container}>
        <Text size={12} color={theme['c-font-label']}>
          {t('setting_play_detail_shortcuts_desc')}
        </Text>

        {/* 切换在线歌曲 / 本地歌曲配置 */}
        <View style={styles.scopeRow}>
          {(['online', 'local'] as const).map(item => {
            const active = scope === item
            return (
              <TouchableOpacity
                key={item}
                activeOpacity={0.75}
                onPress={() => setScope(item)}
                style={[
                  styles.scopeChip,
                  {
                    backgroundColor: active
                      ? theme['c-primary-background-active']
                      : theme['c-button-background'],
                  },
                ]}
              >
                <Text
                  size={13}
                  color={active ? theme['c-primary-font'] : theme['c-font-label']}
                  style={active ? styles.bold : undefined}
                >
                  {t(
                    item === 'online'
                      ? 'setting_play_detail_shortcuts_online'
                      : 'setting_play_detail_shortcuts_local',
                  )}
                </Text>
              </TouchableOpacity>
            )
          })}
          <View style={styles.countBadgeWrap}>
            <Text size={12} color={theme['c-font-label']}>
              {selected.length} / {MAX_PLAY_DETAIL_SHORTCUTS}
            </Text>
          </View>
        </View>

        {/* 实时预览区 */}
        <View
          style={[
            styles.previewBox,
            {
              backgroundColor: theme['c-button-background'],
              borderColor: theme['c-border-background'],
            },
          ]}
        >
          {selected.length === 0 ? (
            <Text size={12} color={theme['c-font-label']}>
              {t('setting_play_detail_shortcuts_empty')}
            </Text>
          ) : (
            <View style={styles.previewIcons}>
              {selected.map(id => {
                const meta = getShortcutMeta(id)
                if (!meta) return null
                return (
                  <View key={id} style={styles.previewItem}>
                    <SvgIcon name={meta.icon} size={19} color={theme['c-font']} />
                    <Text size={10} color={theme['c-font-label']} numberOfLines={1}>
                      {t(meta.labelKey)}
                    </Text>
                  </View>
                )
              })}
            </View>
          )}
        </View>

        {/* 已选排序区 */}
        {selected.length > 1 ? (
          <View style={styles.orderList}>
            {selected.map((id, idx) => {
              const meta = getShortcutMeta(id)
              if (!meta) return null
              return (
                <View
                  key={id}
                  style={[
                    styles.orderChip,
                    {
                      backgroundColor: theme['c-button-background'],
                      borderColor: theme['c-border-background'],
                    },
                  ]}
                >
                  <TouchableOpacity
                    disabled={idx === 0}
                    onPress={() => handleMove(idx, -1)}
                    style={[styles.arrowBtn, idx === 0 ? styles.disabled : null]}
                  >
                    <Text size={12} color={theme['c-font-label']}>‹</Text>
                  </TouchableOpacity>
                  <Text size={12} color={theme['c-font']}>
                    {t(meta.labelKey)}
                  </Text>
                  <TouchableOpacity
                    disabled={idx === selected.length - 1}
                    onPress={() => handleMove(idx, 1)}
                    style={[styles.arrowBtn, idx === selected.length - 1 ? styles.disabled : null]}
                  >
                    <Text size={12} color={theme['c-font-label']}>›</Text>
                  </TouchableOpacity>
                </View>
              )
            })}
          </View>
        ) : null}

        {/* 候选项多选区 */}
        <View style={styles.grid}>
          {candidates.map(item => {
            const checked = selected.includes(item.id)
            const disabled = !checked && selected.length >= MAX_PLAY_DETAIL_SHORTCUTS
            return (
              <TouchableOpacity
                key={item.id}
                disabled={disabled}
                activeOpacity={0.75}
                onPress={() => handleToggle(item.id)}
                style={[
                  styles.candidateBtn,
                  {
                    backgroundColor: checked
                      ? theme['c-primary-background-active']
                      : theme['c-button-background'],
                    borderColor: checked ? theme['c-primary'] : theme['c-border-background'],
                  },
                  disabled ? styles.disabled : null,
                ]}
              >
                <SvgIcon
                  name={item.icon}
                  size={16}
                  color={checked ? theme['c-primary-font'] : theme['c-font-label']}
                />
                <Text
                  size={12}
                  color={checked ? theme['c-primary-font'] : theme['c-font']}
                  numberOfLines={1}
                >
                  {t(item.labelKey)}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <View style={styles.footerRow}>
          <Button onPress={handleReset}>{t('setting_play_detail_shortcuts_reset')}</Button>
        </View>
      </View>
    </SubTitle>
  )
})

const styles = createStyle({
  container: {
    gap: 10,
  },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scopeChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  countBadgeWrap: {
    marginLeft: 'auto',
  },
  bold: {
    fontWeight: '600',
  },
  previewBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  previewIcons: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  previewItem: {
    alignItems: 'center',
    gap: 4,
    maxWidth: 64,
  },
  orderList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  orderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 3,
    gap: 2,
  },
  arrowBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  candidateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  disabled: {
    opacity: 0.4,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
})
