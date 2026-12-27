import { useCallback, useMemo, useState } from 'react'
import { Modal, PanResponder, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { group, locked, move, readOrder, type MenuId } from '@/screens/Home/navOrder'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import SubTitle from '../../components/SubTitle'

const height = 52
type Order = ReturnType<typeof readOrder>
type Section = keyof Order
type Draft = Order & { status: LX.AppSetting['common.navStatus'], hideGroup: boolean }

function Rows({ items, section, draft, change, reorder, onDrag }: {
  items: MenuId[]
  section: Section
  draft: Draft
  change: (id: MenuId, visible: boolean) => void
  reorder: (section: Section, from: number, to: number) => void
  onDrag: (active: boolean) => void
}) {
  const theme = useTheme()
  const t = useI18n()
  const [drag, setDrag] = useState<{ from: number, to: number, dy: number } | null>(null)
  const handles = useMemo(() => items.map((_, from) => {
    const offset = (dy: number) => Math.max(-from * height, Math.min(dy, (items.length - 1 - from) * height))
    const target = (dy: number) => from + Math.round(offset(dy) / height)
    const finish = () => {
      setDrag(null)
      onDrag(false)
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        onDrag(true)
        setDrag({ from, to: from, dy: 0 })
      },
      onPanResponderMove: (_, { dy }) => setDrag({ from, to: target(dy), dy: offset(dy) }),
      onPanResponderRelease: (_, { dy }) => {
        finish()
        reorder(section, from, target(dy))
      },
      onPanResponderTerminate: finish,
    })
  }), [items, section, reorder, onDrag])

  return (
    <View>
      {items.map((id, index) => {
        const checked = id === group ? !draft.hideGroup : locked(id) || draft.status[id] !== false
        const moving = drag?.from === index
        let dy = 0
        if (drag) {
          if (moving) dy = drag.dy
          else if (index > drag.from && index <= drag.to) dy = -height
          else if (index < drag.from && index >= drag.to) dy = height
        }
        return (
          <View key={id} style={[styles.row, {
            transform: [{ translateY: dy }], zIndex: moving ? 2 : 0,
            backgroundColor: moving ? theme['c-primary-background-hover'] : theme['c-content-background'],
          }]}>
            <View style={styles.handle} {...handles[index].panHandlers}>
              {[0, 1, 2].map(n => <View key={n} style={[styles.line, { backgroundColor: theme['c-font-label'] }]} />)}
            </View>
            <Text style={styles.label} size={14} numberOfLines={1} color={checked ? theme['c-font'] : theme['c-font-label']}>{t(id)}</Text>
            {[-1, 1].map(step => {
              const target = index + step
              const disabled = target < 0 || target >= items.length
              return (
                <TouchableOpacity key={step} accessibilityRole="button" disabled={disabled}
                  accessibilityLabel={t(id) + ' ' + t(step < 0 ? 'sidebar_up' : 'sidebar_down')}
                  style={[styles.arrow, disabled && styles.disabled]}
                  onPress={() => reorder(section, index, target)}>
                  <Text size={18} color={theme['c-primary-font']}>{step < 0 ? '↑' : '↓'}</Text>
                </TouchableOpacity>
              )
            })}
            <View style={styles.toggle}>
              {locked(id) ? <Text size={11} color={theme['c-font-label']}>{t('sidebar_always')}</Text> :
                <Switch accessibilityLabel={t(id)} value={checked} onValueChange={v => change(id, v)}
                  thumbColor={theme.isMonochrome && checked ? theme['c-on-primary'] : undefined}
                  trackColor={{ false: theme['c-350'], true: theme['c-primary'] }} />}
            </View>
          </View>
        )
      })}
    </View>
  )
}

function Editor({ initial, close }: { initial: Draft, close: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [draft, setDraft] = useState(initial)
  const [dragging, setDragging] = useState(false)
  const reorder = useCallback((section: Section, from: number, to: number) => {
    setDraft(prev => section === 'top'
      ? { ...prev, top: move(prev.top, from, to) }
      : { ...prev, children: move(prev.children, from, to) })
  }, [])
  const change = (id: MenuId, visible: boolean) => {
    if (locked(id)) return
    setDraft(prev => id === group
      ? { ...prev, hideGroup: !visible }
      : { ...prev, status: { ...prev.status, [id]: visible } })
  }
  const save = () => {
    updateSetting({
      'common.navStatus': draft.status,
      'common.navOrder': [...draft.top, ...draft.children].join(','),
      'common.hideNeteaseGroup': draft.hideGroup,
    })
    close()
  }
  const reset = () => setDraft({ ...readOrder(''), status: {}, hideGroup: false })

  return (
    <Modal visible animationType="slide" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.page, { backgroundColor: theme['c-content-background'] }]}>
        <View style={[styles.toolbar, { borderColor: theme['c-border-background'] }]}>
          <TouchableOpacity style={styles.action} onPress={close}><Text size={14}>{t('cancel')}</Text></TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>{t('setting_basic_nav_menu')}</Text>
          <TouchableOpacity disabled={dragging} style={styles.action} onPress={save}>
            <Text size={14} color={theme['c-primary-font']}>{t('sidebar_save')}</Text>
          </TouchableOpacity>
        </View>
        <ScrollView scrollEnabled={!dragging} contentContainerStyle={styles.content}>
          <Text size={13} style={styles.hint} color={theme['c-font-label']}>{t('sidebar_hint')}</Text>
          {(['top', 'children'] as const).map(section => (
            <View key={section}>
              <Text size={13} style={styles.heading} color={theme['c-primary-font']}>
                {t(section === 'top' ? 'sidebar_main' : group)}
              </Text>
              <Rows items={draft[section]} section={section} draft={draft} change={change} reorder={reorder} onDrag={setDragging} />
            </View>
          ))}
          <TouchableOpacity style={styles.action} disabled={dragging} onPress={reset}>
            <Text color={theme['c-primary-font']}>{t('sidebar_restore')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  )
}

export default function NavMenu() {
  const t = useI18n()
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const order = useSettingValue('common.navOrder')
  const status = useSettingValue('common.navStatus')
  const hideGroup = useSettingValue('common.hideNeteaseGroup')
  return (
    <SubTitle title={t('setting_basic_nav_menu')}>
      <TouchableOpacity style={styles.entry} onPress={() => setOpen(true)}>
        <Text size={14} color={theme['c-primary-font']}>{t('sidebar_edit')}  ›</Text>
      </TouchableOpacity>
      {open && <Editor initial={{ ...readOrder(order), status, hideGroup }} close={() => setOpen(false)} />}
    </SubTitle>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  entry: { paddingVertical: 10 },
  content: { paddingBottom: 28, paddingHorizontal: 8 },
  toolbar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flex: 1, textAlign: 'center' },
  action: { padding: 16, alignItems: 'center' },
  heading: { marginLeft: 12, marginTop: 16, marginBottom: 4 },
  hint: { paddingHorizontal: 12, paddingTop: 14 },
  row: { height, flexDirection: 'row', alignItems: 'center' },
  handle: { width: 44, height, alignItems: 'center', justifyContent: 'center' },
  line: { height: 2, width: 16, marginVertical: 1.5, borderRadius: 1 },
  label: { flex: 1 },
  arrow: { width: 38, height, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.2 },
  toggle: { width: 58, alignItems: 'center' },
})
