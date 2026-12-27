import { memo, useEffect, useMemo, useState } from 'react'

import { useBgPic } from '../common/hook'
import themeState, { ThemeContext } from '../theme/state'

export default memo(({ children }: { children: React.ReactNode }) => {
  const [theme, setTheme] = useState(themeState.theme)

  useEffect(() => {
    const handleUpdateTheme = (theme: LX.ActiveTheme) => {
      requestAnimationFrame(() => {
        setTheme(theme)
      })
    }
    global.state_event.on('themeUpdated', handleUpdateTheme)
    return () => {
      global.state_event.off('themeUpdated', handleUpdateTheme)
    }
  }, [])

  const wallpaper = Boolean(useBgPic())
  const value = useMemo(() => wallpaper ? {
    ...theme,
    'c-font-label': theme['c-850'],
    wallpaperShadow: theme.isDark ? 'rgba(0,0,0,0.32)' : 'rgba(255,255,255,0.42)',
  } : theme, [theme, wallpaper])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
})
