import Decimal from 'break_infinity.js'
import i18next from 'i18next'
import {
  awardUngroupedAchievement,
  UngroupedAchievement,
  updateAllGroupedAchievementProgress,
  updateAllProgressiveAchievementProgress,
  updateAllUngroupedAchievementProgress
} from './Achievements'
import { DOMCacheGetOrSet } from './Cache/DOM'
import {
  type AutoChallengeStates,
  getChallengeConditions,
  NUM_ELIGIBLE_CHALLENGES,
  resetChallengeSweep
} from './Challenges'
import { corruptionStatsUpdate } from './Corruptions'
import { storageGetItem, storageSetItem } from './events/storage-events'
import { initializeMessages } from './Messages'
import { initializeOcteractUpgradeMap } from './Octeracts'
import { researchOrderByCost, roombaResearchEnabled, setResearchRoombaHighlight } from './Research'
import { applyChallengeInitialModifiers, reset } from './Reset'
import { blessingRuneTypes } from './RuneBlessings'
import { allRuneTypes, runes, type RuneType, updateAutoTargetToggle } from './Runes'
import { getShopUpgradeEffects } from './Shop'
import {
  updateSingularityElevator,
  updateSingularityElevatorVisibility,
  updateSingularityPenalties,
  updateSingularityPerks
} from './singularity'
import { format, player, resetCheck } from './Synergism'
import { subTabsInMainTab, Tabs } from './Tabs'
import { updateBuildingAutomationButtons } from './tabs/buildings'
import { updateTalismanInventory } from './Talismans'
import { settingSymbols } from './Themes'
import type { BuildingBuyAmount, BuildingSubtab, Player } from './types/Synergism'
import { Alert, challengeExit, Confirm, createFitties, Prompt, updateChallengeDisplay } from './UpdateHTML'
import { visualUpdateRunes } from './UpdateVisuals'
import { Globals as G } from './Variables'

export const buyAmountPlayerKeys = {
  coin: 'coinbuyamount',
  crystal: 'crystalbuyamount',
  mythos: 'mythosbuyamount',
  particle: 'particlebuyamount',
  tesseract: 'tesseractbuyamount',
  offering: 'offeringbuyamount',
  blessing: 'runeBlessingBuyAmount',
  spirit: 'runeSpiritBuyAmount'
} as const

export const buyAmountTypes = Object.keys(buyAmountPlayerKeys) as (keyof typeof buyAmountPlayerKeys)[]
const MONOSPACE_FONT_STORAGE_KEY = 'monospaceFont'

const applyMonospaceFont = (enabled: boolean) => {
  document.documentElement.dataset.monospaceFont = `${enabled}`
}

export const initializeMonospaceFont = (enabledByDefault: boolean) => {
  const storedSetting = storageGetItem(MONOSPACE_FONT_STORAGE_KEY)
  const enabled = storedSetting === null ? enabledByDefault : storedSetting === 'true'

  if (storedSetting === null) {
    storageSetItem(MONOSPACE_FONT_STORAGE_KEY, `${enabled}`)
  }

  applyMonospaceFont(enabled)
}

export const settingMonospaceFont = () => {
  const enabled = storageGetItem(MONOSPACE_FONT_STORAGE_KEY) === 'true'
  DOMCacheGetOrSet('monospaceFont').textContent = enabled
    ? i18next.t('settings.fonts.monospace')
    : i18next.t('settings.fonts.default')
}

export const toggleMonospaceFont = async () => {
  const confirmation = await Confirm(i18next.t('main.monospaceFontConfirm'))
  if (!confirmation) {
    return
  }

  const enabled = storageGetItem(MONOSPACE_FONT_STORAGE_KEY) !== 'true'
  storageSetItem(MONOSPACE_FONT_STORAGE_KEY, `${enabled}`)
  applyMonospaceFont(enabled)
  settingMonospaceFont()
}

export const toggleSettings = (toggle: HTMLElement) => {
  const toggleId = toggle.getAttribute('toggleId') ?? 1
  if (player.toggles[+toggleId]) {
    player.toggles[+toggleId] = false
  } else {
    player.toggles[+toggleId] = true
  }

  // eslint-disable-next-line no-shadow
  const format = toggle.getAttribute('format')

  if (format === '$' || format === '[$]') {
    const text = player.toggles[+toggleId] ? i18next.t('general.on') : i18next.t('general.off')
    toggle.textContent = format === '[$]' ? `[${text}]` : text
  } else if (format === 'Auto Catalyze: $') {
    const text = player.toggles[+toggleId] ? i18next.t('shop.autoCatalyzeOn') : i18next.t('shop.autoCatalyzeOff')
    toggle.textContent = text
  } else if (format === 'Hover-to-Buy [$]') {
    const text = player.toggles[+toggleId]
      ? i18next.t('researches.hoverToBuyOn')
      : i18next.t('researches.hoverToBuyOff')
    toggle.textContent = text
  } else if (format === 'Auto: $') {
    const text = player.toggles[+toggleId] ? i18next.t('general.autoOnColon') : i18next.t('general.autoOffColon')
    toggle.textContent = text
  } else if (format) {
    const finishedString = format.replace('$', player.toggles[+toggleId] ? 'ON' : 'OFF')
    toggle.textContent = finishedString
  } else {
    toggle.textContent = player.toggles[+toggleId]
      ? i18next.t('general.autoOnBracket')
      : i18next.t('general.autoOffBracket')
  }

  toggle.style.border = `2px solid ${player.toggles[+toggleId] ? 'var(--green-color)' : 'var(--red-color)'}`
  updateBuildingAutomationButtons()
}

export const toggleChallenges = (
  i: number,
  auto = false,
  leftAscensionChallenge = player.currentChallenge.ascension
) => {
  if (i <= NUM_ELIGIBLE_CHALLENGES && !auto && player.autoChallengeRunning) {
    toggleAutoChallengeRun()
    resetChallengeSweep()
  }

  if (i >= 0 && i <= 5) {
    reset('transcensionChallenge', false, 'enterChallenge')
    applyChallengeInitialModifiers('transcensionChallenge', i)
    if (i === 0) {
      challengeExit('transcension')
    } else {
      player.currentChallenge.transcension = i
    }
  }
  if (i >= 6 && i <= 10) {
    reset('reincarnationChallenge', false, 'enterChallenge')
    applyChallengeInitialModifiers('reincarnationChallenge', i)
    player.currentChallenge.reincarnation = i
  }
  if (
    // To be honest I don't want to touch this shit in fear of breaking everything
    (i >= 11 && i <= 15)
    && (i === 11
      ? player.unlocks.ascensions
      : player.highestchallengecompletions[i - 1] > 0)
    && ((!auto && !player.toggles[31]) || player.challengecompletions[10] > 0
      || (player.currentChallenge.transcension === 0 && player.currentChallenge.reincarnation === 0
        && player.currentChallenge.ascension === 0))
  ) {
    /* player.toggles[31] is the toggle for whether you want Ascensions to ask Confirmation
       We have to do the confirmation in this place because some players may want to avoid accidentally entering an Ascension Challenge
       even if they have a Challenge 10 completion, to avoid accidentally losing progress.
    */
    if (!auto && player.toggles[31]) {
      Confirm(i18next.t('main.ascendPrompt')).then((r) => {
        if (r) {
          return toggleChallenges(i, true, leftAscensionChallenge)
        }
      })
      return
    } else {
      if (player.currentChallenge.ascension === 15) {
        void resetCheck('ascensionChallenge', false, true, false)
      }
      reset('ascensionChallenge', false, 'enterChallenge', leftAscensionChallenge)
      applyChallengeInitialModifiers('ascensionChallenge', i)
      player.currentChallenge.ascension = i
      corruptionStatsUpdate()
    }
  }
  updateChallengeDisplay()
  getChallengeConditions()

  if (
    player.currentChallenge.transcension !== 0 && player.currentChallenge.reincarnation !== 0
    && player.currentChallenge.ascension !== 0
  ) {
    awardUngroupedAchievement(UngroupedAchievement.MetaChallenged)
  }
}

export const toggleBuyAmount = (quantity: BuildingBuyAmount, type: typeof buyAmountTypes[number]) => {
  player[buyAmountPlayerKeys[type]] = quantity
  DOMCacheGetOrSet(`${type}one`).style.backgroundColor = quantity === 1 ? 'var(--green-background-color)' : ''
  DOMCacheGetOrSet(`${type}max`).style.backgroundColor = quantity === 'max' ? 'var(--green-background-color)' : ''
}

export type upgradeAutos = 'coin' | 'prestige' | 'transcend' | 'generators' | 'reincarnate'

/**
 * Updates Auto Upgrade Border Colors if applicable, or updates the status of an upgrade toggle as optional.
 * @param toggle Targets a specific upgrade toggle if provided
 */
export const toggleShops = (toggle?: upgradeAutos) => {
  // toggle provided: we do not want to update every button
  if (toggle) {
    player.shoptoggles[toggle] = !player.shoptoggles[toggle]
    DOMCacheGetOrSet(`${toggle}AutoUpgrade`).style.borderColor = player.shoptoggles[toggle]
      ? 'var(--green-color)'
      : 'var(--red-color)'

    if (player.shoptoggles[toggle]) {
      DOMCacheGetOrSet(`${toggle}AutoUpgrade`).textContent = i18next.t('general.autoOnColon')
    } else {
      DOMCacheGetOrSet(`${toggle}AutoUpgrade`).textContent = i18next.t('general.autoOffColon')
    }
  } else {
    const keys = Object.keys(player.shoptoggles) as (keyof Player['shoptoggles'])[]
    for (const key of keys) {
      const color = player.shoptoggles[key] ? 'var(--green-color)' : 'var(--red-color)'

      if (player.shoptoggles[key]) {
        DOMCacheGetOrSet(`${key}AutoUpgrade`).textContent = i18next.t('general.autoOnColon')
      } else {
        DOMCacheGetOrSet(`${key}AutoUpgrade`).textContent = i18next.t('general.autoOffColon')
      }

      DOMCacheGetOrSet(`${key}AutoUpgrade`).style.borderColor = color
    }
  }
}

export enum AutoResetModes {
  amount = 0,
  time = 1
}

export enum AutoAscensionModes {
  amount = 0,
  percentage = 1
}

const autoResetTogglei18n: Record<AutoResetModes, () => string> = {
  [AutoResetModes.amount]: () => i18next.t('toggles.modeAmount'),
  [AutoResetModes.time]: () => i18next.t('toggles.modeTime')
}

const autoAscensionTogglei18n: Record<AutoAscensionModes, () => string> = {
  [AutoAscensionModes.amount]: () => i18next.t('toggles.modeAmount'),
  [AutoAscensionModes.percentage]: () => i18next.t('toggles.modePercentage')
}

const NUM_TOGGLE_MODES = 2

export const setAutoResetModeTexts = () => {
  DOMCacheGetOrSet('prestigeautotoggle').textContent = autoResetTogglei18n[player.resetToggleModes.prestige]()
  DOMCacheGetOrSet('transcendautotoggle').textContent = autoResetTogglei18n[player.resetToggleModes.transcend]()
  DOMCacheGetOrSet('reincarnateautotoggle').textContent = autoResetTogglei18n[player.resetToggleModes.reincarnation]()
  DOMCacheGetOrSet('tesseractautobuymode').textContent = autoAscensionTogglei18n[player.resetToggleModes.ascension]()
}

export const toggleAutoPrestigeMode = () => {
  const nextEnum = (player.resetToggleModes.prestige + 1) % NUM_TOGGLE_MODES
  player.resetToggleModes.prestige = nextEnum
  DOMCacheGetOrSet('prestigeautotoggle').textContent = autoResetTogglei18n[player.resetToggleModes.prestige]()
}

export const toggleAutoTranscendMode = () => {
  const nextEnum = (player.resetToggleModes.transcend + 1) % NUM_TOGGLE_MODES
  player.resetToggleModes.transcend = nextEnum
  DOMCacheGetOrSet('transcendautotoggle').textContent = autoResetTogglei18n[player.resetToggleModes.transcend]()
}

export const toggleAutoReincarnateMode = () => {
  const nextEnum = (player.resetToggleModes.reincarnation + 1) % NUM_TOGGLE_MODES
  player.resetToggleModes.reincarnation = nextEnum
  DOMCacheGetOrSet('reincarnateautotoggle').textContent = autoResetTogglei18n[player.resetToggleModes.reincarnation]()
}

export const toggleAutoAscensionMode = () => {
  const nextEnum = (player.resetToggleModes.ascension + 1) % NUM_TOGGLE_MODES
  player.resetToggleModes.ascension = nextEnum
  DOMCacheGetOrSet('tesseractautobuymode').textContent = autoAscensionTogglei18n[player.resetToggleModes.ascension]()
}

export const toggleautobuytesseract = () => {
  player.tesseractAutoBuyerToggle = !player.tesseractAutoBuyerToggle

  if (player.tesseractAutoBuyerToggle) {
    DOMCacheGetOrSet('tesseractautobuytoggle').textContent = i18next.t('runes.talismans.autoBuyOn')
    DOMCacheGetOrSet('tesseractautobuytoggle').style.border = '2px solid var(--green-color)'
  } else {
    DOMCacheGetOrSet('tesseractautobuytoggle').textContent = i18next.t('runes.talismans.autoBuyOff')
    DOMCacheGetOrSet('tesseractautobuytoggle').style.border = '2px solid var(--red-color)'
  }
}

export const toggleauto = () => {
  const toggles = document.querySelectorAll<HTMLElement>('.auto[toggleid]')
  for (const toggle of toggles) {
    // eslint-disable-next-line no-shadow
    const format = toggle.getAttribute('format')
    const toggleId = toggle.getAttribute('toggleId') ?? 1

    if (format === '$') {
      const text = player.toggles[+toggleId] ? i18next.t('general.on') : i18next.t('general.off')
      toggle.textContent = text
    } else if (format === 'Auto Catalyze: $') {
      const text = player.toggles[+toggleId] ? i18next.t('shop.autoCatalyzeOn') : i18next.t('shop.autoCatalyzeOff')
      toggle.textContent = text
    } else if (format === 'Hover-to-Buy [$]') {
      const text = player.toggles[+toggleId]
        ? i18next.t('researches.hoverToBuyOn')
        : i18next.t('researches.hoverToBuyOff')
      toggle.textContent = text
    } else if (format === 'Auto: $') {
      const text = player.toggles[+toggleId] ? i18next.t('general.autoOnColon') : i18next.t('general.autoOffColon')
      toggle.textContent = text
    } else if (format) {
      const finishedString = format.replace('$', player.toggles[+toggleId] ? 'ON' : 'OFF')
      toggle.textContent = finishedString
    } else {
      toggle.textContent = player.toggles[+toggleId]
        ? i18next.t('general.autoOnBracket')
        : i18next.t('general.autoOffBracket')
    }

    toggle.style.border = `2px solid ${player.toggles[+toggleId] ? 'var(--green-color)' : 'var(--red-color)'}`
  }

  const tesseractAutos = document.querySelectorAll<HTMLElement>('*[id^="tesseractAutoToggle"]')

  for (let j = 0; j < tesseractAutos.length; j++) {
    const auto = tesseractAutos[j]

    if (player.autoTesseracts[j + 1]) {
      auto.textContent = i18next.t('general.autoOnBracket')
      auto.style.border = '2px solid var(--green-color)'
    } else {
      auto.textContent = i18next.t('general.autoOffBracket')
      auto.style.border = '2px solid var(--red-color)'
    }
  }

  updateBuildingAutomationButtons()
}

export const toggleResearchBuy = () => {
  if (player.researchBuyMaxToggle) {
    player.researchBuyMaxToggle = false
    DOMCacheGetOrSet('toggleresearchbuy').textContent = i18next.t('researches.upgradeOne')
  } else {
    player.researchBuyMaxToggle = true
    DOMCacheGetOrSet('toggleresearchbuy').textContent = i18next.t('researches.upgradeMax')
  }
}

export const toggleAutoResearch = () => {
  const el = DOMCacheGetOrSet('toggleautoresearch')
  if (player.autoResearchToggle || !getShopUpgradeEffects('obtainiumAuto', 'autoResearch')) {
    player.autoResearchToggle = false
    el.textContent = i18next.t('researches.automaticOff')
    setResearchRoombaHighlight(0)
    player.autoResearch = 0
  } else {
    player.autoResearchToggle = true
    el.textContent = i18next.t('researches.automaticOn')
  }

  if (player.autoResearchToggle && roombaResearchEnabled() && player.autoResearchMode === 'cheapest') {
    player.autoResearch = researchOrderByCost[player.roombaResearchIndex]
  }
}

export const toggleAutoResearchMode = () => {
  const el = DOMCacheGetOrSet('toggleautoresearchmode')
  if (player.autoResearchMode === 'cheapest' || !roombaResearchEnabled()) {
    player.autoResearchMode = 'manual'
    el.textContent = i18next.t('researches.autoModeManual')
  } else {
    player.autoResearchMode = 'cheapest'
    el.textContent = i18next.t('researches.autoModeCheapest')
  }
  setResearchRoombaHighlight(0)

  if (player.autoResearchToggle && roombaResearchEnabled() && player.autoResearchMode === 'cheapest') {
    player.autoResearch = researchOrderByCost[player.roombaResearchIndex]
  }
}

const updateAutoSacrificeRuneHighlight = () => {
  for (const rune of allRuneTypes) {
    DOMCacheGetOrSet(`${runes[rune].key}Rune`).style.backgroundColor = player.autoSacrificeRune === rune
      ? 'var(--orange-background-color)'
      : ''
  }
}

export const toggleAutoSacrificeRune = (rune: RuneType) => {
  if (player.toggles[44] && getShopUpgradeEffects('offeringAuto', 'autoRune')) {
    player.autoSacrificeRune = player.autoSacrificeRune === rune ? null : rune
  }
  updateAutoSacrificeRuneHighlight()
}

export const updateAutoRuneSettingsButtons = () => {
  for (const rune of allRuneTypes) {
    updateAutoTargetToggle(`${runes[rune].key}RuneAuto`, player.autoRuneTargets[rune])
  }
  for (const rune of blessingRuneTypes) {
    updateAutoTargetToggle(`${runes[rune].key}RuneBlessingAuto`, player.autoBlessingTargets[rune])
    updateAutoTargetToggle(`${runes[rune].key}RuneSpiritAuto`, player.autoSpiritTargets[rune])
  }
  DOMCacheGetOrSet('toggleAutoRuneOfferingBalance').textContent = i18next.t(
    player.autoRuneUseOfferingBalance ? 'runes.autoSpendAllOfferings' : 'runes.autoOnlyReservedOfferings'
  )
  const percentageButton = DOMCacheGetOrSet('autoRuneOfferingPercentageButton')
  percentageButton.textContent = i18next.t('runes.autoOfferingPercentage', {
    x: player.autoRuneOfferingPercentage
  })
  percentageButton.style.display = player.autoRuneUseOfferingBalance ? 'none' : ''
  DOMCacheGetOrSet('autoRuneOfferingReserve').style.display = player.autoRuneUseOfferingBalance ? 'none' : ''
}

export const withdrawAutoRuneOfferings = () => {
  player.offerings = player.offerings.add(player.autoRuneOfferingPool)
  player.autoRuneOfferingPool = new Decimal()
  visualUpdateRunes()
}

export const toggleAutoRuneOfferingBalance = () => {
  player.autoRuneUseOfferingBalance = !player.autoRuneUseOfferingBalance
  if (player.autoRuneUseOfferingBalance) {
    withdrawAutoRuneOfferings()
  }
  updateAutoRuneSettingsButtons()
}

export const setAutoRuneOfferingPercentage = async (): Promise<void> => {
  const amount = await Prompt(i18next.t('runes.autoOfferingPercentagePrompt'))

  if (amount === null) {
    return
  }

  const rawPercentage = Number(amount.endsWith('%') ? amount.slice(0, -1) : amount)

  if (!Number.isInteger(rawPercentage)) {
    return Alert(i18next.t('general.validation.finiteInt'))
  } else if (rawPercentage < 0 || rawPercentage > 100) {
    return Alert(i18next.t('toggles.percentBetweenInclusive', { x: 0, y: 100 }))
  }

  player.autoRuneOfferingPercentage = rawPercentage
  updateAutoRuneSettingsButtons()
}

export const toggleAutoBuyFragment = () => {
  const el = DOMCacheGetOrSet('toggleautoBuyFragments')
  if (player.autoBuyFragment) {
    el.textContent = i18next.t('runes.talismans.autoBuyOff')
    el.style.border = '2px solid var(--orange-color)'
    el.style.color = 'var(--white-color)'
  } else {
    el.textContent = i18next.t('runes.talismans.autoBuyOn')
    el.style.border = '2px solid var(--white-color)'
    el.style.color = 'var(--orange-color)'
  }

  player.autoBuyFragment = !player.autoBuyFragment
}

export const toggleBuildingScreen = (input: string) => {
  G.buildingSubTab = input as BuildingSubtab
  const screen: Record<string, { screen: string; button: string; subtab: number }> = {
    coin: {
      screen: 'coinBuildings',
      button: 'switchToCoinBuilding',
      subtab: 0
    },
    diamond: {
      screen: 'prestige',
      button: 'switchToDiamondBuilding',
      subtab: 1
    },
    mythos: {
      screen: 'transcension',
      button: 'switchToMythosBuilding',
      subtab: 2
    },
    particle: {
      screen: 'reincarnation',
      button: 'switchToParticleBuilding',
      subtab: 3
    },
    tesseract: {
      screen: 'ascension',
      button: 'switchToTesseractBuilding',
      subtab: 4
    }
  }

  for (const { screen: screenKey } of Object.values(screen)) {
    DOMCacheGetOrSet(screenKey).style.display = 'none'
  }
  DOMCacheGetOrSet(screen[G.buildingSubTab].screen).style.display = 'flex'
  createFitties()
  // player.subtabNumber = screen[G.buildingSubTab].subtabNumber
}

export const toggleAchievementScreen = (indexStr: string) => {
  const index = Number(indexStr)

  for (let i = 1; i <= 2; i++) {
    const a = DOMCacheGetOrSet(`toggleAchievementSubTab${i}`)
    const b = DOMCacheGetOrSet(`achievementContainer${i}`)
    if (i === index) {
      a.style.border = '2px solid var(--gold-color)'
      b.style.display = 'flex'
    } else {
      a.style.border = '2px solid var(--silver-color)'
      b.style.display = 'none'
    }
  }

  awardUngroupedAchievement(UngroupedAchievement.ParticipationTrophy)

  updateAllGroupedAchievementProgress()
  updateAllUngroupedAchievementProgress()
  updateAllProgressiveAchievementProgress()
}

export const toggleRuneScreen = (indexStr: string) => {
  const index = Number(indexStr)

  for (let i = 1; i <= 3; i++) {
    const a = DOMCacheGetOrSet(`toggleRuneSubTab${i}`)
    const b = DOMCacheGetOrSet(`runeContainer${i}`)
    if (i === index) {
      a.style.border = '2px solid var(--gold-color)'
      b.style.display = 'flex'
    } else {
      a.style.border = '2px solid var(--silver-color)'
      b.style.display = 'none'
    }
  }

  if (index === 2) {
    DOMCacheGetOrSet('offeringDetails').style.display = 'none'
    updateTalismanInventory()
  } else {
    DOMCacheGetOrSet('offeringDetails').style.display = 'flex'
  }
  // player.subtabNumber = index - 1
}

export const toggleChallengesScreen = (indexStr: string) => {
  const index = Number(indexStr)

  for (let i = 1; i <= 2; i++) {
    const b = DOMCacheGetOrSet(`challengesWrapper${i}`)
    if (i === index) {
      b.style.display = 'block'
    } else {
      b.style.display = 'none'
    }
  }
  // player.subtabNumber = index - 1
}

export const toggleautofortify = () => {
  const el = DOMCacheGetOrSet('toggleautofortify')
  if (player.autoFortifyToggle) {
    el.textContent = i18next.t('runes.autoFortifyOff')
    el.style.border = '2px solid var(--red-color)'
  } else {
    el.textContent = i18next.t('runes.autoFortifyOn')
    el.style.border = '2px solid var(--green-color)'
  }

  player.autoFortifyToggle = !player.autoFortifyToggle
}

export const toggleMaxPlat = () => {
  const el = DOMCacheGetOrSet('maxPlatToggle')
  if (player.maxPlatToggle) {
    el.textContent = i18next.t('toggles.maxPlatOff')
    el.style.color = 'var(--white-color)'
  } else {
    el.textContent = i18next.t('toggles.maxPlatOn')
    el.style.color = 'var(--yellow-color)'
  }

  player.maxPlatToggle = !player.maxPlatToggle
}

export const toggleShopSubTab = (indexStr: string) => {
  const showLedger = indexStr === '2'
  DOMCacheGetOrSet('shopWrapper').style.display = showLedger ? 'none' : ''
  DOMCacheGetOrSet('quarkLedgerWrapper').style.display = showLedger ? 'block' : 'none'
  createFitties()
}

export const toggleSingularityScreen = (indexStr: string) => {
  const index = Number(indexStr)

  for (let i = 1; i <= 6; i++) {
    const b = DOMCacheGetOrSet(`singularityContainer${i}`)
    if (i === index) {
      b.style.display = 'block'
    } else {
      b.style.display = 'none'
    }
  }

  if (index === 1) {
    // These only need to be updated when the subtab is first opened.
    updateSingularityElevator()
    updateSingularityElevatorVisibility()
  } else if (index === 3) {
    updateSingularityPenalties()
    updateSingularityPerks()
  } else if (index === 4) {
    initializeOcteractUpgradeMap()
  }

  createFitties()
}

interface ChadContributor {
  contributors: {
    login: string /* username */
    avatar_url: string
  }[]
  artists: string[]
}

let creditsLoading = false

export const setActiveSettingScreen = async (subtab: string) => {
  const subtabEl = DOMCacheGetOrSet(subtab)
  if (subtabEl.classList.contains('subtabActive')) {
    return
  }

  // subtabActive class displays the element; it is invisible by default
  subtabEl.parentNode!.querySelectorAll('.subtabActive').forEach((s) => s.classList.remove('subtabActive'))
  subtabEl.classList.add('subtabActive')

  if (subtab === 'creditssubtab') {
    const credits = DOMCacheGetOrSet('creditList')
    const artists = DOMCacheGetOrSet('artistList')

    if (creditsLoading || credits.childElementCount > 0 || artists.childElementCount > 0) {
      return
    }

    creditsLoading = true
    credits.replaceChildren()

    try {
      const r = await fetch('https://synergism.cc/contributors')
      const j = await r.json() as ChadContributor

      for (const contributor of j.contributors) {
        const div = document.createElement('div')
        div.classList.add('credit')

        const img = new Image(32, 32)
        img.src = contributor.avatar_url
        img.alt = contributor.login

        const a = document.createElement('a')
        a.href = `https://github.com/Pseudo-Corp/SynergismOfficial/commits?author=${contributor.login}`
        a.textContent = contributor.login
        a.target = '_blank'
        a.rel = 'noopener noreferrer nofollow'

        div.appendChild(img)
        div.appendChild(a)

        credits.appendChild(div)
      }

      for (const user of j.artists) {
        const p = document.createElement('p')
        p.classList.add('rainbowText')
        p.textContent = user

        artists.appendChild(p)
      }
    } catch (e) {
      const err = e as Error
      credits.appendChild(document.createTextNode(err.toString()))
    } finally {
      creditsLoading = false
    }
  } else if (subtab === 'messagesSubTab') {
    initializeMessages()
  }
}

export const toggleShopConfirmation = () => {
  const el = DOMCacheGetOrSet('toggleConfirmShop')
  el.textContent = player.shopConfirmationToggle
    ? i18next.t('shop.shopConfirmationOff')
    : i18next.t('shop.shopConfirmationOn')

  player.shopConfirmationToggle = !player.shopConfirmationToggle
}

export const toggleBuyMaxShop = (event: MouseEvent) => {
  const el = DOMCacheGetOrSet('toggleBuyMaxShopText')
  if (event.shiftKey) {
    el.textContent = i18next.t('shop.buyAny')
    player.shopBuyMaxToggle = 'ANY'
    return
  }

  switch (player.shopBuyMaxToggle) {
    case false:
      el.innerHTML = i18next.t('shop.buy10')
      player.shopBuyMaxToggle = 'TEN'
      break
    case 'TEN':
      el.innerHTML = i18next.t('shop.buyMax')
      player.shopBuyMaxToggle = true
      break
    default:
      el.innerHTML = i18next.t('shop.buy1')
      player.shopBuyMaxToggle = false
  }
}

export const toggleHideShop = () => {
  const el = DOMCacheGetOrSet('toggleHideShop')
  el.textContent = player.shopHideToggle
    ? i18next.t('shop.hideMaxedOff')
    : i18next.t('shop.hideMaxedOn')

  player.shopHideToggle = !player.shopHideToggle
}

export const toggleMaxBuyCube = () => {
  const el = DOMCacheGetOrSet('toggleCubeBuy')
  if (player.cubeUpgradesBuyMaxToggle) {
    player.cubeUpgradesBuyMaxToggle = false
    el.textContent = i18next.t('toggles.upgradeOneLevelWow')
  } else {
    player.cubeUpgradesBuyMaxToggle = true
    el.textContent = i18next.t('toggles.upgradeMaxIfPossible')
  }
}

export const autoCubeUpgradesToggle = (toggle = true) => {
  if (toggle) {
    player.autoCubeUpgradesToggle = !player.autoCubeUpgradesToggle
  }
  const el = DOMCacheGetOrSet('toggleAutoCubeUpgrades')
  if (player.autoCubeUpgradesToggle) {
    el.textContent = i18next.t('toggles.autoUpgradeOn')
    el.style.border = '2px solid var(--green-color)'
  } else {
    el.textContent = i18next.t('toggles.autoUpgradeOff')
    el.style.border = '2px solid var(--red-color)'
  }
}

export const autoPlatonicUpgradesToggle = (toggle = true) => {
  if (toggle) {
    player.autoPlatonicUpgradesToggle = !player.autoPlatonicUpgradesToggle
  }
  const el = DOMCacheGetOrSet('toggleAutoPlatonicUpgrades')
  if (player.autoPlatonicUpgradesToggle) {
    el.textContent = i18next.t('toggles.autoUpgradeOn')
    el.style.border = '2px solid var(--green-color)'
  } else {
    el.textContent = i18next.t('toggles.autoUpgradeOff')
    el.style.border = '2px solid var(--red-color)'
  }
}

export const toggleCubeSubTab = (indexStr: string) => {
  const i = Number(indexStr)
  const numSubTabs = subTabsInMainTab(Tabs.WowCubes)

  for (let j = 1; j <= numSubTabs; j++) {
    const cubeTab = DOMCacheGetOrSet(`cubeTab${j}`)
    if (cubeTab.style.display === 'flex' && j !== i) {
      cubeTab.style.display = 'none'
    }
    if (cubeTab.style.display === 'none' && j === i) {
      cubeTab.style.display = 'flex'
      // player.subtabNumber = j - 1
    }
  }
}

export const updateAutoChallenge = (i: number) => {
  switch (i) {
    case 1: {
      const t = Number.parseFloat((DOMCacheGetOrSet('startAutoChallengeTimerInput') as HTMLInputElement).value) || 0
      player.autoChallengeTimer.start = Math.max(t, 0.1)
      DOMCacheGetOrSet('startTimerValue').innerHTML = i18next.t('challenges.timeStartSweep', {
        time: format(player.autoChallengeTimer.start, 2, true)
      })
      return
    }
    case 2: {
      const u = Number.parseFloat((DOMCacheGetOrSet('exitAutoChallengeTimerInput') as HTMLInputElement).value) || 0
      player.autoChallengeTimer.exit = Math.max(u, 0.1)

      DOMCacheGetOrSet('exitTimerValue').innerHTML = i18next.t('challenges.timeExitChallenge', {
        time: format(player.autoChallengeTimer.exit, 2, true)
      })

      return
    }
    case 3: {
      const v = Number.parseFloat((DOMCacheGetOrSet('enterAutoChallengeTimerInput') as HTMLInputElement).value) || 0
      player.autoChallengeTimer.enter = Math.max(v, 0.1)

      DOMCacheGetOrSet('enterTimerValue').innerHTML = i18next.t('challenges.timeEnterChallenge', {
        time: format(player.autoChallengeTimer.enter, 2, true)
      })

      return
    }
  }
}

export const toggleAutoChallengesIgnore = (i: number) => {
  if (i <= NUM_ELIGIBLE_CHALLENGES) {
    player.autoChallengeToggles[i] = !player.autoChallengeToggles[i]

    const el = DOMCacheGetOrSet('toggleAutoChallengeIgnore')
    el.style.border = player.autoChallengeToggles[i] ? '2px solid var(--green-color)' : '2px solid var(--red-color)'

    if (player.autoChallengeToggles[i]) {
      el.textContent = i18next.t('challenges.autoRunChalOn', { x: i })
    } else {
      el.textContent = i18next.t('challenges.autoRunChalOff', { x: i })
    }
  }
  // We can be stuck in the 'finished!' state if we don't reset it here
  resetChallengeSweep()
}

const autoChallengeStateTexts: Record<AutoChallengeStates, () => string> = {
  OFF: () => i18next.t('challenges.modeOff'),
  START: () => i18next.t('challenges.modeStart'),
  CHALLENGE: () => i18next.t('challenges.modeChallenge'),
  ENTER: () => i18next.t('challenges.modeEnter'),
  COMPLETE: () => i18next.t('challenges.modeComplete')
}

export const toggleAutoChallengeRun = () => {
  const el = DOMCacheGetOrSet('toggleAutoChallengeStart')
  if (player.autoChallengeRunning) {
    el.style.border = '2px solid var(--red-color)'
    el.textContent = i18next.t('challenges.autoChallengeSweepOff')
  } else {
    el.style.border = '2px solid var(--gold-color)'
    el.textContent = i18next.t('challenges.autoChallengeSweepOn')
  }

  player.autoChallengeRunning = !player.autoChallengeRunning
}

export const toggleAutoChallengeModeText = (mode: AutoChallengeStates) => {
  DOMCacheGetOrSet('autoChallengeType').textContent = autoChallengeStateTexts[mode]()
}

export const setAutoAscendResetActiveText = () => {
  const a = DOMCacheGetOrSet('ascensionAutoEnable')
  a.style.border = `2px solid ${player.autoAscend ? 'var(--green-color)' : 'var(--red-color)'}`
  a.textContent = player.autoAscend
    ? i18next.t('corruptions.autoAscend.on')
    : i18next.t('corruptions.autoAscend.off')
}

export const toggleAutoAscendResetActive = () => {
  player.autoAscend = !player.autoAscend
  setAutoAscendResetActiveText()
}

export const toggleautoopensCubes = (i: number) => {
  if (player.highestSingularityCount >= 10) {
    if (i === 1) {
      const oc = DOMCacheGetOrSet('openCubes')
      const oci = DOMCacheGetOrSet('cubeOpensInput')
      if (player.autoOpenCubes) {
        oc.textContent = i18next.t('wowCubes.autoOff')
        oc.style.border = '1px solid var(--red-color)'
        oci.style.border = '1px solid var(--red-color)'
      } else {
        oc.textContent = i18next.t('wowCubes.autoOn', { percent: format(player.openCubes, 0) })
        oc.style.border = '1px solid var(--green-color)'
        oci.style.border = '1px solid var(--green-color)'
      }

      player.autoOpenCubes = !player.autoOpenCubes
    } else if (i === 2) {
      const oc = DOMCacheGetOrSet('openTesseracts')
      const oci = DOMCacheGetOrSet('tesseractsOpensInput')
      if (player.autoOpenTesseracts) {
        oc.textContent = i18next.t('wowCubes.autoOff')
        oc.style.border = '1px solid var(--red-color)'
        oci.style.border = '1px solid var(--red-color)'
      } else {
        oc.textContent = i18next.t('wowCubes.autoOn', { percent: format(player.openTesseracts, 0) })
        oc.style.border = '1px solid var(--green-color)'
        oci.style.border = '1px solid var(--green-color)'
      }

      player.autoOpenTesseracts = !player.autoOpenTesseracts
    } else if (i === 3) {
      const oc = DOMCacheGetOrSet('openHypercubes')
      const oci = DOMCacheGetOrSet('hypercubesOpensInput')
      if (player.autoOpenHypercubes) {
        oc.textContent = i18next.t('wowCubes.autoOff')
        oc.style.border = '1px solid var(--red-color)'
        oci.style.border = '1px solid var(--red-color)'
      } else {
        oc.textContent = i18next.t('wowCubes.autoOn', { percent: format(player.openHypercubes, 0) })
        oc.style.border = '1px solid var(--green-color)'
        oci.style.border = '1px solid var(--green-color)'
      }

      player.autoOpenHypercubes = !player.autoOpenHypercubes
    } else if (i === 4) {
      const oc = DOMCacheGetOrSet('openPlatonicCube')
      const oci = DOMCacheGetOrSet('platonicCubeOpensInput')
      if (player.autoOpenPlatonicsCubes) {
        oc.textContent = i18next.t('wowCubes.autoOff')
        oc.style.border = '1px solid var(--red-color)'
        oci.style.border = '1px solid var(--red-color)'
      } else {
        oc.textContent = i18next.t('wowCubes.autoOn', { percent: format(player.openPlatonicsCubes, 0) })
        oc.style.border = '1px solid var(--green-color)'
        oci.style.border = '1px solid var(--green-color)'
      }

      player.autoOpenPlatonicsCubes = !player.autoOpenPlatonicsCubes
    }
  }
}

export const toggleAutoTesseracts = (i: number) => {
  const el = DOMCacheGetOrSet(`tesseractAutoToggle${i}`)
  if (player.autoTesseracts[i]) {
    el.textContent = i18next.t('general.autoOffBracket')
    el.style.border = '2px solid var(--red-color)'
  } else {
    el.textContent = i18next.t('general.autoOnBracket')
    el.style.border = '2px solid var(--green-color)'
  }

  player.autoTesseracts[i] = !player.autoTesseracts[i]
  updateBuildingAutomationButtons()
}

export const toggleAscStatPerSecond = (id: number) => {
  const el = DOMCacheGetOrSet(`unit${id}`) as HTMLElement | null
  if (el === null) {
    console.log(id, 'platonic needs to fix')
    return
  }

  el.textContent = player.ascStatToggles[id] ? '/s' : ''
  if (id === 6) {
    el.textContent = ''
  }
  player.ascStatToggles[id] = !player.ascStatToggles[id]
}

export const toggleHepteractAutoPercentage = async (): Promise<void> => {
  const amount = await Prompt(i18next.t('wowCubes.hepteractForge.autoCraftPercentagePrompt'))

  if (amount === null) {
    if (player.toggles[35]) {
      return Alert(i18next.t('toggles.percentKeptAt', { x: player.hepteractAutoCraftPercentage }))
    } else {
      return
    }
  }

  const isPercentage = amount.endsWith('%')
  const rawPercentage = isPercentage ? Number(amount.slice(0, -1)) : Number(amount)

  if (Number.isNaN(rawPercentage) || !Number.isFinite(rawPercentage) || !Number.isInteger(rawPercentage)) {
    return Alert(i18next.t('general.validation.finiteInt'))
  } else if (rawPercentage < 0 || rawPercentage > 100) {
    return Alert(i18next.t('toggles.percentBetweenInclusive', { x: 0, y: 100 }))
  } else if (rawPercentage === player.hepteractAutoCraftPercentage && player.toggles[35]) {
    return Alert(i18next.t('toggles.percentKeptAt', { x: player.hepteractAutoCraftPercentage }))
  }

  player.hepteractAutoCraftPercentage = rawPercentage
  DOMCacheGetOrSet('autoHepteractPercentage').textContent = i18next.t('wowCubes.hepteractForge.autoSetting', {
    x: `${player.hepteractAutoCraftPercentage}`
  })
  if (player.toggles[35]) {
    return Alert(i18next.t('toggles.onAscensionHepteractsCraft', {
      x: player.hepteractAutoCraftPercentage
    }))
  }
}

export const toggleBlueberryLoadoutmode = () => {
  if (player.blueberryLoadoutMode === 'saveTree') {
    player.blueberryLoadoutMode = 'loadTree'
    DOMCacheGetOrSet('blueberryToggleMode').innerHTML = i18next.t('ambrosia.loadouts.load')
  } else {
    player.blueberryLoadoutMode = 'saveTree'
    DOMCacheGetOrSet('blueberryToggleMode').innerHTML = i18next.t('ambrosia.loadouts.save')
  }
}

export const confirmReply = (confirm = true) => {
  if (DOMCacheGetOrSet('purchasePromptWrapper').style.display === 'block') {
    ;(DOMCacheGetOrSet(confirm ? 'ok_purchasePrompt' : 'cancel_purchasePrompt') as HTMLButtonElement).click()
    return
  }
  if (DOMCacheGetOrSet('infoAlertWrapper').style.display === 'block') {
    ;(DOMCacheGetOrSet('ok_infoAlert') as HTMLButtonElement).click()
    return
  }
  if (DOMCacheGetOrSet('alertWrapper').style.display === 'block') {
    ;(DOMCacheGetOrSet('ok_alert') as HTMLButtonElement).click()
  }
  if (DOMCacheGetOrSet('confirmWrapper').style.display === 'block') {
    ;(DOMCacheGetOrSet(confirm ? 'ok_confirm' : 'cancel_confirm') as HTMLButtonElement).click()
    return
  }
  if (DOMCacheGetOrSet('promptWrapper').style.display === 'block') {
    ;(DOMCacheGetOrSet(confirm ? 'ok_prompt' : 'cancel_prompt') as HTMLButtonElement).click()
  }
}

export const toggleStatSymbol = async () => {
  const confirmation = await Confirm(i18next.t('main.statSymbolConfirm'))
  if (!confirmation) {
    return
  }

  const enabled = storageGetItem('statSymbols') !== 'true'
  storageSetItem('statSymbols', `${enabled}`)

  const { setStatSymbols } = await import('./Plugins/StatSymbols')
  const { translateHTML } = await import('./i18n')
  setStatSymbols(enabled)
  translateHTML()
  settingSymbols()
}

export const toggleAntsSubtab = (indexStr: string) => {
  const i = Number(indexStr)
  const numSubTabs = subTabsInMainTab(Tabs.AntHill)

  for (let j = 1; j <= numSubTabs; j++) {
    const antTab = DOMCacheGetOrSet(`antSubtab${j}`)
    antTab.classList.add('none')
  }

  const antTab = DOMCacheGetOrSet(`antSubtab${i}`)
  antTab.classList.add('flex')
  antTab.classList.remove('none')
}
