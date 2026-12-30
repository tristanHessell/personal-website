/**
 * The interactive board, as plain DOM so that dragging bypasses React.
 *
 *   - Drag a tile toward a neighbouring cell. Let go past 40% of the way and
 *     the move is played, otherwise it springs back. Illegal directions only
 *     give a small rubber-band pull.
 *   - Click a tile (or Space/Enter) to select it; clicking its neighbours grows
 *     the selection, which drags as one or moves with the arrow keys or WASD.
 *   - Press on empty space and drag a box to select the tiles inside it. If the
 *     box catches separate groups, the biggest one is used.
 *   - Escape clears the selection and Ctrl/Cmd+Z undoes.
 *
 * Each tile is one <button>, created once: moving it only changes its CSS
 * transform, and the CSS transition does the sliding.
 */
import {
  bounds,
  isConnectedGroup,
  isSolved,
  largestConnectedGroup,
  legalGroupDirs,
  moveGroup,
  type Dir,
  type State,
} from './game'

export type BoardStatus = {
  moves: number
  selected: number
  solved: boolean
  /** Directions the selected tiles can move in. */
  legal: Dir[]
  /** What the last action did, for screen readers. Sighted players see it happen. */
  news: string
}
export type Board = {
  /** Moves the selected tiles one cell, if they can go that way. */
  move: (dir: Dir) => void
  undo: () => void;
  restart: () => void
  destroy: () => void
}

const MIN_CELL = 18
const MAX_CELL = 72
/** Fraction of a cell a drag must cover to count as a move. */
const COMMIT_AT = 0.4
/** How far (in cells) a tile may be pulled toward a blocked direction. */
const RUBBER_BAND = 0.12
/** Pointer travel (px) below which a press counts as a click, not a drag. */
const CLICK_SLOP = 5

const COLOR_NAMES = ['blue circle', 'amber diamond', 'pink triangle', 'green square']

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
}

interface Drag {
  id: number // tile under the pointer
  ids: ReadonlySet<number> // every tile moving with it
  el: HTMLButtonElement
  pointerId: number
  startX: number // pointer position at press
  startY: number
  legal: ReadonlySet<Dir> // directions the engine allows for this group
  dir: Dir | null // direction the drag currently leans toward
  amount: number // progress toward a move, in cells (0 to 1)
  moved: boolean // true once the pointer has travelled past CLICK_SLOP
}

interface BoxSelect {
  el: HTMLElement // the drawn rectangle
  pointerId: number
  startX: number // pointer position at press
  startY: number
  before: Set<number> // selection to restore if the drag is cancelled
}

/** Draws a playable board into `stage`, calling `onChange` after every redraw. */
export function createBoard(
  stage: HTMLElement,
  start: State,
  onChange: (status: BoardStatus) => void,
): Board {
  // The undo stack: the first item is the starting board, the last is current.
  let positions: State[] = [start]
  let cell = MAX_CELL // current cell size in px, updated on every render
  /** Ids of the selected tiles. Always empty or one connected group. */
  let selected = new Set<number>()
  let news = ''
  const tileEls = new Map<number, HTMLButtonElement>()

  const board = document.createElement('div')
  board.className = 'magnet-board'
  stage.append(board)

  const current = (): State => positions[positions.length - 1]

  /** Translate for a grid cell position at the current cell size. */
  const place = (gx: number, gy: number): string => `translate(${gx * cell}px, ${gy * cell}px)`

  /** Where each tile sits in the drawn grid, relative to the bounding box. */
  function gridOrigin(state: State): { minX: number; minY: number; w: number; h: number } {
    const b = bounds(state)
    return { minX: b.minX, minY: b.minY, w: b.maxX - b.minX + 1, h: b.maxY - b.minY + 1 }
  }

  /**
   * Draws `current()`.
   * @param animate false skips transitions (used when the window resizes, so
   *                tiles don't lag behind the new cell size).
   */
  function render(animate = true): void {
    const state = current()
    const { minX, minY, w, h } = gridOrigin(state)

    // Pick the biggest cell that fits the board plus its one-cell margin.
    const rect = stage.getBoundingClientRect()
    const fit = Math.floor(Math.min(rect.width / (w + 2), rect.height / (h + 2)))
    cell = Math.max(MIN_CELL, Math.min(MAX_CELL, fit))

    stage.classList.toggle('instant', !animate)
    board.style.setProperty('--cell', `${cell}px`)
    board.style.width = `${(w + 2) * cell}px`
    board.style.height = `${(h + 2) * cell}px`

    const solved = isSolved(state)
    // Tiles are created in reading order, which sets the order Tab visits them.
    for (const t of state.toSorted((a, b) => a.y - b.y || a.x - b.x)) {
      let el = tileEls.get(t.id)
      if (!el) {
        el = createTile(t.id, t.color)
        tileEls.set(t.id, el)
        board.append(el)
      }
      // Tiles under the pointer are positioned by the drag handler, not here.
      if (!drag?.ids.has(t.id)) el.style.transform = place(t.x - minX + 1, t.y - minY + 1)
      el.setAttribute(
        'aria-label',
        `${COLOR_NAMES[t.color]} tile, row ${t.y - minY + 1}, column ${t.x - minX + 1}`,
      )
      el.classList.toggle('selected', selected.has(t.id))
      el.setAttribute('aria-pressed', String(selected.has(t.id)))
      // Not `disabled`, which would drop keyboard focus on the winning move.
      el.setAttribute('aria-disabled', String(solved))
    }

    stage.classList.toggle('solved', solved)
    onChange({
      moves: positions.length - 1,
      selected: selected.size,
      solved,
      legal: solved || selected.size === 0 ? [] : legalGroupDirs(state, selected),
      news,
    })
  }

  function createTile(id: number, color: number): HTMLButtonElement {
    const el = document.createElement('button')
    el.type = 'button'
    el.className = `magnet-tile c${color}`
    el.addEventListener('pointerdown', (e) => startDrag(e, id, el))
    el.addEventListener('click', (e) => {
      // Pointer clicks are handled in endDrag. This only catches keyboard
      // activation (Space/Enter), which reports detail === 0.
      if (e.detail === 0) select(id)
    })
    return el
  }

  // Playing a move

  function play(ids: Iterable<number>, dir: Dir): boolean {
    const next = moveGroup(current(), ids, dir)
    if (!next) return false
    positions.push(next)
    const solved = isSolved(next)
    // Solved tiles can't be moved, so a selection would only mislead.
    if (solved) selected = new Set()
    // The visible status announces the win, so don't talk over it.
    news = solved ? '' : `Moved ${dir}. Moves: ${positions.length - 1}.`
    render()
    return true
  }

  function move(dir: Dir): void {
    if (drag || boxSelect || isSolved(current())) return
    if (selected.size > 0 && play(selected, dir)) return
    news = selected.size === 0 ? 'Select a tile to move first.' : `Can't move ${dir} from here.`
    render()
  }

  /** Click/activate a tile: grow, shrink or restart the selected group. */
  function select(id: number): void {
    const state = current()
    if (isSolved(state)) return
    if (selected.has(id)) {
      const rest = new Set(selected)
      rest.delete(id)
      // Removing a tile that holds the group together would split it.
      selected = rest.size === 0 || isConnectedGroup(state, rest) ? rest : new Set([id])
    } else {
      const grown = new Set(selected).add(id)
      selected = isConnectedGroup(state, grown) ? grown : new Set([id])
    }
    news = ''
    render()
  }

  /** Going back can separate tiles that were selected together. */
  function keepSelectionConnected(): void {
    selected = largestConnectedGroup(current(), selected)
  }

  function undo(): void {
    if (positions.length < 2 || drag || boxSelect) return
    positions.pop()
    keepSelectionConnected()
    news = `Move undone. Moves: ${positions.length - 1}.`
    render()
  }

  function restart(): void {
    if (positions.length < 2 || drag || boxSelect) return
    positions = [positions[0]]
    keepSelectionConnected()
    news = 'Board restarted.'
    render()
  }

  // Dragging

  let drag: Drag | null = null

  function startDrag(e: PointerEvent, id: number, el: HTMLButtonElement): void {
    if (drag || boxSelect || isSolved(current()) || e.button !== 0) return
    el.setPointerCapture(e.pointerId)
    // Grabbing a selected tile drags the whole selection; otherwise just this tile.
    const ids: ReadonlySet<number> = selected.has(id) ? new Set(selected) : new Set([id])
    drag = {
      id,
      ids,
      el,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      legal: new Set(legalGroupDirs(current(), ids)),
      dir: null,
      amount: 0,
      moved: false,
    }
    for (const i of ids) tileEls.get(i)?.classList.add('dragging')
    el.addEventListener('pointermove', onDragMove)
    el.addEventListener('pointerup', endDrag)
    el.addEventListener('pointercancel', cancelDrag)
  }

  function onDragMove(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (Math.hypot(dx, dy) > CLICK_SLOP) drag.moved = true

    // Follow whichever axis the pointer has travelled further along.
    const horizontal = Math.abs(dx) >= Math.abs(dy)
    const dir: Dir = horizontal ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'down' : 'up'
    const distance = (horizontal ? Math.abs(dx) : Math.abs(dy)) / cell
    const allowed = drag.legal.has(dir)

    drag.dir = dir
    drag.amount = Math.min(distance, allowed ? 1 : RUBBER_BAND)

    // Offset in px along the chosen axis only.
    const sign = dir === 'right' || dir === 'down' ? 1 : -1
    const off = sign * drag.amount * cell
    const state = current()
    const { minX, minY } = gridOrigin(state)
    const ox = horizontal ? off : 0
    const oy = horizontal ? 0 : off
    for (const t of state) {
      const el = drag.ids.has(t.id) ? tileEls.get(t.id) : undefined
      if (el) el.style.transform = `translate(${(t.x - minX + 1) * cell + ox}px, ${(t.y - minY + 1) * cell + oy}px)`
    }
  }

  function finishDrag(): Drag | null {
    const d = drag
    if (!d) return null
    d.el.releasePointerCapture?.(d.pointerId)
    for (const i of d.ids) tileEls.get(i)?.classList.remove('dragging')
    d.el.removeEventListener('pointermove', onDragMove)
    d.el.removeEventListener('pointerup', endDrag)
    d.el.removeEventListener('pointercancel', cancelDrag)
    drag = null // clear before render so the tile gets its transform back
    return d
  }

  function endDrag(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointerId) return
    const d = finishDrag() as Drag
    // Not every browser focuses a clicked button, and the letter keys need it.
    d.el.focus({ preventScroll: true })
    if (!d.moved) {
      select(d.id) // a plain click selects the tile for keyboard play
      return
    }
    const commit = d.dir !== null && d.legal.has(d.dir) && d.amount >= COMMIT_AT
    if (!selected.has(d.id)) selected = new Set() // dragged a lone tile: drop the old selection
    if (commit && d.dir) {
      if (!play(d.ids, d.dir)) render()
    } else render() // spring back
  }

  function cancelDrag(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointerId) return
    finishDrag()
    render()
  }

  // Box selection

  let boxSelect: BoxSelect | null = null

  function startBoxSelect(e: PointerEvent): void {
    // Presses on tiles bubble up to the stage too; those belong to startDrag.
    if (e.target !== stage && e.target !== board) return
    if (drag || boxSelect || isSolved(current()) || e.button !== 0) return
    stage.setPointerCapture(e.pointerId)
    const el = document.createElement('div')
    el.className = 'magnet-select-box'
    stage.append(el)
    boxSelect = { el, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, before: selected }
  }

  function onBoxMove(e: PointerEvent): void {
    if (!boxSelect || e.pointerId !== boxSelect.pointerId) return
    const { el, startX, startY } = boxSelect
    // Keep the box inside the stage, even when the pointer leaves it.
    const s = stage.getBoundingClientRect()
    const x = Math.max(s.left, Math.min(s.right, e.clientX))
    const y = Math.max(s.top, Math.min(s.bottom, e.clientY))
    const left = Math.min(startX, x)
    const right = Math.max(startX, x)
    const top = Math.min(startY, y)
    const bottom = Math.max(startY, y)
    el.style.transform = `translate(${left}px, ${top}px)`
    el.style.width = `${right - left}px`
    el.style.height = `${bottom - top}px`

    const state = current()
    const { minX, minY } = gridOrigin(state)
    const b = board.getBoundingClientRect()
    const inside = state.filter((t) => {
      const cx = b.left + (t.x - minX + 1.5) * cell
      const cy = b.top + (t.y - minY + 1.5) * cell
      return cx >= left && cx <= right && cy >= top && cy <= bottom
    })
    const next = largestConnectedGroup(state, inside.map((t) => t.id))
    if (next.size === selected.size && [...next].every((id) => selected.has(id))) return
    selected = next
    render()
  }

  function finishBoxSelect(): void {
    if (!boxSelect) return
    const { el, pointerId } = boxSelect
    boxSelect = null // clear before render, like finishDrag
    if (stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId)
    el.remove()
    render()
  }

  function endBoxSelect(e: PointerEvent): void {
    if (!boxSelect || e.pointerId !== boxSelect.pointerId) return
    onBoxMove(e) // a plain click never moved, so this is what deselects
    finishBoxSelect()
    const [first] = selected
    tileEls.get(first)?.focus({ preventScroll: true })
  }

  function cancelBoxSelect(): void {
    if (!boxSelect) return
    selected = boxSelect.before
    finishBoxSelect()
  }

  // Wiring

  function onKeyDown(e: KeyboardEvent): void {
    if (boxSelect) {
      // The board must hold still while a box is being drawn over it.
      if (e.key === 'Escape') cancelBoxSelect()
      return
    }
    if (drag) return
    // Arrow keys, letters and undo belong to a field while it has focus.
    if (e.target instanceof HTMLInputElement) return
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      undo()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape' && selected.size > 0) {
      selected = new Set()
      render()
      return
    }
    // Letters only count while the board has focus, so that speech input or a
    // stray key elsewhere on the page can't move tiles (WCAG 2.1.4).
    if (e.key.length === 1 && !stage.contains(e.target as Node)) return
    const dir = KEY_DIRS[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (dir && selected.size > 0 && !isSolved(current())) {
      e.preventDefault() // stop arrow keys from scrolling the page
      move(dir)
    }
  }

  const listeners = new AbortController()
  const { signal } = listeners
  stage.addEventListener('pointerdown', startBoxSelect, { signal })
  stage.addEventListener('pointermove', onBoxMove, { signal })
  stage.addEventListener('pointerup', endBoxSelect, { signal })
  stage.addEventListener(
    'pointercancel',
    (e) => {
      if (e.pointerId === boxSelect?.pointerId) cancelBoxSelect()
    },
    { signal },
  )
  // On window, so the arrow keys and undo also work from the buttons below the board.
  window.addEventListener('keydown', onKeyDown, { signal })

  // Cell size depends on the stage size, so redraw (without animating) on resize.
  const resize = new ResizeObserver(() => render(false))
  resize.observe(stage)
  render(false)

  return {
    move,
    undo,
    restart,
    destroy() {
      listeners.abort()
      resize.disconnect()
      stage.replaceChildren()
    },
  }
}
