import { createStyle } from '@/utils/tools'

export default createStyle({
  container: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 14, paddingVertical: 10 },
  toggleLabel: { flex: 1, fontWeight: '500' },
  label: {
    width: 58,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    textAlign: 'center',
  },
  content: {
    flexGrow: 0,
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
  },
})
