import { memo, useState, useSyncExternalStore } from 'react'
import { Alert, FlatList, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { selectManagedFolder, writeFile } from '@/utils/fs'
import { clearLog, recording, snapshot, subscribe, toggleRecording } from '@/utils/diagnostics'

const colors = { 信息: '#34516b', 成功: '#087154', 警告: '#975000', 错误: '#b52935' }
const button = (name: string, run: () => void, active = false) => (
  <TouchableOpacity key={name} onPress={run} accessibilityRole="button"
    style={{ paddingVertical: 11, paddingHorizontal: 10, borderRadius: 8, backgroundColor: active ? '#086852' : '#e5f2ef', margin: 2 }}>
    <Text style={{ color: active ? '#fff' : '#075645', fontWeight: '600' }}>{name}</Text>
  </TouchableOpacity>
)

function Logs({ close }: { close: () => void }) {
  const rows = useSyncExternalStore(subscribe, snapshot)
  const enabled = useSyncExternalStore(subscribe, recording)
  const [query, search] = useState('')
  const [category, choose] = useState('全部')
  const [level, filter] = useState('全部级别')
  const needle = query.trim().toLowerCase()
  const visible = rows.filter(row => (category === '全部' || category === row.category) &&
    (level === '全部级别' || level === row.level) && row.line.toLowerCase().includes(needle))

  async function share(copy: boolean) {
    if (!visible.length) return Alert.alert('没有符合条件的记录')
    const data = visible.map(row => row.line).reverse().join('\n')
    try {
      if (copy) {
        Clipboard.setString(data)
        return Alert.alert('已复制 ' + visible.length + ' 条记录')
      }
      const folder = await selectManagedFolder(false)
      if (!folder?.isDirectory) return
      const name = 'LXN-debug-' + Date.now() + '.txt'
      await writeFile(folder.path.replace(/\/$/, '') + '/' + name, data, 'utf8')
      Alert.alert('已导出到所选文件夹', name)
    } catch {
      Alert.alert(copy ? '复制失败' : '未导出，请选择可写的文件夹')
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f5f8fa', paddingHorizontal: 12, paddingVertical: 18 }}>
      <ScrollView style={{ flexGrow: 0, maxHeight: '60%' }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, fontSize: 21, fontWeight: '700', color: '#162e40' }}>开发者中心</Text>
          {button(enabled ? '暂停记录' : '继续记录', toggleRecording)}
          {button('关闭', close)}
        </View>
        <Text style={{ color: '#526575', marginVertical: 8 }}>
          {enabled ? '记录中' : '已暂停'} · {visible.length}/{rows.length} 条 · 仅保留本次运行最近 500 条。分享前请检查歌名和音源名。
        </Text>
        <TextInput value={query} onChangeText={search} placeholder="搜索歌名、错误码或接口" placeholderTextColor="#617685"
          style={{ color: '#162e40', backgroundColor: '#fff', padding: 10, borderRadius: 8, marginBottom: 6 }} />
        <ScrollView horizontal keyboardShouldPersistTaps="handled">
          {['全部','网易云','评论','听歌','音源'].map(c => button(c, () => choose(c), category === c))}
        </ScrollView>
        <ScrollView horizontal keyboardShouldPersistTaps="handled">
          {['全部级别', ...Object.keys(colors)].map(l => button(l, () => filter(l), level === l))}
        </ScrollView>
      </ScrollView>
      <FlatList style={{ flex: 1, marginVertical: 8 }} data={visible} keyExtractor={row => String(row.id)}
        ListEmptyComponent={<Text style={{ color: '#526575', padding: 12 }}>暂无匹配记录</Text>}
        renderItem={({ item }) => <Text selectable style={{ color: colors[item.level], padding: 10, backgroundColor: '#fff', marginBottom: 3, lineHeight: 21 }}>{item.line}</Text>} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {button('复制结果', () => { void share(true) })}
        {button('导出 TXT', () => { void share(false) }, true)}
        {button('清空', () => Alert.alert('清空全部记录？','未导出的诊断记录将丢失。', [
          { text: '取消' }, { text: '清空', onPress: clearLog },
        ]))}
      </View>
    </View>
  )
}

export default memo(() => {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return <View>
    {button('开发者中心 · 查看诊断日志', () => setOpen(true), true)}
    {open && <Modal visible animationType="slide" onRequestClose={close}><Logs close={close} /></Modal>}
  </View>
})
