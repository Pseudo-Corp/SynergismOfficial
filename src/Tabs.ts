import i18next from 'i18next'
import { activeDialog, announce } from './Accessibility'
import { DOMCacheGetOrSet, DOMCacheHas } from './Cache/DOM'
import { isAscensionTabUnlocked, isCorruptionUnlocked } from './Corruptions'
import { storageGetItem, storageRemoveItem, storageSetItem } from './events/storage-events'
import { hasUnreadMessages } from './Messages'
import { initializeCart } from './purchases/CartTab'
import { getGQUpgradeEffect } from './singularity'
import { player } from './Synergism'
import {
  setActiveSettingScreen,
  toggleAchievementScreen,
  toggleAntsSubtab,
  toggleBuildingScreen,
  toggleChallengesScreen,
  toggleCubeSubTab,
  toggleRuneScreen,
  toggleShopSubTab,
  toggleSingularityScreen
} from './Toggles'
import { CloseModal, createFitties, revealStuff, showCorruptionSubtab } from './UpdateHTML'
import {
  visualUpdateAchievements,
  visualUpdateAnts,
  visualUpdateBuildings,
  visualUpdateChallenges,
  visualUpdateCorruptions,
  visualUpdateCubes,
  visualUpdateEvent,
  visualUpdatePurchase,
  visualUpdateResearch,
  visualUpdateRunes,
  visualUpdateSettings,
  visualUpdateShop,
  visualUpdateSingularity,
  visualUpdateUpgrades
} from './UpdateVisuals'
import { assert, isMobile, limitRange, memoize } from './Utility'
import { Globals as G } from './Variables'

export enum Tabs {
  Buildings = 0,
  Upgrades = 1,
  Achievements = 2,
  Runes = 3,
  Challenges = 4,
  Research = 5,
  AntHill = 6,
  WowCubes = 7,
  Ascensions = 8,
  Singularity = 9,
  Settings = 10,
  Shop = 11,
  Event = 12,
  Purchase = 13
}

/**
 * If step is provided, move the page back/forward {step} pages.
 * If page is provided, change the subtab to {page}
 */
type SubTabSwitchOptions = { step: number; page?: undefined } | { page: number; step?: undefined }

interface TabInfo {
  panelID: string
  /* Runs once when the tab is initially switched to */
  tabSwitcher?: (id: string) => void
  /* Runs once per tick */
  visualUpdater: () => void
  subtabIndex: number
  subTabList: {
    subTabID: string
    unlocked: () => boolean
    buttonID: string
  }[]
}

const tabScrollPositions = new Map<Tabs, Map<number, number>>()

const getMainElement = () => document.querySelector<HTMLElement>('main')

const saveTabScrollPosition = (tab: Tabs, subtab: number) => {
  if (!isMobile) {
    return
  }

  const subtabScrollPositions = tabScrollPositions.get(tab) ?? new Map<number, number>()
  subtabScrollPositions.set(subtab, getMainElement()?.scrollTop ?? 0)
  tabScrollPositions.set(tab, subtabScrollPositions)
}

const restoreTabScrollPosition = (tab: Tabs, subtab: number) => {
  if (isMobile) {
    getMainElement()?.scrollTo({ top: tabScrollPositions.get(tab)?.get(subtab) ?? 0, left: 0 })
  } else {
    getMainElement()?.scrollTo({ top: 0, left: 0 })
  }
}

const tabInfo: Record<Tabs, TabInfo> = {
  [Tabs.Settings]: {
    panelID: 'settings',
    tabSwitcher: setActiveSettingScreen,
    visualUpdater: () => visualUpdateSettings(),
    subtabIndex: 0,
    subTabList: [
      { subTabID: 'settingsubtab', unlocked: () => true, buttonID: 'switchSettingSubTab1' },
      { subTabID: 'languagesubtab', unlocked: () => true, buttonID: 'switchSettingSubTab2' },
      { subTabID: 'creditssubtab', unlocked: () => true, buttonID: 'switchSettingSubTab3' },
      { subTabID: 'statisticsSubTab', unlocked: () => true, buttonID: 'switchSettingSubTab4' },
      {
        subTabID: 'resetHistorySubTab',
        unlocked: () => player.unlocks.prestige,
        buttonID: 'switchSettingSubTab5'
      },
      {
        subTabID: 'ascendHistorySubTab',
        unlocked: () => player.ascensionCount > 0,
        buttonID: 'switchSettingSubTab6'
      },
      {
        subTabID: 'singularityHistorySubTab',
        unlocked: () => player.highestSingularityCount > 0,
        buttonID: 'switchSettingSubTab7'
      },
      { subTabID: 'hotkeys', unlocked: () => true, buttonID: 'switchSettingSubTab8' },
      { subTabID: 'accountSubTab', unlocked: () => true, buttonID: 'switchSettingSubTab9' },
      {
        subTabID: 'messagesSubTab',
        unlocked: hasUnreadMessages,
        buttonID: 'switchSettingSubTab10'
      }
    ]
  },
  [Tabs.Shop]: {
    panelID: 'shop',
    tabSwitcher: toggleShopSubTab,
    visualUpdater: () => visualUpdateShop(),
    subtabIndex: 0,
    subTabList: [
      { subTabID: '1', unlocked: () => true, buttonID: 'switchShopSubTab1' },
      { subTabID: '2', unlocked: () => true, buttonID: 'switchShopSubTab2' }
    ]
  },
  [Tabs.Buildings]: {
    panelID: 'buildings',
    tabSwitcher: toggleBuildingScreen,
    visualUpdater: () => visualUpdateBuildings(),
    subtabIndex: 0,
    subTabList: [
      { subTabID: 'coin', unlocked: () => true, buttonID: 'switchToCoinBuilding' },
      {
        subTabID: 'diamond',
        unlocked: () => player.unlocks.prestige,
        buttonID: 'switchToDiamondBuilding'
      },
      {
        subTabID: 'mythos',
        unlocked: () => player.unlocks.transcend,
        buttonID: 'switchToMythosBuilding'
      },
      {
        subTabID: 'particle',
        unlocked: () => player.unlocks.reincarnate,
        buttonID: 'switchToParticleBuilding'
      },
      {
        subTabID: 'tesseract',
        unlocked: () => player.ascensionCount > 0,
        buttonID: 'switchToTesseractBuilding'
      }
    ]
  },
  [Tabs.Upgrades]: {
    panelID: 'upgrades',
    visualUpdater: () => visualUpdateUpgrades(),
    subTabList: [],
    subtabIndex: 0
  },
  [Tabs.Achievements]: {
    panelID: 'statistics',
    tabSwitcher: toggleAchievementScreen,
    visualUpdater: () => visualUpdateAchievements(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: '1',
        unlocked: () => true,
        buttonID: 'toggleAchievementSubTab1'
      },
      {
        subTabID: '2',
        unlocked: () => true,
        buttonID: 'toggleAchievementSubTab2'
      }
    ]
  },
  [Tabs.Runes]: {
    panelID: 'runes',
    tabSwitcher: toggleRuneScreen,
    visualUpdater: () => visualUpdateRunes(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: '1',
        unlocked: () => player.unlocks.prestige,
        buttonID: 'toggleRuneSubTab1'
      },
      {
        subTabID: '2',
        unlocked: () => player.unlocks.talismans,
        buttonID: 'toggleRuneSubTab2'
      },
      {
        subTabID: '3',
        unlocked: () => player.unlocks.blessings,
        buttonID: 'toggleRuneSubTab3'
      }
    ]
  },
  [Tabs.Challenges]: {
    panelID: 'challenges',
    tabSwitcher: toggleChallengesScreen,
    visualUpdater: () => visualUpdateChallenges(),
    subtabIndex: 0,
    subTabList: [
      { subTabID: '1', unlocked: () => true, buttonID: 'toggleChallengesSubTab1' },
      {
        subTabID: '2',
        unlocked: () => player.highestSingularityCount >= 25,
        buttonID: 'toggleChallengesSubTab2'
      }
    ]
  },
  [Tabs.Research]: {
    panelID: 'research',
    visualUpdater: () => visualUpdateResearch(),
    subTabList: [],
    subtabIndex: 0
  },
  [Tabs.AntHill]: {
    panelID: 'ants',
    tabSwitcher: toggleAntsSubtab,
    visualUpdater: () => visualUpdateAnts(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: '1',
        unlocked: () => true,
        buttonID: 'toggleAntSubtab1'
      },
      {
        subTabID: '2',
        unlocked: () => true,
        buttonID: 'toggleAntSubtab2'
      },
      {
        subTabID: '3',
        unlocked: () => player.ants.antSacrificeCount > 0,
        buttonID: 'toggleAntSubtab3'
      }
    ]
  },
  [Tabs.WowCubes]: {
    panelID: 'cubes',
    tabSwitcher: toggleCubeSubTab,
    visualUpdater: () => visualUpdateCubes(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: '1',
        unlocked: () => player.unlocks.ascensions,
        buttonID: 'switchCubeSubTab1'
      },
      {
        subTabID: '2',
        unlocked: () => player.unlocks.tesseracts,
        buttonID: 'switchCubeSubTab2'
      },
      {
        subTabID: '3',
        unlocked: () => player.unlocks.hypercubes,
        buttonID: 'switchCubeSubTab3'
      },
      {
        subTabID: '4',
        unlocked: () => player.unlocks.platonics,
        buttonID: 'switchCubeSubTab4'
      },
      {
        subTabID: '5',
        unlocked: () => player.unlocks.ascensions,
        buttonID: 'switchCubeSubTab5'
      },
      {
        subTabID: '6',
        unlocked: () => player.unlocks.platonics,
        buttonID: 'switchCubeSubTab6'
      },
      {
        subTabID: '7',
        unlocked: () => player.unlocks.hepteracts,
        buttonID: 'switchCubeSubTab7'
      }
    ]
  },
  [Tabs.Ascensions]: {
    panelID: 'traits',
    // Circular import... yay
    tabSwitcher: (subTabID) => showCorruptionSubtab(subTabID),
    visualUpdater: () => visualUpdateCorruptions(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: 'stats',
        unlocked: () => isCorruptionUnlocked(),
        buttonID: 'corrStatsBtn'
      },
      {
        subTabID: 'tokens',
        unlocked: () => isCorruptionUnlocked(),
        buttonID: 'corrTokensBtn'
      },
      {
        subTabID: 'autoAscend',
        unlocked: () => true,
        buttonID: 'corrAutoAscendBtn'
      }
    ]
  },
  [Tabs.Singularity]: {
    panelID: 'singularity',
    tabSwitcher: toggleSingularityScreen,
    visualUpdater: () => visualUpdateSingularity(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: '1',
        unlocked: () => player.highestSingularityCount > 0,
        buttonID: 'toggleSingularitySubTab1'
      },
      {
        subTabID: '2',
        unlocked: () => player.highestSingularityCount > 0,
        buttonID: 'toggleSingularitySubTab2'
      },
      {
        subTabID: '3',
        unlocked: () => player.highestSingularityCount > 0,
        buttonID: 'toggleSingularitySubTab3'
      },
      {
        subTabID: '4',
        unlocked: () => getGQUpgradeEffect('octeractUnlock', 'unlocked'),
        buttonID: 'toggleSingularitySubTab4'
      },
      {
        subTabID: '5',
        unlocked: () => player.highestSingularityCount >= 25,
        buttonID: 'toggleSingularitySubTab5'
      },
      {
        subTabID: '6',
        unlocked: () => player.singularityChallenges.taxmanLastStand.completions > 0,
        buttonID: 'toggleSingularitySubTab6'
      }
    ]
  },
  [Tabs.Event]: {
    panelID: 'event',
    visualUpdater: () => visualUpdateEvent(),
    subTabList: [],
    subtabIndex: 0
  },
  [Tabs.Purchase]: {
    panelID: 'pseudoCoins',
    tabSwitcher: () => initializeCart(),
    visualUpdater: () => visualUpdatePurchase(),
    subtabIndex: 0,
    subTabList: [
      {
        subTabID: 'productContainer',
        unlocked: () => true,
        buttonID: 'cartSubTab1'
      },
      {
        subTabID: 'subscriptionContainer',
        unlocked: () => true,
        buttonID: 'cartSubTab2'
      },
      {
        subTabID: 'upgradesContainer',
        unlocked: () => true,
        buttonID: 'cartSubTab3'
      },
      {
        subTabID: 'consumablesSection',
        unlocked: () => true,
        buttonID: 'cartSubTab4'
      },
      {
        subTabID: 'cartContainer',
        unlocked: () => PLATFORM !== 'mobile',
        buttonID: 'cartSubTab5'
      }
    ]
  }
}

const TAB_ORDER_KEY = 'synergism-tab-order'
const TAB_HIDDEN_KEY = 'synergism-hidden-tabs'
const TAB_EDIT_HOLD_MS = 650
const TAB_HOLD_CANCEL_DISTANCE_PX = 8

class TabRow extends HTMLDivElement {
  #list: $Tab[] = []
  #currentTab!: $Tab
  #isEditing = false
  #holdTimer: number | undefined
  #activePointerId: number | null = null
  #pointerDownTab: $Tab | null = null
  #draggedTab: $Tab | null = null
  #editDoneButton: HTMLButtonElement | null = null
  #editOpener: HTMLElement | null = null
  #openedMenu = false
  #pointerStartX = 0
  #pointerStartY = 0

  constructor () {
    super()

    this.id = 'tabrow'
    this.addEventListener('keydown', (event) => {
      if (!this.#isEditing) return
      if (event.key === 'Escape') {
        event.preventDefault()
        this.#exitEditMode()
        return
      }
      const tab = this.#getTabFromEventTarget(event.target)
      if (!tab?.canMove() || !event.key.startsWith('Arrow')) return
      event.preventDefault()
      event.stopPropagation()
      const tabs = this.#list.filter((item) => item.getClientRects().length > 0)
      const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
      const nextIndex = tabs.indexOf(tab) + step
      const other = tabs[nextIndex]
      if (!other) return
      this.#moveTabBefore(tab, step < 0 ? other : this.#getNextVisibleTab(other))
      tab.focus()
      announce(i18next.t('tabs.position', { position: nextIndex + 1, total: tabs.length }))
    })
    this.style.cssText = `
      text-align: center;
      width: 100%;
      list-style: none;
      margin: 0;
      margin-inline: unset;
      margin-block: unset;
      padding-inline: unset;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0 5px;
    `
  }

  getSubs () {
    return this.#list
  }

  appendButton (...elements: $Tab[]) {
    for (const element of elements) {
      this.#list.push(element)
      this.appendChild(element)
    }

    this.#restoreOrder()
    this.#restoreHidden()
    this.#currentTab = this.#list[0]
    this.#createDrag()
  }

  getCurrentTab (): $Tab {
    return this.#currentTab
  }

  setNextTab () {
    const index = this.#list.indexOf(this.#currentTab)

    this.#currentTab = this.#list[index + 1] ?? this.#list[0]
    return this.#currentTab
  }

  setPreviousTab () {
    const index = this.#list.indexOf(this.#currentTab)

    this.#currentTab = this.#list[index - 1] ?? this.#list[this.#list.length - 1]
    return this.#currentTab
  }

  getNextTab (tab = this.#currentTab) {
    const index = this.#list.indexOf(tab)

    return this.#list[index + 1] ?? this.#list[0]
  }

  getPreviousTab (tab = this.#currentTab) {
    const index = this.#list.indexOf(tab)

    return this.#list[index - 1] ?? this.#list[this.#list.length - 1]
  }

  reappend () {
    this.#exitEditMode()
    this.replaceChildren()

    for (const item of this.#list) {
      this.appendChild(item)
    }

    this.#list.forEach((el) => el.resetHidden())
    storageRemoveItem(TAB_HIDDEN_KEY)
  }

  isEditing () {
    return this.#isEditing
  }

  toggleTabHidden (tab: $Tab) {
    if (!tab.canBeRemoved()) {
      return
    }

    tab.toggleHidden()
    tab.classList.remove('tab-being-dragged')
  }

  #saveOrder () {
    storageSetItem(TAB_ORDER_KEY, JSON.stringify(this.#list.map((tab) => tab.id)))
  }

  #restoreOrder () {
    const saved = storageGetItem(TAB_ORDER_KEY)
    if (!saved) return

    try {
      const order: string[] = JSON.parse(saved)
      const tabMap = new Map(this.#list.map((tab) => [tab.id, tab]))

      const sorted: $Tab[] = []
      for (const id of order) {
        const tab = tabMap.get(id)
        if (tab) {
          sorted.push(tab)
          tabMap.delete(id)
        }
      }

      // Append any new tabs not in saved order
      for (const tab of tabMap.values()) {
        sorted.push(tab)
      }

      this.#list = sorted
      this.replaceChildren(...this.#list)
    } catch {
      // Corrupted data — ignore
    }
  }

  #restoreHidden () {
    const saved = storageGetItem(TAB_HIDDEN_KEY)
    if (!saved) return

    try {
      const hidden = new Set<string>(JSON.parse(saved))
      for (const tab of this.#list) {
        if (tab.canBeRemoved() && hidden.has(tab.id)) {
          tab.toggleHidden()
          tab.remove()
        }
      }
    } catch {}
  }

  #createDrag = memoize(() => {
    this.addEventListener('pointerdown', (event) => this.#handlePointerDown(event))
    this.addEventListener('pointermove', (event) => this.#handlePointerMove(event))
    this.addEventListener('pointerup', (event) => this.#handlePointerUp(event))
    this.addEventListener('pointercancel', (event) => this.#handlePointerUp(event))
    this.addEventListener('pointerleave', (event) => this.#handlePointerLeave(event))
  })

  #handlePointerDown (event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) {
      return
    }

    const tab = this.#getTabFromEventTarget(event.target)
    if (
      tab === null
      || !tab.canMove()
      || (this.#isEditing ? !tab.isProgressionUnlocked() : !tab.isUnlocked())
    ) {
      return
    }

    if (this.#isEditing) {
      if (!tab.isCloseButtonHit(event)) {
        this.#beginDrag(tab, event.pointerId)
      }

      return
    }

    this.#clearHoldTimer()
    this.#activePointerId = event.pointerId
    this.#pointerDownTab = tab
    this.#pointerStartX = event.clientX
    this.#pointerStartY = event.clientY
    this.#holdTimer = window.setTimeout(() => {
      this.#holdTimer = undefined
      this.#enterEditMode()

      if (this.#pointerDownTab !== null && this.#activePointerId !== null) {
        this.#beginDrag(this.#pointerDownTab, this.#activePointerId)
      }
    }, TAB_EDIT_HOLD_MS)
  }

  #handlePointerMove (event: PointerEvent) {
    if (this.#activePointerId !== event.pointerId) {
      return
    }

    const distanceX = event.clientX - this.#pointerStartX
    const distanceY = event.clientY - this.#pointerStartY
    const movedBeyondHoldDistance = Math.hypot(distanceX, distanceY) > TAB_HOLD_CANCEL_DISTANCE_PX

    if (!this.#isEditing) {
      if (movedBeyondHoldDistance) {
        this.#clearHoldTimer()
      }

      return
    }

    if (this.#draggedTab === null) {
      return
    }

    event.preventDefault()
    this.#moveDraggedTabToPointer(event.clientX, event.clientY)
  }

  #handlePointerUp (event: PointerEvent) {
    if (this.#activePointerId !== event.pointerId) {
      return
    }

    this.#clearHoldTimer()

    if (this.#draggedTab !== null) {
      this.#draggedTab.classList.remove('tab-being-dragged')
      this.#draggedTab = null
    }

    this.#releasePointerCapture(event.pointerId)
    this.#activePointerId = null
    this.#pointerDownTab = null
  }

  #handlePointerLeave (event: PointerEvent) {
    if (this.#isEditing || this.#draggedTab !== null || this.#activePointerId !== event.pointerId) {
      return
    }

    this.#clearHoldTimer()
    this.#activePointerId = null
    this.#pointerDownTab = null
  }

  #releasePointerCapture (pointerId: number) {
    if (this.hasPointerCapture(pointerId)) {
      this.releasePointerCapture(pointerId)
    }
  }

  editFromSettings (opener: HTMLElement) {
    this.#editOpener = opener
    if (mobileMenuToggle.offsetWidth && !navbar?.classList.contains('menu-open')) {
      toggleMobileMenu()
      this.#openedMenu = true
    }
    this.#enterEditMode()
    this.#currentTab.focus()
  }

  #enterEditMode () {
    if (this.#isEditing) {
      return
    }

    this.#isEditing = true
    this.classList.add('tab-edit-mode')
    this.replaceChildren(...this.#list)
    for (const tab of this.#list) {
      tab.setAttribute('aria-describedby', tab.canBeRemoved() ? 'tabEditHelp' : 'tabMoveHelp')
      tab.showCloseButton()
    }

    this.#showEditDoneButton()
  }

  #showEditDoneButton () {
    const button = document.createElement('button')
    button.type = 'button'
    button.id = 'tabEditDone'
    button.setAttribute('i18n', 'tabs.doneEditing')
    button.textContent = i18next.t('tabs.doneEditing')
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      this.#exitEditMode()
    })

    this.#editDoneButton = button
    this.appendChild(button)
  }

  #exitEditMode () {
    if (!this.#isEditing) {
      return
    }

    this.#isEditing = false
    this.classList.remove('tab-edit-mode')
    this.#editDoneButton?.remove()
    this.#editDoneButton = null
    this.#clearHoldTimer()

    if (this.#draggedTab !== null) {
      this.#draggedTab.classList.remove('tab-being-dragged')
      this.#draggedTab = null
    }

    for (const tab of this.#list) {
      tab.removeAttribute('aria-describedby')
      tab.removeAttribute('aria-grabbed')
      tab.hideCloseButton()

      if (tab.isHidden()) {
        tab.remove()
      }
    }

    const hidden: string[] = []
    for (const tab of this.#list) {
      if (tab.isHidden()) hidden.push(tab.id)
    }
    storageSetItem(TAB_HIDDEN_KEY, JSON.stringify(hidden))

    if (this.#currentTab.isHidden()) {
      const nextTab = this.#getNextUnlockedTab(this.#currentTab)
      if (nextTab !== null) {
        changeTab(nextTab.getType())
      }
    }

    if (this.#activePointerId !== null) {
      this.#releasePointerCapture(this.#activePointerId)
    }

    this.#activePointerId = null
    this.#pointerDownTab = null
    if (this.#editOpener) {
      if (this.#openedMenu && navbar?.classList.contains('menu-open')) toggleMobileMenu()
      this.#openedMenu = false
      this.#editOpener.focus()
      this.#editOpener = null
    }
  }

  #beginDrag (tab: $Tab, pointerId: number) {
    this.#draggedTab = tab
    this.#activePointerId = pointerId
    tab.classList.add('tab-being-dragged')
    tab.setAttribute('aria-grabbed', 'true')
    this.setPointerCapture(pointerId)
  }

  #moveDraggedTabToPointer (x: number, y: number) {
    assert(this.#draggedTab !== null)

    const target = this.#getTabFromPoint(x, y)
    if (target === null || target === this.#draggedTab) {
      return
    }

    const targetRect = target.getBoundingClientRect()
    const isColumn = getComputedStyle(this).flexDirection === 'column'
    const insertBeforeTarget = isColumn
      ? y < targetRect.top + targetRect.height / 2
      : x < targetRect.left + targetRect.width / 2
    const referenceTab = insertBeforeTarget ? target : this.#getNextVisibleTab(target)

    this.#moveTabBefore(this.#draggedTab, referenceTab)
  }

  #moveTabBefore (tab: $Tab, referenceTab: $Tab | null) {
    if (tab === referenceTab) {
      return
    }

    this.insertBefore(tab, referenceTab)

    // Keep the Done button at the end of the row while editing
    if (this.#editDoneButton !== null) {
      this.appendChild(this.#editDoneButton)
    }

    const tabs = this.#list.filter((item) => item !== tab)
    const referenceIndex = referenceTab === null ? tabs.length : tabs.indexOf(referenceTab)
    tabs.splice(referenceIndex === -1 ? tabs.length : referenceIndex, 0, tab)
    this.#list = tabs
    this.#saveOrder()
  }

  #clearHoldTimer () {
    if (this.#holdTimer === undefined) {
      return
    }

    window.clearTimeout(this.#holdTimer)
    this.#holdTimer = undefined
  }

  #getTabFromEventTarget (target: EventTarget | null) {
    if (!(target instanceof Element)) {
      return null
    }

    const tab = target.closest('#tabrow > button')
    return tab instanceof $Tab ? tab : null
  }

  #getTabFromPoint (x: number, y: number) {
    return this.#getTabFromEventTarget(document.elementFromPoint(x, y))
  }

  #getNextVisibleTab (tab: $Tab) {
    const nextSibling = tab.nextElementSibling
    return nextSibling instanceof $Tab ? nextSibling : null
  }

  #getNextUnlockedTab (tab: $Tab) {
    let nextTab = this.getNextTab(tab)

    for (let searched = 0; searched < this.#list.length; searched++) {
      if (nextTab.isUnlocked()) {
        return nextTab
      }

      nextTab = this.getNextTab(nextTab)
    }

    return null
  }
}

interface kSubTabOptionsBag {
  id: string
  class?: string
  i18n: string
  mobileIcon: string
  borderColor?: string
  activeColor: string
  activeTextColor?: string
}

class $Tab extends HTMLButtonElement {
  #unlocked = () => true
  #type!: Tabs
  #activeColor: string
  #activeTextColor?: string
  #removeable = false
  #moveable = false
  #hidden = false

  constructor (options: kSubTabOptionsBag) {
    super()

    this.#activeColor = options.activeColor
    this.#activeTextColor = options.activeTextColor
    this.id = options.id
    if (options.class) {
      this.classList.add(options.class)
    }

    if (isMobile) {
      this.classList.add('mobileTabIconButton')
      this.dataset.i18n = options.i18n
      this.setAttribute('i18n-aria-label', options.i18n)
      const icon = document.createElement('img')
      icon.classList.add('mobileTabIcon')
      icon.setAttribute('i18n-aria-label', options.i18n)
      icon.src = `Pictures/Tab Icons/Tabs/${options.mobileIcon}`
      icon.loading = 'lazy'
      icon.width = 32
      icon.height = 32
      icon.draggable = false
      this.appendChild(icon)
    } else {
      this.setAttribute('i18n', options.i18n)
    }

    if (options.borderColor) {
      this.style.borderColor = options.borderColor
    }

    this.addEventListener('click', (event) => {
      if (tabRow.isEditing()) {
        event.preventDefault()
        event.stopPropagation()

        if (this.#removeable && (event.detail === 0 || this.isCloseButtonHit(event))) {
          tabRow.toggleTabHidden(this)
        }

        return
      }

      changeTab(this.#type)
    })
  }

  setUnlockedState (fn: () => boolean) {
    this.#unlocked = fn
    return this
  }

  isUnlocked () {
    return this.#unlocked() && !this.#hidden
  }

  isProgressionUnlocked () {
    return this.#unlocked()
  }

  setType (type: Tabs) {
    this.#type = type
    return this
  }

  getType () {
    return this.#type
  }

  setActive (active: boolean) {
    this.classList.toggle('active-tab', active)
    DOMCacheGetOrSet(tabInfo[this.#type].panelID).classList.toggle('active-tab', active)
    this.style.backgroundColor = active ? this.#activeColor : ''

    if (this.#activeTextColor !== undefined) {
      this.style.color = active ? this.#activeTextColor : ''
    }

    if (active) {
      this.setAttribute('aria-current', 'page')
      DOMCacheGetOrSet('tabBorder').style.backgroundColor = this.#activeColor
    } else {
      this.removeAttribute('aria-current')
    }
  }

  getSubTabs () {
    return tabInfo[this.#type]
  }

  makeDraggable () {
    this.#moveable = true
    this.classList.add('tabDraggable')
    return this
  }

  makeRemoveable () {
    this.#removeable = true
    this.classList.add('tabRemoveable')
    return this
  }

  canMove () {
    return this.#moveable
  }

  canBeRemoved () {
    return this.#removeable
  }

  toggleHidden () {
    this.#hidden = !this.#hidden
    this.classList.toggle('tab-hidden-in-edit-mode', this.#hidden)
    this.#updateCloseButtonState()
  }

  isHidden () {
    return this.#hidden
  }

  showCloseButton () {
    if (!this.#removeable || this.getElementsByClassName('tabCloseButton').length > 0) {
      return
    }

    const closeButton = document.createElement('span')
    closeButton.classList.add('tabCloseButton')
    closeButton.textContent = '×'
    closeButton.setAttribute('aria-hidden', 'true')
    this.appendChild(closeButton)
    this.#updateCloseButtonState()
  }

  hideCloseButton () {
    this.removeAttribute('aria-pressed')
    this.getElementsByClassName('tabCloseButton').item(0)?.remove()
  }

  isCloseButtonHit (event: MouseEvent | PointerEvent) {
    if (!this.#removeable) {
      return false
    }

    if (event.target instanceof Element && event.target.closest('.tabCloseButton') !== null) {
      return true
    }

    const rect = this.getBoundingClientRect()
    const hitboxSize = 24

    return event.clientX >= rect.right - hitboxSize && event.clientY <= rect.top + hitboxSize
  }

  resetHidden () {
    this.#hidden = false
    this.classList.remove('tab-hidden-in-edit-mode')
  }

  #updateCloseButtonState () {
    const closeButton = this.getElementsByClassName('tabCloseButton').item(0)
    if (!(closeButton instanceof HTMLElement)) {
      return
    }

    const translationKey = this.#hidden ? 'tabs.showTab' : 'tabs.hideTab'
    closeButton.textContent = this.#hidden ? '+' : '×'
    closeButton.classList.toggle('tabCloseButtonToggled', this.#hidden)
    this.setAttribute('aria-pressed', String(!this.#hidden))
    closeButton.title = i18next.t(translationKey)
  }
}

customElements.define('tab-row', TabRow, { extends: 'div' })
customElements.define('sub-tab', $Tab, { extends: 'button' })

export const tabRow = new TabRow()
document.getElementsByClassName('navbar').item(0)?.appendChild(tabRow)

tabRow.appendButton(
  new $Tab({
    id: 'buildingstab',
    i18n: 'tabs.main.buildings',
    mobileIcon: 'Buildings.png',
    activeColor: 'var(--orange-background-color)'
  })
    .setType(Tabs.Buildings)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    id: 'upgradestab',
    i18n: 'tabs.main.upgrades',
    mobileIcon: 'Upgrades.png',
    activeColor: 'var(--orange-background-color)'
  })
    .setType(Tabs.Upgrades)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    /* class: 'prestigeunlock', */
    id: 'achievementstab',
    i18n: 'tabs.main.achievements',
    mobileIcon: 'Achievements.png',
    activeColor: 'var(--white-background-color)',
    activeTextColor: 'black'
  })
    // .setUnlockedState(() => player.unlocks.prestige)
    .setType(Tabs.Achievements)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'prestigeunlock',
    id: 'runestab',
    i18n: 'tabs.main.runes',
    mobileIcon: 'Runes.png',
    activeColor: 'var(--cornflowerblue-background-color)'
  })
    .setUnlockedState(() => player.unlocks.prestige)
    .setType(Tabs.Runes)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'transcendunlock',
    id: 'challengetab',
    i18n: 'tabs.main.challenges',
    mobileIcon: 'Challenges.png',
    activeColor: 'var(--purple-background-color)'
  })
    .setUnlockedState(() => player.unlocks.transcend)
    .setType(Tabs.Challenges)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'reincarnationunlock',
    id: 'researchtab',
    i18n: 'tabs.main.research',
    mobileIcon: 'Research.png',
    activeColor: 'var(--green-background-color)'
  })
    .setUnlockedState(() => player.unlocks.reincarnate)
    .setType(Tabs.Research)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'chal8',
    id: 'anttab',
    i18n: 'tabs.main.antHill',
    mobileIcon: 'Anthill.png',
    activeColor: 'var(--brown-background-color)'
  })
    .setUnlockedState(() => player.unlocks.anthill)
    .setType(Tabs.AntHill)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'chal10',
    id: 'cubetab',
    i18n: 'tabs.main.wowCubes',
    mobileIcon: 'WowCubes.png',
    activeColor: 'var(--purple-background-color)'
  })
    .setUnlockedState(() => player.unlocks.ascensions)
    .setType(Tabs.WowCubes)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'ascensionTabUnlock',
    id: 'traitstab',
    i18n: 'tabs.main.ascensions',
    mobileIcon: 'Corruption.png',
    activeColor: 'var(--orange-background-color)'
  })
    .setUnlockedState(() => isAscensionTabUnlocked())
    .setType(Tabs.Ascensions)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'singularity',
    id: 'singularitytab',
    i18n: 'tabs.main.singularity',
    mobileIcon: 'Singularity.png',
    activeColor: 'var(--lightgoldenrodyellow-background-color)'
  })
    .setUnlockedState(() => player.highestSingularityCount > 0)
    .setType(Tabs.Singularity)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    id: 'settingstab',
    i18n: 'tabs.main.settings',
    mobileIcon: 'Settings.png',
    activeColor: 'var(--white-background-color)',
    activeTextColor: 'black'
  })
    .setType(Tabs.Settings)
    .makeDraggable(),
  new $Tab({
    class: 'reincarnationunlock',
    id: 'shoptab',
    i18n: 'tabs.main.shop',
    mobileIcon: 'Shop.png',
    activeColor: 'var(--cyan-background-color)'
  })
    .setUnlockedState(() => player.unlocks.reincarnate || player.highestSingularityCount > 0)
    .setType(Tabs.Shop)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    class: 'isEvent',
    id: 'eventtab',
    i18n: 'tabs.main.unsmith',
    mobileIcon: 'Events.png',
    activeColor: 'var(--limegreen-background-color)'
  })
    .setType(Tabs.Event)
    .makeDraggable()
    .makeRemoveable(),
  new $Tab({
    id: 'pseudoCoinstab',
    i18n: 'tabs.main.purchase',
    mobileIcon: 'PseudoCoins.png',
    activeColor: 'var(--orchid-background-color)'
  })
    .setType(Tabs.Purchase)
    .makeDraggable()
)

// Mobile menu toggle functionality
const mobileMenuToggle = DOMCacheGetOrSet('mobileMenuToggle')
const navbar = document.querySelector('.navbar')

const toggleMobileMenu = () => {
  const isOpen = navbar?.classList.toggle('menu-open')
  mobileMenuToggle.classList.toggle('menu-open', isOpen)
  mobileMenuToggle.setAttribute('aria-expanded', String(isOpen))
}

mobileMenuToggle.addEventListener('click', toggleMobileMenu)

DOMCacheGetOrSet('editTabs').addEventListener('click', () => {
  tabRow.editFromSettings(DOMCacheGetOrSet('editTabs'))
})

// Close mobile menu when a tab is clicked
tabRow.addEventListener('click', (e) => {
  const target = e.target instanceof Element ? e.target.closest('#tabrow > button') : null
  if (!isMobile && !tabRow.isEditing() && target !== null && navbar?.classList.contains('menu-open')) {
    toggleMobileMenu()
  }
})

/**
 * @param step 1 to go forward; -1 to go back
 * @param changeSubtab true to change the subtab, false to change the main tabs
 */
export const keyboardTabChange = (step: 1 | -1 = 1, changeSubtab = false) => {
  if (changeSubtab) {
    // When changing subtabs, use the current tab instead of calculating next/previous
    changeSubTab(tabRow.getCurrentTab().getType(), { step })
  } else {
    let tab = step === 1 ? tabRow.getNextTab() : tabRow.getPreviousTab()

    while (!tab?.isUnlocked()) {
      tab = step === 1 ? tabRow.getNextTab(tab) : tabRow.getPreviousTab(tab)
    }

    changeTab(tab.getType(), step)
  }
}

const switchSubTab = (tab: $Tab, { page, step }: SubTabSwitchOptions) => {
  const subTabs = tab.getSubTabs()

  if (!tab.isUnlocked() || subTabs.subTabList.length === 0) {
    return false
  }

  if (page !== undefined) {
    tabInfo[tab.getType()].subtabIndex = limitRange(page, 0, subTabs.subTabList.length - 1)
  } else {
    tabInfo[tab.getType()].subtabIndex = limitRange(
      tabInfo[tab.getType()].subtabIndex + step,
      0,
      subTabs.subTabList.length - 1
    )
  }

  let subTab = subTabs.subTabList[tabInfo[tab.getType()].subtabIndex]

  while (!subTab.unlocked()) {
    tabInfo[tab.getType()].subtabIndex = limitRange(
      tabInfo[tab.getType()].subtabIndex + (step ?? 1),
      0,
      subTabs.subTabList.length - 1
    )
    subTab = subTabs.subTabList[tabInfo[tab.getType()].subtabIndex]
  }

  for (const candidate of subTabs.subTabList) {
    const element = DOMCacheGetOrSet(candidate.buttonID)
    element.setAttribute('aria-current', `${candidate === subTab}`)

    if (candidate === subTab) {
      element.classList.add('active-subtab')
    } else {
      element.classList.remove('active-subtab')
    }
  }

  subTabs.tabSwitcher?.(subTab.subTabID)
  return true
}

export const changeTab = (tabs: Tabs, step?: number) => {
  saveTabScrollPosition(G.currentTab, tabInfo[G.currentTab].subtabIndex)

  if (step === 1) {
    tabRow.setNextTab()
  } else if (step === -1) {
    tabRow.setPreviousTab()
  } else {
    while (tabRow.getCurrentTab().getType() !== tabs) {
      tabRow.setNextTab()
    }
  }

  while (!tabRow.getCurrentTab().isUnlocked()) {
    if (step === 1 || step === undefined) {
      tabRow.setNextTab()
    } else {
      tabRow.setPreviousTab()
    }
  }

  G.currentTab = tabRow.getCurrentTab().getType()
  for (const tab of tabRow.getSubs()) {
    tab.setActive(tab === tabRow.getCurrentTab())
  }

  switchSubTab(tabRow.getCurrentTab(), { page: tabInfo[G.currentTab].subtabIndex })

  revealStuff()
  CloseModal()
  if (!activeDialog() && !document.querySelector(':focus-visible')) {
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  updateSubTabVisibility()
  createFitties()
  restoreTabScrollPosition(G.currentTab, tabInfo[G.currentTab].subtabIndex)

  if (PLATFORM === 'steam') {
    import('./steam/discord').then(({ setRichPresenceDiscord }) => {
      const i18n = tabRow.getCurrentTab().getAttribute('i18n')
      setRichPresenceDiscord({
        details: 'Playing Synergism',
        state: `Looking at ${i18next.t(i18n!)}...`,
        startTimestamp: new Date()
      })
    })
  }
}

export const updateSubTabVisibility = () => {
  const subTabList = tabInfo[G.currentTab].subTabList
  for (let i = 0; i < subTabList.length; i++) {
    const id = subTabList[i].buttonID
    if (DOMCacheHas(id)) {
      const button = DOMCacheGetOrSet(id)

      if (!subTabList[i].unlocked()) {
        button.classList.add('none')
      } else {
        button.classList.remove('none')
      }

      if (button.classList.contains('active-subtab')) {
        tabInfo[tabRow.getCurrentTab().getType()].subtabIndex = i
      }
    }
  }

  const { subtabIndex } = tabInfo[G.currentTab]
  if (subTabList.length > 0 && !subTabList[subtabIndex].unlocked()) {
    changeSubTab(G.currentTab, { page: subtabIndex })
  }
}

/**
 * Resets tab state with no side-effects
 */
export const resetAllSubTabs = (page = 0) => {
  for (const tab of Object.values(Tabs)) {
    if (typeof tab === 'number') {
      const subTabs = tabInfo[tab]

      if (subTabs.subTabList.length === 0) {
        subTabs.subtabIndex = 0
        continue
      }

      subTabs.subtabIndex = limitRange(page, 0, subTabs.subTabList.length - 1)
    }
  }
}

export const changeSubTab = (tabs: Tabs, options: SubTabSwitchOptions) => {
  let tab = tabRow.getCurrentTab()

  if (tab.getType() !== tabs) {
    changeTab(tabs)
    tab = tabRow.getCurrentTab()
  }

  const subTabs = tab.getSubTabs()

  if (!tab.isUnlocked() || subTabs.subTabList.length === 0) {
    return
  }

  const isActiveTab = G.currentTab === tabs
  if (isActiveTab) {
    saveTabScrollPosition(tab.getType(), subTabs.subtabIndex)
  }

  if (switchSubTab(tab, options) && isActiveTab) {
    restoreTabScrollPosition(tab.getType(), subTabs.subtabIndex)
  }

  CloseModal()
}

export const registerSubTabSwitches = memoize(() => {
  for (const tab of Object.values(Tabs)) {
    if (typeof tab !== 'number') {
      continue
    }

    for (const [page, subtab] of tabInfo[tab].subTabList.entries()) {
      DOMCacheGetOrSet(subtab.buttonID).addEventListener('click', () => changeSubTab(tab, { page }))
    }
  }
})

export function subTabsInMainTab (name: Tabs) {
  let tab = tabRow.getCurrentTab()

  while (tab.getType() !== name) {
    tab = tabRow.setNextTab()
  }

  return tab.getSubTabs().subTabList.length
}

export function getActiveSubTab () {
  return tabInfo[tabRow.getCurrentTab().getType()].subtabIndex
}

export function visualUpdate (name: Tabs) {
  return tabInfo[name].visualUpdater()
}
