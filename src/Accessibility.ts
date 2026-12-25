import { DOMCacheGetOrSet } from './Cache/DOM'
import { labelText } from './i18n'

export const makeKeyboardClickable = (element: HTMLElement) => {
  element.setAttribute('role', 'button')
  element.tabIndex = 0
  element.addEventListener('keydown', (event) => {
    if (event.target !== element || (event.key !== 'Enter' && event.key !== ' ')) {
      return
    }

    event.preventDefault()
    element.click()
  })
}

type Dialog = {
  container: HTMLElement
  opener: HTMLElement | null
  initialFocus: HTMLElement
}

const dialogs: Dialog[] = []
const inertBackground = new Set<HTMLElement>()

export const activeDialog = () => dialogs.at(-1)?.container

const updateBackground = () => {
  for (const element of inertBackground) {
    element.inert = false
  }
  inertBackground.clear()
  let child = activeDialog()
  while (child?.parentElement && child !== document.body) {
    for (const sibling of child.parentElement.children) {
      if (
        sibling !== child && sibling instanceof HTMLElement && !sibling.inert
        && sibling.id !== 'screenReaderStatus' && sibling.tagName !== 'SCRIPT'
      ) {
        sibling.inert = true
        inertBackground.add(sibling)
      }
    }
    child = child.parentElement
  }
}

const keepFocusInside = (event: KeyboardEvent) => {
  const container = activeDialog()
  if (event.key !== 'Tab' || !container || event.defaultPrevented) return

  const controls = Array.from(
    container.querySelectorAll<HTMLElement>('button, input, textarea, a[href], iframe, [tabindex]')
  ).filter((element) =>
    element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]')
    && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible'
  )
  const first = controls[0]
  const last = controls.at(-1)
  if (
    !controls.includes(document.activeElement as HTMLElement)
    || document.activeElement === (event.shiftKey ? first : last)
  ) {
    event.preventDefault()
    ;(event.shiftKey ? last : first)?.focus()
  }
}

export const openDialog = (
  container: HTMLElement,
  initialFocus: HTMLElement = container,
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
) => {
  if (dialogs.some((dialog) => dialog.container === container)) return
  const dialog = { container, initialFocus, opener }
  if (container.id === 'offlineContainer' && dialogs.length > 0) {
    dialogs.unshift(dialog)
    return
  }
  dialogs.push(dialog)
  if (dialogs.length === 1) document.addEventListener('keydown', keepFocusInside, true)
  updateBackground()
  initialFocus.focus({ preventScroll: true })
}

export const closeDialog = (container: HTMLElement, returnTo?: HTMLElement) => {
  const index = dialogs.findIndex((dialog) => dialog.container === container)
  if (index < 0) return
  const [dialog] = dialogs.splice(index, 1)
  if (index < dialogs.length) return

  if (!dialogs.length) document.removeEventListener('keydown', keepFocusInside, true)
  updateBackground()
  const parent = dialogs.at(-1)
  const target = returnTo ?? dialog.opener
  if (target?.isConnected && (!parent || parent.container.contains(target))) {
    target.focus({ preventScroll: true })
  }
  if (parent && !parent.container.contains(document.activeElement)) {
    parent.initialFocus.focus({ preventScroll: true })
  }
}

export const announce = (html: string) => {
  DOMCacheGetOrSet(activeDialog()?.id === 'modal' ? 'modalStatus' : 'screenReaderStatus').textContent = labelText(html)
}

const gridKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'])

export const enableUpgradeGrid = (grid: HTMLElement) => {
  grid.setAttribute('role', grid instanceof HTMLTableElement ? 'grid' : 'group')
  grid.setAttribute('aria-describedby', 'upgradeGridHelp')
  const buttons = Array.from(grid.querySelectorAll('button'))
  grid.addEventListener('focusin', (event) => {
    for (const button of buttons) {
      button.tabIndex = button === event.target ? 0 : -1
    }
  })
  grid.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && grid.contains(event.relatedTarget)) return
    for (const button of buttons) button.tabIndex = 0
  })
  grid.addEventListener('keydown', (event) => {
    if (!gridKeys.has(event.key) || !(event.target instanceof HTMLButtonElement)) return
    event.preventDefault()
    event.stopPropagation()
    const visible = buttons.filter((button) =>
      !button.disabled && button.getClientRects().length > 0 && getComputedStyle(button).visibility === 'visible'
    )
    const index = visible.indexOf(event.target)
    if (index < 0) return
    if (event.key === 'Home' || event.key === 'End') {
      visible.at(event.key === 'Home' ? 0 : -1)?.focus()
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      visible[index + (event.key === 'ArrowLeft' ? -1 : 1)]?.focus()
    } else {
      const origin = event.target.getBoundingClientRect()
      const direction = event.key === 'ArrowUp' ? -1 : 1
      let next: HTMLButtonElement | undefined
      let distance = Infinity
      let offset = Infinity
      for (const button of visible) {
        const rect = button.getBoundingClientRect()
        const dy = (rect.top - origin.top) * direction
        const dx = Math.abs(rect.left - origin.left)
        if (dy > origin.height / 2 && (dy < distance || (dy === distance && dx < offset))) {
          next = button
          distance = dy
          offset = dx
        }
      }
      next?.focus()
    }
  })
}
