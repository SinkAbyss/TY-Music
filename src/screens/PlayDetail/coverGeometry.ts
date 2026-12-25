export const MINI_CAPSULE_MARGIN_H = 14
export const MINI_CAPSULE_BOTTOM = 14
export const MINI_CAPSULE_HEIGHT = 58
export const MINI_CAPSULE_RADIUS = 29
export const MINI_COVER_SIZE = 40
export const MINI_COVER_RADIUS = 9
export const MINI_COVER_LEFT_OFFSET = 10

export const PLAY_DETAIL_TOP_BAR_INNER_HEIGHT = 48
export const PLAY_DETAIL_CONTROLS_RESERVE = 296
export const PLAY_DETAIL_COVER_RADIUS = 20

export interface MorphCoverFrame {
  size: number
  left: number
  top: number
  cx: number
  cy: number
  radius: number
}

export interface MorphCoverGeometry {
  collapsed: MorphCoverFrame
  expanded: MorphCoverFrame
  coverAreaHeight: number
  deltaX: number
  deltaY: number
  minScale: number
}

/**
 * 统一计算 MiniPlayer 胶囊封面与全屏播放页大封面的精确锚点，
 * 让 MorphingPlayerSheet 过渡封面与 Pic 组件保持 0px 交接误差。
 */
export function computeMorphCoverGeometry(
  winWidth: number,
  winHeight: number,
  statusBarHeight: number,
): MorphCoverGeometry {
  const safeW = Math.max(winWidth, MINI_COVER_SIZE)
  const safeH = Math.max(winHeight, MINI_CAPSULE_BOTTOM + MINI_CAPSULE_HEIGHT)
  const safeSb = Math.max(statusBarHeight, 0)

  const collapsedLeft = MINI_CAPSULE_MARGIN_H + MINI_COVER_LEFT_OFFSET
  const collapsedTop =
    safeH - MINI_CAPSULE_BOTTOM - MINI_CAPSULE_HEIGHT + (MINI_CAPSULE_HEIGHT - MINI_COVER_SIZE) / 2
  const collapsed: MorphCoverFrame = {
    size: MINI_COVER_SIZE,
    left: collapsedLeft,
    top: collapsedTop,
    cx: collapsedLeft + MINI_COVER_SIZE / 2,
    cy: collapsedTop + MINI_COVER_SIZE / 2,
    radius: MINI_COVER_RADIUS,
  }

  const topBarBottom = safeSb + PLAY_DETAIL_TOP_BAR_INNER_HEIGHT
  const coverAreaHeight = Math.max(
    MINI_COVER_SIZE + 16,
    safeH - topBarBottom - PLAY_DETAIL_CONTROLS_RESERVE
  )
  const expandedSize = Math.round(
    Math.max(MINI_COVER_SIZE, Math.min(safeW - 52, coverAreaHeight - 16, 336))
  )
  const expandedLeft = Math.round((safeW - expandedSize) / 2)
  const expandedTop = Math.round(topBarBottom + Math.max(8, (coverAreaHeight - expandedSize) / 2))
  const expanded: MorphCoverFrame = {
    size: expandedSize,
    left: expandedLeft,
    top: expandedTop,
    cx: expandedLeft + expandedSize / 2,
    cy: expandedTop + expandedSize / 2,
    radius: PLAY_DETAIL_COVER_RADIUS,
  }

  return {
    collapsed,
    expanded,
    coverAreaHeight,
    deltaX: collapsed.cx - expanded.cx,
    deltaY: collapsed.cy - expanded.cy,
    minScale: collapsed.size / Math.max(expanded.size, 1),
  }
}
