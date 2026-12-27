import { useI18n } from '@/lang'
import { useHomeBack, useHomeHeader } from '@/screens/Home/HomeInteractionContext'
import { useCallback, useLayoutEffect, useState } from 'react'
import { useHorizontalMode } from '@/utils/hooks'
import commonState from '@/store/common/state'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import { type SettingScreenIds, type SubPage } from './Main'

export type { SettingScreenIds } from './Main'

interface SettingStack {
  root: SettingScreenIds | null
  direct: boolean
  children: SubPage[]
}

// 横竖屏切换会重挂载 Settings，保留本次进入设置后的完整返回路径。
let savedSettingStack: SettingStack | null = null
let selectMountedScreen: ((stack: SettingStack) => void) | null = null

export const setPendingSettingScreen = (id: SettingScreenIds | null) => {
  savedSettingStack = { root: id, direct: !!id, children: [] }
  if (commonState.navActiveId === 'nav_setting') selectMountedScreen?.(savedSettingStack)
}

export default function Settings() {
  const wide = useHorizontalMode()
  const [stack, setStack] = useState<SettingStack>(() =>
    commonState.navActiveId === 'nav_setting' && savedSettingStack
      ? savedSettingStack
      : { root: null, direct: false, children: [] },
  )
  useLayoutEffect(() => {
    savedSettingStack = stack
  }, [stack])
  useLayoutEffect(() => {
    selectMountedScreen = setStack
    return () => {
      selectMountedScreen = null
      if (commonState.navActiveId !== 'nav_setting') savedSettingStack = null
    }
  }, [])

  const selected = stack.root ?? (wide ? global.lx.settingActiveId : null)
  const page = stack.children[stack.children.length - 1]
  const select = (id: SettingScreenIds) => {
    global.lx.settingActiveId = id
    setStack({ root: id, direct: false, children: [] })
  }
  const open = (child: SubPage) => {
    setStack({ ...stack, root: selected, children: [...stack.children, child] })
  }
  const back = useCallback(() => {
    if (stack.children.length) {
      setStack({ ...stack, children: stack.children.slice(0, -1) })
    } else {
      setStack({ root: null, direct: false, children: [] })
    }
  }, [stack])

  const t = useI18n()
  const title = typeof page === 'object'
    ? t(`setting_style_${page.style}`)
    : selected ? t(`setting_${page ?? selected}`) : undefined
  useHomeHeader({ showBack: true, title })
  // 目录页及账号直达子页交由首页路由，按 lastNavActiveId 返回进入设置前的来源页。
  useHomeBack(stack.children.length > 0 || (!wide && !!stack.root && !stack.direct), back)

  const Layout = wide ? Horizontal : Vertical
  return <Layout selected={selected} onSelect={select} path={stack.children} open={open} />
}
