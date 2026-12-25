import Decimal from 'break_infinity.js'
import i18next from 'i18next'
import { closeDialog, openDialog } from './Accessibility'
import {
  AchievementId,
  getAchievementReward,
  groupedAchievementElementIds,
  groupedAchievements,
  progressiveAchievementElementIds,
  progressiveAchievementKeys,
  progressiveAchievements,
  ungroupedAchievementElementIds,
  ungroupedAchievements
} from './Achievements'
import { isAutoAscendRunning, isAutoAscendUnlocked, isCorruptionLoadoutUnlocked } from './AutoAscension'
import {
  calculateSingularityUpgradePurchase,
  CoinBuilding,
  DiamondBuilding,
  getBuildingCost,
  getTesseractBuildingCost,
  type SingularityUpgradePurchaseOptions,
  type SingularityUpgradePurchaseQuote
} from './Buy'
import { DOMCacheGetOrSet } from './Cache/DOM'
import {
  CalcCorruptionStuff,
  calculateAscensionSpeedMult,
  calculateExalt6TimeLimit,
  calculateGlobalSpeedMult
} from './Calculate'
import {
  calculateChallenge15Score,
  challenge15ScoreMultiplier,
  challengeRequirement,
  getMaxChallenges
} from './Challenges'
import { isAscensionTabUnlocked, isCorruptionUnlocked, revealCorruptions } from './Corruptions'
import { canBuyAntMastery } from './Features/Ants/AntMasteries/lib/get-buyable'
import { canGenerateAntCrumbs } from './Features/Ants/AntProducers/lib/generate-ant-producers'
import { getCostNextAnt } from './Features/Ants/AntProducers/lib/get-cost'
import { getCostNextAntUpgrade } from './Features/Ants/AntUpgrades/lib/get-cost'
import { AntUpgrades, LAST_ANT_UPGRADE } from './Features/Ants/AntUpgrades/structs/structs'
import { AntProducers, LAST_ANT_PRODUCER } from './Features/Ants/structs/structs'
import {
  cycleWhileEditing,
  updateHeaderAmbrosia,
  updateHeaderConsumables,
  updateHeaderInfo,
  updateHeaderLoadouts,
  updateHeaderModuleVisibility
} from './HeaderModules'
import { getLevelMilestone } from './Levels'
import { hasUnreadMessages } from './Messages'
import { isResearchUnlocked, roombaResearchEnabled } from './Research'
import { allRuneTypes, getRuneEffects, runes, RuneType } from './Runes'
import { getShopUpgradeEffects } from './Shop'
import { getGQUpgradeEffect } from './singularity'
import { format, formatTimeShort, /*formatTimeShort*/ parseFormattedNumber, player } from './Synergism'
import { getActiveSubTab, Tabs, visualUpdate } from './Tabs'
import { updateBuildingAutomationButtons } from './tabs/buildings'
import { talismanKeys, talismans } from './Talismans'
import { resolveImgSrc } from './Themes'
import type { OneToFive, ZeroToFour } from './types/Synergism'
import { createDeferredPromise, isMobile, memoize, updateClassList } from './Utility'
import { Globals as G } from './Variables'

const htmlInsertPlayerRequirements = [
  'coins',
  'offerings',
  'prestigePoints',
  'transcendPoints',
  'transcendShards',
  'reincarnationPoints',
  'worlds',
  'obtainium',
  'goldenQuarks'
] as const
const htmlInsertDomRequirements = [
  'coinDisplay',
  'offeringDisplay',
  'diamondDisplay',
  'mythosDisplay',
  'mythosshardDisplay',
  'particlesDisplay',
  'quarkDisplay',
  'obtainiumDisplay',
  'goldenQuarkHeaderDisplay'
] as const
const challengeProgressRowIds = {
  transcension: 'transcensionChallengeProgress',
  reincarnation: 'reincarnationChallengeProgress',
  ascension: 'ascensionChallengeProgress'
} as const

type ChallengeProgressResource = 'coins' | 'transcendShards' | 'challenge10Completions'

type ChallengeProgress = {
  amount: Decimal | number
  required: Decimal | number
  resource: ChallengeProgressResource
}

const getChallengeProgress = (challenge: number): ChallengeProgress => {
  if (challenge <= 5) {
    return {
      amount: player.coinsThisTranscension,
      required: challengeRequirement(challenge, player.challengecompletions[challenge], challenge),
      resource: 'coins'
    }
  }

  if (challenge <= 8) {
    return {
      amount: player.transcendShards,
      required: challengeRequirement(challenge, player.challengecompletions[challenge], challenge),
      resource: 'transcendShards'
    }
  }

  if (challenge <= 10) {
    return {
      amount: player.coins,
      required: challengeRequirement(challenge, player.challengecompletions[challenge], challenge),
      resource: 'coins'
    }
  }

  if (challenge <= 14) {
    return {
      amount: player.challengecompletions[10],
      required: challengeRequirement(challenge, player.challengecompletions[challenge], challenge),
      resource: 'challenge10Completions'
    }
  }

  return {
    amount: player.coinsThisAscension,
    required: Decimal.pow(10, player.challenge15Exponent / challenge15ScoreMultiplier()),
    resource: 'coins'
  }
}

const getChallenge15ProgressText = (name: string, progress: ChallengeProgress) => {
  const score = player.challenge15Exponent
  const projectedScore = calculateChallenge15Score()

  if (getShopUpgradeEffects('challenge15Auto', 'unlocked') && projectedScore >= score) {
    return i18next.t('reset.challengeProgress.challenge15AutoLine', {
      name,
      score: format(score, 3, true)
    })
  }

  if (Decimal.gte(progress.amount, progress.required)) {
    return i18next.t('reset.challengeProgress.challenge15ProjectedLine', {
      name,
      score: format(score, 3, true),
      projectedScore: format(projectedScore, 3, true)
    })
  }

  return i18next.t('reset.challengeProgress.challenge15Line', {
    name,
    score: format(score, 3, true),
    current: format(progress.amount),
    required: format(progress.required)
  })
}

type ChallengeTier = keyof typeof challengeProgressRowIds

export const challengeExit = (tier: ChallengeTier) => {
  if (player.currentChallenge[tier] === 0) {
    return
  }

  player.currentChallenge[tier] = 0

  if (isMobile) {
    return
  }

  const textElement = DOMCacheGetOrSet(`${challengeProgressRowIds[tier]}Text`)
  DOMCacheGetOrSet(challengeProgressRowIds[tier]).hidden = true
  textElement.textContent = ''
}

const updateChallengeProgressRow = (elementId: string, challenge: number) => {
  const element = DOMCacheGetOrSet(elementId)
  const textElement = DOMCacheGetOrSet(`${elementId}Text`)

  const progress = getChallengeProgress(challenge)
  const name = `challenges.${challenge}.progressName`
  const required = format(progress.required)
  const text = challenge === 15
    ? getChallenge15ProgressText(name, progress)
    : i18next.t('reset.challengeProgress.line', {
      check: Decimal.gte(progress.amount, progress.required) ? '✓' : '✗',
      name,
      comps: player.challengecompletions[challenge],
      maxComps: getMaxChallenges(challenge),
      amount: format(progress.amount),
      resource: i18next.t(`reset.challengeProgress.resources.${progress.resource}`),
      required
    })

  if (textElement.innerHTML !== text) {
    textElement.innerHTML = text
  }

  if (element.hidden) {
    element.hidden = false
    createFitties(element)
  }
}

const updateChallengeProgress = () => {
  if (isMobile) {
    return
  }

  const { transcension, reincarnation, ascension } = player.currentChallenge

  if (transcension !== 0) {
    updateChallengeProgressRow(challengeProgressRowIds.transcension, transcension)
  }
  if (reincarnation !== 0) {
    updateChallengeProgressRow(challengeProgressRowIds.reincarnation, reincarnation)
  }
  if (ascension !== 0) {
    updateChallengeProgressRow(challengeProgressRowIds.ascension, ascension)
  }
}

const setAchievementIconDisplay = (elementId: string, shouldDisplay: boolean) => {
  const img = DOMCacheGetOrSet(elementId)
  img.style.display = shouldDisplay ? 'block' : 'none'
  if (img.parentElement) {
    img.parentElement.style.display = shouldDisplay ? 'inline-block' : 'none'
  }
}

export const revealStuff = () => {
  document.documentElement.dataset.coinOne = player.unlocks.coinone ? 'true' : 'false'
  document.documentElement.dataset.coinTwo = player.unlocks.cointwo ? 'true' : 'false'
  document.documentElement.dataset.coinThree = player.unlocks.cointhree ? 'true' : 'false'
  document.documentElement.dataset.coinFour = player.unlocks.coinfour ? 'true' : 'false'
  document.documentElement.dataset.generationUnlock = player.unlocks.generation ? 'true' : 'false'
  document.documentElement.dataset.transcendUnlock = `${player.unlocks.transcend}`
  document.documentElement.dataset.reincarnateUnlock = `${player.unlocks.reincarnate}`

  const example9 = document.getElementsByClassName('auto') as HTMLCollectionOf<HTMLElement>
  for (let i = 0; i < example9.length; i++) {
    example9[i].style.display = 'none'
    example9[i].setAttribute('aria-disabled', 'true')
  }

  document.documentElement.dataset.reincarnationOne = player.researches[47] === 1 ? 'true' : 'false'
  document.documentElement.dataset.reincarnationTwo = player.researches[48] === 1 ? 'true' : 'false'
  document.documentElement.dataset.reincarnationThree = player.researches[49] === 1 ? 'true' : 'false'
  document.documentElement.dataset.reincarnationFour = player.researches[50] === 1 ? 'true' : 'false'

  document.documentElement.dataset.chal6 = player.achievements[AchievementId.Challenge6Tier1] === 1 ? 'true' : 'false'
  document.documentElement.dataset.chal7 = player.achievements[AchievementId.Challenge7Tier1] === 1 ? 'true' : 'false'

  const example17 = document.getElementsByClassName('chal8') as HTMLCollectionOf<HTMLElement>
  for (let i = 0; i < example17.length; i++) {
    const parent = example17[i].parentElement!
    if (parent.classList.contains('offlineStats')) {
      example17[i].style.display = player.unlocks.anthill ? 'flex' : 'none'
      example17[i].setAttribute('aria-disabled', `${!player.unlocks.anthill}`)
    } else {
      example17[i].style.display = player.unlocks.anthill ? 'block' : 'none'
      example17[i].setAttribute('aria-disabled', `${!player.unlocks.anthill}`)
    }
  }

  DOMCacheGetOrSet('challenge8AntLocked').style.display = canGenerateAntCrumbs() ? 'none' : 'block'

  document.documentElement.dataset.chal9 = player.unlocks.talismans ? 'true' : 'false'
  document.documentElement.dataset.chal9x1 = player.highestchallengecompletions[9] > 0 ? 'true' : 'false'
  document.documentElement.dataset.chal10 = player.unlocks.ascensions ? 'true' : 'false'

  document.documentElement.dataset.sacrificeUnlock = player.ants.antSacrificeCount > 0 ? 'true' : 'false'

  document.documentElement.dataset.particleUpgradeResearch =
    player.researches[47] || player.researches[48] || player.researches[49] || player.researches[50] ? 'true' : 'false'

  const example21 = document.getElementsByClassName('ascendunlock') as HTMLCollectionOf<HTMLElement>
  for (let i = 0; i < example21.length; i++) {
    const parent = example21[i].parentElement!
    if (parent.classList.contains('offlineStats')) {
      example21[i].style.display = player.ascensionCount > 0 ? 'flex' : 'none'
      example21[i].setAttribute('aria-disabled', `${player.ascensionCount <= 0}`)
    } else {
      example21[i].style.display = player.ascensionCount > 0 ? 'block' : 'none'
      example21[i].setAttribute('aria-disabled', `${player.ascensionCount <= 0}`)
    }
  }

  for (let i = 1; i <= player.researches.length - 1; i++) {
    const resKey = `res${i}`
    if (isResearchUnlocked(i)) {
      updateClassList(resKey, ['researchUnlocked'], ['researchLocked'])
    } else {
      updateClassList(resKey, ['researchLocked'], ['researchUnlocked'])
    }
  }

  document.documentElement.dataset.chal11 = player.highestchallengecompletions[11] > 0 ? 'true' : 'false'
  document.documentElement.dataset.ascensionTabUnlock = isAscensionTabUnlocked() ? 'true' : 'false'
  document.documentElement.dataset.corruptionUnlock = isCorruptionUnlocked() ? 'true' : 'false'
  document.documentElement.dataset.chal12 = player.highestchallengecompletions[12] > 0 ? 'true' : 'false'
  document.documentElement.dataset.spiritUnlock = player.unlocks.spirits ? 'true' : 'false'
  document.documentElement.dataset.chal13 = player.highestchallengecompletions[13] > 0 ? 'true' : 'false'
  document.documentElement.dataset.chal14 = player.highestchallengecompletions[14] > 0 ? 'true' : 'false'

  document.documentElement.dataset.ascendUnlock = player.ascensionCount > 0 ? 'true' : 'false'
  document.documentElement.dataset.prestigeUnlock = player.unlocks.prestige ? 'true' : 'false'

  document.documentElement.dataset.research150 = player.researches[150] > 0 ? 'true' : 'false'

  document.documentElement.dataset.autoAscendUnlock = isAutoAscendUnlocked() ? 'true' : 'false'
  document.documentElement.dataset.cubeUpgrade19 = player.cubeUpgrades[19] > 0 ? 'true' : 'false'

  document.documentElement.dataset.sacrificeAnts = getAchievementReward('antSacrificeUnlock') ? 'true' : 'false'
  document.documentElement.dataset.autoAntSacrifice = getAchievementReward('autoAntSacrifice') ? 'true' : 'false'
  document.documentElement.dataset.additionalAutoSacrificeOptions = player.researches[124] > 0 ? 'true' : 'false'

  document.documentElement.dataset.hepteracts = // Ability to use and gain hepteracts
    player.challenge15Exponent >= G.challenge15Rewards.hepteractsUnlocked.requirement ? 'true' : 'false'

  document.documentElement.dataset.singularity = // Ability to view singularity features
    player.highestSingularityCount >= 1 ? 'true' : 'false'

  // switch color pallete to match legacy wowcubes
  document.documentElement.dataset.legacyicons = player.iconSet === 0 ? 'true' : 'false'

  document.documentElement.dataset.cookies1 = getGQUpgradeEffect('cookies', 'unlocked') ? 'true' : 'false'
  document.documentElement.dataset.cookies2 = getGQUpgradeEffect('cookies2', 'unlocked') ? 'true' : 'false'
  document.documentElement.dataset.cookies3 = getGQUpgradeEffect('cookies3', 'unlocked') ? 'true' : 'false'
  document.documentElement.dataset.cookies4 = getGQUpgradeEffect('cookies4', 'unlocked') ? 'true' : 'false'
  document.documentElement.dataset.cookies5 = getGQUpgradeEffect('cookies5', 'unlocked') ? 'true' : 'false'

  document.documentElement.dataset.autoTranscend = player.upgrades[89] === 1 ? 'true' : 'false'

  const showAllAchievements = player.highestSingularityCount > 0
  for (let group = 0; group < groupedAchievements.length; group++) {
    setAchievementIconDisplay(
      groupedAchievementElementIds[group],
      showAllAchievements || groupedAchievements[group].displayCondition()
    )
  }

  for (let ungrouped = 0; ungrouped < ungroupedAchievements.length; ungrouped++) {
    setAchievementIconDisplay(
      ungroupedAchievementElementIds[ungrouped],
      showAllAchievements || ungroupedAchievements[ungrouped].displayCondition()
    )
  }

  for (const progAch of progressiveAchievementKeys) {
    setAchievementIconDisplay(
      progressiveAchievementElementIds[progAch],
      showAllAchievements || progressiveAchievements[progAch].displayCondition()
    )
  }

  for (const rune of allRuneTypes) {
    if (runes[rune].isUnlocked()) {
      DOMCacheGetOrSet(`${runes[rune].key}RuneContainer`).style.display = 'flex'
      DOMCacheGetOrSet(`${runes[rune].key}RuneLockedContainer`).style.display = 'none'
    } else {
      DOMCacheGetOrSet(`${runes[rune].key}RuneContainer`).style.display = 'none'
      DOMCacheGetOrSet(`${runes[rune].key}RuneLockedContainer`).style.display = 'flex'
    }
  }

  for (const t of talismanKeys) {
    if (talismans[t].isUnlocked()) {
      DOMCacheGetOrSet(`${t}TalismanContainer`).style.display = 'flex'
    } else {
      DOMCacheGetOrSet(`${t}TalismanContainer`).style.display = 'none'
    }
  }

  document.documentElement.dataset.autoPrestige = getLevelMilestone('autoPrestige') === 1 ? 'true' : 'false'

  document.documentElement.dataset.research39 = // 3x9 Research [Crystal Building Power]
    player.researches[39] > 0 ? 'true' : 'false'

  document.documentElement.dataset.research40 = // 3x10 Research [Mythos Shard Building Power]
    player.researches[40] > 0 ? 'true' : 'false'

  document.documentElement.dataset.research46 = // 5x6 Research [Auto R.]
    player.researches[46] > 0 ? 'true' : 'false'

  document.documentElement.dataset.research130 = // 6x5 Research [Talisman Auto Fortify]
    player.researches[130] > 0 ? 'true' : 'false'

  document.documentElement.dataset.research190 = // 8x15 Research [Auto Tesseracts]
    player.researches[190] > 0 ? 'true' : 'false'

  document.documentElement.dataset.mindPalace = getShopUpgradeEffects('shopMindPalace', 'freeBuildings')
    ? 'true'
    : 'false'

  document.documentElement.dataset.offeringAuto = // Auto Offering Shop Purchase
    getShopUpgradeEffects('offeringAuto', 'autoRune') ? 'true' : 'false'

  document.documentElement.dataset.mindAltar = getShopUpgradeEffects('shopFreeRuneLevels', 'freeRuneLevels')
    ? 'true'
    : 'false'

  document.documentElement.dataset.autoRuneTargets =
    getShopUpgradeEffects('offeringAuto', 'autoRune') && player.cubeUpgrades[20] === 1 ? 'true' : 'false'

  document.documentElement.dataset.autoDivinityTargets = player.highestSingularityCount >= 15 ? 'true' : 'false'

  document.documentElement.dataset.autoBuyFragments = // Auto Fragments Buy (Singularity 40)
    player.highestSingularityCount >= 40 ? 'true' : 'false'

  const autoResearch = getShopUpgradeEffects('obtainiumAuto', 'autoResearch')

  document.documentElement.dataset.autoResearch = // Auto Research Shop Purchase
    autoResearch ? 'true' : 'false'

  document.documentElement.dataset.autoResearchMode = // Auto Research Shop Purchase Mode
    autoResearch && roombaResearchEnabled() ? 'true' : 'false'

  document.documentElement.dataset.cubeUpgrade8 = player.cubeUpgrades[8] > 0 ? 'true' : 'false'

  document.documentElement.dataset.saveOfferings = // Save Offerings
    player.highestSingularityCount > 0 ? 'true' : 'false'

  // Auto Open Cubes toggle
  document.documentElement.dataset.autoOpenCubes = player.highestSingularityCount >= 10 ? 'true' : 'false'

  document.documentElement.dataset.autoCubeUpgrades = // Auto Cube Upgrades
    player.highestSingularityCount >= 50 ? 'true' : 'false'
  document.documentElement.dataset.autoPlatonicUpgrades = // Auto Platonic Upgrades
    player.highestSingularityCount >= 50 ? 'true' : 'false'

  // Singularity confirmation toggle pic
  document.documentElement.dataset.singularityConfirmation =
    player.highestSingularityCount > 0 && player.ascensionCount > 0 ? 'true' : 'false'

  // Hepteract Confirmations toggle
  document.documentElement.dataset.hepteractConfirmation = player.highestSingularityCount > 0
      && player.challenge15Exponent >= G.challenge15Rewards.hepteractsUnlocked.requirement
    ? 'true'
    : 'false'

  document.documentElement.dataset.autoWarp = getShopUpgradeEffects('autoWarp', 'unlocked') ? 'true' : 'false'

  const octeractUnlocks = document.getElementsByClassName('octeracts') as HTMLCollectionOf<HTMLElement>
  for (const item of octeractUnlocks) { // Stuff that you need octeracts to access
    const parent = item.parentElement!
    if (parent.classList.contains('offlineStats')) {
      item.style.display = getGQUpgradeEffect('octeractUnlock', 'unlocked') ? 'flex' : 'none'
      item.setAttribute('aria-disabled', `${!getGQUpgradeEffect('octeractUnlock', 'unlocked')}`)
    } else {
      item.style.display = getGQUpgradeEffect('octeractUnlock', 'unlocked') ? 'block' : 'none'
      item.setAttribute('aria-disabled', `${!getGQUpgradeEffect('octeractUnlock', 'unlocked')}`)
    }
  }

  // Hide Challenge Subtabs until Exalts are unlocked
  document.documentElement.dataset.singChallenges = player.highestSingularityCount >= 25 ? 'true' : 'false'

  const exalt1x1Unlocks = document.getElementsByClassName('Exalt1x1') as HTMLCollectionOf<HTMLElement>
  for (const item of exalt1x1Unlocks) {
    const parent = item.parentElement!
    if (parent.classList.contains('offlineStats')) {
      item.style.display = player.singularityChallenges.noSingularityUpgrades.completions >= 1 ? 'flex' : 'none'
      item.setAttribute('aria-disabled', `${player.singularityChallenges.noSingularityUpgrades.completions < 1}`)
    } else {
      item.style.visibility = player.singularityChallenges.noSingularityUpgrades.completions >= 1 ? 'visible' : 'hidden'
      item.setAttribute('aria-disabled', `${player.singularityChallenges.noSingularityUpgrades.completions < 1}`)
    }
  }

  const exalt5x1Unlocks = document.getElementsByClassName('Exalt5x1') as HTMLCollectionOf<HTMLElement>
  for (const item of exalt5x1Unlocks) {
    const parent = item.parentElement!
    if (parent.classList.contains('offlineStats')) {
      item.style.display = player.singularityChallenges.noAmbrosiaUpgrades.completions >= 1 ? 'flex' : 'none'
      item.setAttribute('aria-disabled', `${player.singularityChallenges.noAmbrosiaUpgrades.completions < 1}`)
    } else {
      item.style.visibility = player.singularityChallenges.noAmbrosiaUpgrades.completions >= 1 ? 'visible' : 'hidden'
      item.setAttribute('aria-disabled', `${player.singularityChallenges.noAmbrosiaUpgrades.completions < 1}`)
    }
  }

  document.documentElement.dataset.singularityButton =
    player.runeLevels[RuneType.Antiquities] > 0 || player.highestSingularityCount > 0
      ? 'true'
      : 'false'

  const exalt9x1Unlocks = document.getElementsByClassName('Exalt9x1') as HTMLCollectionOf<HTMLElement>
  DOMCacheGetOrSet('blueberryUpgradeContainer').dataset.ambrosiaLayout =
    player.singularityChallenges.taxmanLastStand.completions >= 1
      ? 'purple'
      : player.singularityChallenges.noAmbrosiaUpgrades.completions >= 1
      ? 'red'
      : 'blueberry'

  for (const item of exalt9x1Unlocks) {
    const parent = item.parentElement!
    if (parent.classList.contains('offlineStats')) {
      item.style.display = player.singularityChallenges.taxmanLastStand.completions >= 1 ? 'flex' : 'none'
      item.setAttribute('aria-disabled', `${player.singularityChallenges.taxmanLastStand.completions < 1}`)
    } else {
      item.style.visibility = player.singularityChallenges.taxmanLastStand.completions >= 1 ? 'visible' : 'hidden'
      item.setAttribute('aria-disabled', `${player.singularityChallenges.taxmanLastStand.completions < 1}`)
    }
  }

  DOMCacheGetOrSet('toggleSingularitySubTab5').style.display = player.highestSingularityCount >= 25
    ? 'block'
    : 'none'
  // Hide Challenge Subtabs until Exalts are unlocked
  DOMCacheGetOrSet('challengesTabsToggle').style.display = player.highestSingularityCount >= 25
    ? ''
    : 'none'

  document.documentElement.dataset.insideSingularityChallenge = player.insideSingularityChallenge ? 'true' : 'false'

  updateHeaderModuleVisibility()

  // I'll clean this up later. Note to 2019 Platonic: Fuck you
  // note to 2019 and 2020 Platonic, you're welcome
  // note to 2019 and 2020 and 2021 Platonic, please never base anything on the order of elements ever again

  // These are currently listed in the order they were in when this was converted to use element IDs instead of
  // the ordering of the HTML elements with the class "auto".
  const automationUnlocks: Record<string, boolean> = {
    toggle1: player.upgrades[81] === 1, // Autobuyer - Coin Buildings - Tier 1 (Worker)
    toggle2: player.upgrades[82] === 1, // Autobuyer - Coin Buildings - Tier 2 (Investments)
    toggle3: player.upgrades[83] === 1, // Autobuyer - Coin Buildings - Tier 3 (Printers)
    toggle4: player.upgrades[84] === 1, // Autobuyer - Coin Buildings - Tier 4 (Coin Mints)
    toggle5: player.upgrades[85] === 1, // Autobuyer - Coin Buildings - Tier 5 (Alchemies)
    toggle6: player.upgrades[86] === 1, // Autobuyer - Coin Buildings - Accelerator
    toggle7: player.upgrades[87] === 1, // Autobuyer - Coin Buildings - Multiplier
    toggle8: player.upgrades[88] === 1, // Autobuyer - Coin Buildings - Accelerator Boost
    toggle10: getLevelMilestone('tier1CrystalAutobuy') === 1, // Autobuyer - Diamond Buildings - Tier 1 (Refineries)
    toggle11: getLevelMilestone('tier2CrystalAutobuy') === 1, // Autobuyer - Diamond Buildings - Tier 2 (Coal Plants)
    toggle12: getLevelMilestone('tier3CrystalAutobuy') === 1, // Autobuyer - Diamond Buildings - Tier 3 (Coal Rigs)
    toggle13: getLevelMilestone('tier4CrystalAutobuy') === 1, // Autobuyer - Diamond Buildings - Tier 4 (Pickaxes)
    toggle14: getLevelMilestone('tier5CrystalAutobuy') === 1, // Autobuyer - Diamond Buildings - Tier 5 (Pandora's Boxes)
    toggle15: getLevelMilestone('autoPrestige') === 1, // Feature - Diamond Buildings - Auto Prestige
    toggle16: player.upgrades[94] === 1, // Autobuyer - Mythos Buildings - Tier 1 (Augments)
    toggle17: player.upgrades[95] === 1, // Autobuyer - Mythos Buildings - Tier 2 (Enchantments)
    toggle18: player.upgrades[96] === 1, // Autobuyer - Mythos Buildings - Tier 3 (Wizards)
    toggle19: player.upgrades[97] === 1, // Autobuyer - Mythos Buildings - Tier 4 (Oracles)
    toggle20: player.upgrades[98] === 1, // Autobuyer - Mythos Buildings - Tier 5 (Grandmasters)
    toggle21: player.upgrades[89] === 1, // Feature - Mythos Buildings - Auto Transcend
    toggle22: player.cubeUpgrades[7] === 1, // Autobuyer - Particle Buildings - Tier 1 (Protons)
    toggle23: player.cubeUpgrades[7] === 1, // Autobuyer - Particle Buildings - Tier 2 (Elements)
    toggle24: player.cubeUpgrades[7] === 1, // Autobuyer - Particle Buildings - Tier 3 (Pulsars)
    toggle25: player.cubeUpgrades[7] === 1, // Autobuyer - Particle Buildings - Tier 4 (Quasars)
    toggle26: player.cubeUpgrades[7] === 1, // Autobuyer - Particle Buildings - Tier 5 (Galactic Nuclei)
    toggle27: player.researches[46] === 1, // Feature - Particle Buildings - Auto Reincarnate
    coinAutoUpgrade: player.upgrades[91] === 1, // Feature - Upgrades - Auto Buy Coin Upgrades
    prestigeAutoUpgrade: player.upgrades[92] === 1, // Feature - Upgrades - Auto Buy Diamond Upgrades
    transcendAutoUpgrade: player.upgrades[99] === 1, // Feature - Upgrades - Auto Buy Mythos Upgrades
    generatorsAutoUpgrade: player.upgrades[90] === 1, // Feature - Upgrades - Auto Buy Generator Upgrades
    toggle9: player.unlocks.prestige, // Feature - Upgrades - Hover to Buy
    toggle28: player.prestigeCount > 0 || player.reincarnationCount > 0, // Settings - Confirmations - Prestige
    toggle29: player.transcendCount > 0 || player.reincarnationCount > 0, // Settings - Confirmations - Transcension
    toggle30: player.reincarnationCount > 0, // Settings - Confirmations - Reincarnation
    toggle31: player.ascensionCount > 0, // Settings - Confirmations - Ascension and Asc. Challenge
    toggle32: getAchievementReward('antSacrificeUnlock'), // Settings - Confirmations - Ant Sacrifice
    toggle33: player.highestSingularityCount > 0 && player.ascensionCount > 0, // Settings - Confirmations - Singularity
    toggle34: player.unlocks.coinfour, // Achievements - Notifications
    toggle35: player.challenge15Exponent >= G.challenge15Rewards.hepteractsUnlocked.requirement
      && player.highestSingularityCount > 0, // Hepteracts - Notifications
    toggle36: player.highestSingularityCount >= 15, // Auto Blessings
    toggle37: player.highestSingularityCount >= 15, // Auto Spirits
    toggle38: player.highestSingularityCount > 0, // Researchs Hover to Buy
    toggle39: player.unlocks.prestige, // Hotkeys
    toggle40: player.unlocks.prestige, // Number Hotkeys
    toggle41: isCorruptionLoadoutUnlocked(), // Loadouts Notify
    toggle42: player.highestSingularityCount >= 6, // Potion Autogenerator for Offering Potions
    toggle43: player.highestSingularityCount >= 6, // Potion Autogenerator for Obtainium Potions
    toggle44: getShopUpgradeEffects('offeringAuto', 'autoRune') // Auto Runes
  }

  Object.keys(automationUnlocks).forEach((key) => {
    const el = DOMCacheGetOrSet(key) as HTMLElement | null
    if (el === null) {
      console.error(`Automation unlock failed to find element with ID '${key}'.`)
      return
    }

    el.style.display = automationUnlocks[key] ? 'block' : 'none'
  })

  updateBuildingAutomationButtons()

  // Messages subtab visibility - only show when there are unread messages
  document.documentElement.dataset.unreadMessages = hasUnreadMessages() ? 'true' : 'false'

  revealCorruptions()
}

export const htmlInserts = () => {
  // ALWAYS Update these, for they are the most important resources
  for (let i = 0; i < htmlInsertPlayerRequirements.length; i++) {
    const value = player[htmlInsertPlayerRequirements[i]]
    const text = format(value instanceof Decimal ? value : value.valueOf(), 0, false, false)
    const dom = DOMCacheGetOrSet(htmlInsertDomRequirements[i])
    if (dom.textContent !== text) {
      dom.textContent = text
    }
  }

  updateChallengeProgress()
  updateAscensionStats()
  updateHeaderConsumables()
  updateHeaderInfo()
  updateHeaderAmbrosia()
  updateHeaderLoadouts()

  visualUpdate(G.currentTab)

  for (const element of fitTextElements) {
    const fittedText = fittedTexts.get(element)
    if (fittedText !== undefined && fittedText !== element.textContent) {
      pendingFitTexts.add(element)
    }
  }
  requestFitTexts()
}

// TODO(not @KhafraDev): cache the elements and stop getting them every time?
export const buttoncolorchange = () => {
  DOMCacheGetOrSet('prestigebtn').style.backgroundColor = player.toggles[15] && getLevelMilestone('autoPrestige') === 1
    ? 'var(--green-background-color)'
    : ''

  DOMCacheGetOrSet('transcendbtn').style.backgroundColor =
    player.toggles[21] && player.upgrades[89] > 0.5 && (player.currentChallenge.transcension === 0)
      ? 'var(--green-background-color)'
      : ''

  DOMCacheGetOrSet('reincarnatebtn').style.backgroundColor = player.toggles[27] && player.researches[46] > 0.5
      && (player.currentChallenge.transcension === 0 && player.currentChallenge.reincarnation === 0)
    ? 'var(--green-background-color)'
    : ''

  DOMCacheGetOrSet('challengebtn').style.backgroundColor = player.currentChallenge.transcension === 0
    ? ''
    : 'var(--purple-background-color)'

  DOMCacheGetOrSet('reincarnatechallengebtn').style.backgroundColor = player.currentChallenge.reincarnation === 0
    ? ''
    : 'var(--purple-background-color)'

  DOMCacheGetOrSet('ascendChallengeBtn').style.backgroundColor = player.currentChallenge.ascension === 0
    ? ''
    : 'var(--purple-background-color)'

  DOMCacheGetOrSet('ascendbtn').style.backgroundColor = isAutoAscendRunning() ? 'var(--green-background-color)' : ''

  DOMCacheGetOrSet('singularitybtn').style.filter = player.runeLevels[RuneType.Antiquities] > 0
    ? ''
    : 'contrast(1.25) sepia(1) grayscale(0.25)'

  // Notify new players the reset
  if (player.toggles[33] && player.highestSingularityCount === 0) {
    if (player.toggles[28] && !player.unlocks.prestige) {
      DOMCacheGetOrSet('prestigebtn').style.boxShadow = player.coinsThisPrestige.gte(G.d1e16)
        ? 'cyan 0px 0px 10px 2px'
        : ''
    }
    if (player.toggles[29] && !player.unlocks.transcend) {
      DOMCacheGetOrSet('transcendbtn').style.boxShadow = player.coinsThisTranscension.gte(G.d1e100)
        ? 'plum 0px 0px 10px 2px'
        : ''
    }
    if (player.toggles[30] && !player.unlocks.reincarnate) {
      DOMCacheGetOrSet('reincarnatebtn').style.boxShadow = player.transcendShards.gte(G.d1e300)
        ? 'greenyellow 0px 0px 10px 2px'
        : ''
    }
    if (player.toggles[31] && player.ascensionCount === 0) {
      DOMCacheGetOrSet('ascendbtn').style.boxShadow = player.challengecompletions[10] > 0
        ? 'orange 0px 0px 10px 2px'
        : ''
    }
  }

  if (G.currentTab === Tabs.Buildings && G.buildingSubTab === 'coin') {
    const a = DOMCacheGetOrSet('buycoin1')
    const b = DOMCacheGetOrSet('buycoin2')
    const c = DOMCacheGetOrSet('buycoin3')
    const d = DOMCacheGetOrSet('buycoin4')
    const e = DOMCacheGetOrSet('buycoin5')
    const f = DOMCacheGetOrSet('buyaccelerator')
    const g = DOMCacheGetOrSet('buymultiplier')
    const h = DOMCacheGetOrSet('buyacceleratorboost')
    a.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[1] || player.upgrades[81] === 0)
        && player.coins.gte(getBuildingCost('coin', CoinBuilding.Workers))
    )
    b.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[2] || player.upgrades[82] === 0)
        && player.coins.gte(getBuildingCost('coin', CoinBuilding.Investments))
    )
    c.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[3] || player.upgrades[83] === 0)
        && player.coins.gte(getBuildingCost('coin', CoinBuilding.Printers))
    )
    d.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[4] || player.upgrades[84] === 0)
        && player.coins.gte(getBuildingCost('coin', CoinBuilding.CoinMints))
    )
    e.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[5] || player.upgrades[85] === 0)
        && player.coins.gte(getBuildingCost('coin', CoinBuilding.Alchemies))
    )
    f.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[6] || player.upgrades[86] === 0) && player.coins.gte(getBuildingCost('accelerator'))
    )
    g.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[7] || player.upgrades[87] === 0) && player.coins.gte(getBuildingCost('multiplier'))
    )
    h.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[8] || player.upgrades[88] === 0)
        && player.prestigePoints.gte(getBuildingCost('acceleratorBoost'))
    )
  }

  if (G.currentTab === Tabs.Buildings && G.buildingSubTab === 'diamond') {
    const a = DOMCacheGetOrSet('buydiamond1')
    const b = DOMCacheGetOrSet('buydiamond2')
    const c = DOMCacheGetOrSet('buydiamond3')
    const d = DOMCacheGetOrSet('buydiamond4')
    const e = DOMCacheGetOrSet('buydiamond5')
    const f = DOMCacheGetOrSet('buycrystalupgrade1')
    const g = DOMCacheGetOrSet('buycrystalupgrade2')
    const h = DOMCacheGetOrSet('buycrystalupgrade3')
    const i = DOMCacheGetOrSet('buycrystalupgrade4')
    const j = DOMCacheGetOrSet('buycrystalupgrade5')
    a.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[10] || getLevelMilestone('tier1CrystalAutobuy') === 0)
        && player.prestigePoints.gte(getBuildingCost('diamond', DiamondBuilding.Refineries))
    )
    b.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[11] || getLevelMilestone('tier2CrystalAutobuy') === 0)
        && player.prestigePoints.gte(getBuildingCost('diamond', DiamondBuilding.CoalPlants))
    )
    c.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[12] || getLevelMilestone('tier3CrystalAutobuy') === 0)
        && player.prestigePoints.gte(getBuildingCost('diamond', DiamondBuilding.CoalRigs))
    )
    d.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[13] || getLevelMilestone('tier4CrystalAutobuy') === 0)
        && player.prestigePoints.gte(getBuildingCost('diamond', DiamondBuilding.Pickaxes))
    )
    e.classList.toggle(
      'buildingPurchaseBtnAvailable',
      (!player.toggles[14] || getLevelMilestone('tier5CrystalAutobuy') === 0)
        && player.prestigePoints.gte(getBuildingCost('diamond', DiamondBuilding.PandorasBoxes))
    )
    let k = 0
    if (player.upgrades[73] === 1 && player.currentChallenge.reincarnation !== 0) {
      k += 10
    }

    if (getLevelMilestone('tier1CrystalAutobuy') === 0) {
      f.style.backgroundColor = player.prestigeShards.gte(
          Decimal.pow(
            10,
            G.crystalUpgradesCost[0] - getRuneEffects(RuneType.Prism, 'costDivisorLog10')
              + G.crystalUpgradeCostIncrement[0] * Math.floor(Math.pow(player.crystalUpgrades[0] + 0.5 - k, 2) / 2)
          )
        )
        ? 'var(--purple-background-color)'
        : ''
    } else {
      f.style.backgroundColor = 'var(--green-background-color)'
    }
    if (getLevelMilestone('tier2CrystalAutobuy') === 0) {
      g.style.backgroundColor = player.prestigeShards.gte(
          Decimal.pow(
            10,
            G.crystalUpgradesCost[1] - getRuneEffects(RuneType.Prism, 'costDivisorLog10')
              + G.crystalUpgradeCostIncrement[1] * Math.floor(Math.pow(player.crystalUpgrades[1] + 0.5 - k, 2) / 2)
          )
        )
        ? 'var(--purple-background-color)'
        : ''
    } else {
      g.style.backgroundColor = 'var(--green-background-color)'
    }
    if (getLevelMilestone('tier3CrystalAutobuy') === 0) {
      h.style.backgroundColor = player.prestigeShards.gte(
          Decimal.pow(
            10,
            G.crystalUpgradesCost[2] - getRuneEffects(RuneType.Prism, 'costDivisorLog10')
              + G.crystalUpgradeCostIncrement[2] * Math.floor(Math.pow(player.crystalUpgrades[2] + 0.5 - k, 2) / 2)
          )
        )
        ? 'var(--purple-background-color)'
        : ''
    } else {
      h.style.backgroundColor = 'var(--green-background-color)'
    }
    if (getLevelMilestone('tier4CrystalAutobuy') === 0) {
      if (
        player.prestigeShards.gte(
          Decimal.pow(
            10,
            G.crystalUpgradesCost[3] - getRuneEffects(RuneType.Prism, 'costDivisorLog10')
              + G.crystalUpgradeCostIncrement[3] * Math.floor(Math.pow(player.crystalUpgrades[3] + 0.5 - k, 2) / 2)
          )
        )
      ) {
        i.style.backgroundColor = 'var(--purple-background-color)'
      } else {
        i.style.backgroundColor = ''
      }
    } else {
      i.style.backgroundColor = 'var(--green-background-color)'
    }
    if (getLevelMilestone('tier5CrystalAutobuy') === 0) {
      if (
        player.prestigeShards.gte(
          Decimal.pow(
            10,
            G.crystalUpgradesCost[4] - getRuneEffects(RuneType.Prism, 'costDivisorLog10')
              + G.crystalUpgradeCostIncrement[4] * Math.floor(Math.pow(player.crystalUpgrades[4] + 0.5 - k, 2) / 2)
          )
        )
      ) {
        j.style.backgroundColor = 'var(--purple-background-color)'
      } else {
        j.style.backgroundColor = ''
      }
    } else {
      j.style.backgroundColor = 'var(--green-background-color)'
    }
  }

  if (G.currentTab === Tabs.Runes) {
    if (getActiveSubTab() === 0) {
      const zero = new Decimal()
      for (const rune of allRuneTypes) {
        if (player.offerings.gt(zero)) {
          DOMCacheGetOrSet(`${runes[rune].key}RuneSacrifice`).classList.add('runeButtonAvailable')
        } else {
          DOMCacheGetOrSet(`${runes[rune].key}RuneSacrifice`).classList.remove('runeButtonAvailable')
        }
      }
    }
    if (getActiveSubTab() === 1) {
      const a = DOMCacheGetOrSet('buyTalismanItem1')
      const b = DOMCacheGetOrSet('buyTalismanItem2')
      const c = DOMCacheGetOrSet('buyTalismanItem3')
      const d = DOMCacheGetOrSet('buyTalismanItem4')
      const e = DOMCacheGetOrSet('buyTalismanItem5')
      const f = DOMCacheGetOrSet('buyTalismanItem6')
      const g = DOMCacheGetOrSet('buyTalismanItem7')
      const arr = [a, b, c, d, e, f, g]
      for (let i = 0; i < arr.length; i++) {
        if (
          player.obtainium.gte(G.talismanResourceObtainiumCosts[i])
          && player.offerings.gte(G.talismanResourceOfferingCosts[i])
        ) {
          arr[i].classList.add('talisminBtnAvailable')
        } else {
          arr[i].classList.remove('talisminBtnAvailable')
        }
      }
    }
  }

  if (G.currentTab === Tabs.Buildings && G.buildingSubTab === 'mythos') {
    for (let i = 1; i <= 5; i++) {
      const toggle = player.toggles[i + 15]
      const mythos = getBuildingCost('mythos', i - 1 as ZeroToFour)
      if ((!toggle || !player.upgrades[93 + i]) && player.transcendPoints.gte(mythos)) {
        DOMCacheGetOrSet(`buymythos${i}`).classList.add('buildingPurchaseBtnAvailable')
      } else {
        DOMCacheGetOrSet(`buymythos${i}`).classList.remove('buildingPurchaseBtnAvailable')
      }
    }
  }

  if (G.currentTab === Tabs.Buildings && G.buildingSubTab === 'particle') {
    for (let i = 1; i <= 5; i++) {
      const costParticles = getBuildingCost('particle', i - 1 as ZeroToFour)
      if (player.reincarnationPoints.gte(costParticles)) {
        DOMCacheGetOrSet(`buyparticles${i}`).classList.add('buildingPurchaseBtnAvailable')
      } else {
        DOMCacheGetOrSet(`buyparticles${i}`).classList.remove('buildingPurchaseBtnAvailable')
      }
    }
  }

  if (G.currentTab === Tabs.Buildings && G.buildingSubTab === 'tesseract') {
    for (let i = 1; i <= 5; i++) {
      if (player.wowTesseracts >= getTesseractBuildingCost(i as OneToFive)) {
        DOMCacheGetOrSet(`buyTesseracts${i}`).classList.add('buildingPurchaseBtnAvailable')
      } else {
        DOMCacheGetOrSet(`buyTesseracts${i}`).classList.remove('buildingPurchaseBtnAvailable')
      }
    }
    for (let i = 1; i <= 8; i++) {
      if (player.researches[175] >= 1) {
        DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.remove('constUpgradeAvailable')
        DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.add('constUpgradeAuto')
      } else {
        DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.remove('constUpgradeAuto')
        if (player.ascendShards.gte(Decimal.pow(10, player.constantUpgrades[i]!).times(G.constUpgradeCosts[i]!))) {
          DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.add('constUpgradeAvailable')
        } else {
          DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.remove('constUpgradeAvailable')
        }
      }
    }

    for (let i = 9; i <= 10; i++) {
      if (player.researches[175] >= 1 || player.constantUpgrades[i]! >= 1) {
        DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.remove('constUpgradeAvailable')
        DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.add('constUpgradeAuto')
      } else {
        DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.remove('constUpgradeAuto')
        if (player.ascendShards.gte(Decimal.pow(10, player.constantUpgrades[i]!).times(G.constUpgradeCosts[i]!))) {
          DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.add('constUpgradeAvailable')
        } else {
          DOMCacheGetOrSet(`buyConstantUpgrade${i}`).classList.remove('constUpgradeAvailable')
        }
      }
    }
  }

  if (G.currentTab === Tabs.AntHill) {
    for (let ant = AntProducers.Workers; ant <= LAST_ANT_PRODUCER; ant++) {
      const antCost = getCostNextAnt(ant)
      if (player.ants.crumbs.gte(antCost)) {
        DOMCacheGetOrSet(`anttier${ant + 1}`).classList.add('antTierBtnAvailable')
      } else {
        DOMCacheGetOrSet(`anttier${ant + 1}`).classList.remove('antTierBtnAvailable')
      }

      const antMasteryBuyable = canBuyAntMastery(ant)
      const antMasteryElement = DOMCacheGetOrSet(`antMastery${ant + 1}`)
      if (antMasteryBuyable) {
        antMasteryElement.classList.add('antMasteryBtnAvailable')
      } else {
        antMasteryElement.classList.remove('antMasteryBtnAvailable')
      }
    }
    for (let upgrade = AntUpgrades.AntSpeed; upgrade <= LAST_ANT_UPGRADE; upgrade++) {
      const element = DOMCacheGetOrSet(`antUpgrade${upgrade + 1}`)
      const cost = getCostNextAntUpgrade(upgrade)
      if (player.ants.crumbs.gte(cost)) {
        element.classList.add('antUpgradeBtnAvailable')
      } else {
        element.classList.remove('antUpgradeBtnAvailable')
      }
    }
  }
}

export const updateChallengeDisplay = () => {
  // Sets background colors on load/challenge initiation
  for (let k = 1; k <= 15; k++) {
    const el = DOMCacheGetOrSet(`challenge${k}`)
    el.classList.remove('challengeActive')
    if (player.currentChallenge.transcension === k) {
      el.classList.add('challengeActive')
    }
    if (player.currentChallenge.reincarnation === k) {
      el.classList.add('challengeActive')
    }
    if (player.currentChallenge.ascension === k) {
      el.classList.add('challengeActive')
    }
  }
  // Corrects HTML on retry challenges button
  if (player.retrychallenges) {
    DOMCacheGetOrSet('retryChallenge').textContent = i18next.t('challenges.retryChallengesOn')
  } else {
    DOMCacheGetOrSet('retryChallenge').textContent = i18next.t('challenges.retryChallengesOff')
  }
  for (let k = 1; k <= 15; k++) {
    updateChallengeLevel(k)
  }
}

export const updateChallengeLevel = (k: number) => {
  const el = DOMCacheGetOrSet(`challenge${k}level`)
  const maxChallenges = getMaxChallenges(k)

  if (k === 15) {
    el.textContent = format(player.challenge15Exponent, 0, false, false)
  } else {
    el.textContent = `${player.challengecompletions[k]}/${maxChallenges}`
  }
}

/*export const updateAchievementBG = () => {
  // When loading/importing, the game needs to correctly update achievement backgrounds.
  for (let i = 1; i <= 280; i++) { // Initiates by setting all to default
    DOMCacheGetOrSet(`ach${i}`).classList.remove('green-background')
  }
  const fixDisplay1 = document.getElementsByClassName('purpleach') as HTMLCollectionOf<HTMLElement>
  const fixDisplay2 = document.getElementsByClassName('redach') as HTMLCollectionOf<HTMLElement>
  for (let i = 0; i < fixDisplay1.length; i++) {
    fixDisplay1[i].style.backgroundColor = 'var(--purple-background-color)' // Sets the appropriate achs to purple
  }
  for (let i = 0; i < fixDisplay2.length; i++) {
    fixDisplay2[i].style.backgroundColor = 'var(--maroon-background-color)' // Sets the appropriate achs to maroon (red)
  }
  for (let i = 1; i < 281; i++) {
    if (player.achievements[i] > 0.5) {
      achievementaward(i) // This sets all completed ach to green
    }
  }
} */

const corruptionSubtabPanels = {
  stats: 'corruptionStats',
  tokens: 'corruptionTokens',
  autoAscend: 'autoAscensions'
} as const

export const showCorruptionSubtab = (subTabID: string) => {
  for (const [id, panel] of Object.entries(corruptionSubtabPanels)) {
    DOMCacheGetOrSet(panel).style.display = id === subTabID ? 'flex' : 'none'
  }
}

const updateAscensionStats = () => {
  let t = player.ascensionCounter
  // Division by 0 is not defined
  if (t === 0) {
    t = 1
  }
  const ascensionRewards = CalcCorruptionStuff()
  const addedAsteriskHalfMind = getGQUpgradeEffect('halfMind', 'unlocked')
  const addedAsteriskOneMind = getGQUpgradeEffect('oneMind', 'unlocked')
  const fillers: Record<string, string> = {
    ascLen: formatTimeShort(
      cycleWhileEditing([false, true], player.ascStatToggles[6])
        ? player.ascensionCounter
        : player.ascensionCounterReal,
      0
    ),
    ascCubes: format(ascensionRewards.wowCubes * (player.ascStatToggles[1] ? 1 : 1 / t), 2, false, false),
    ascTess: format(ascensionRewards.wowTesseracts * (player.ascStatToggles[2] ? 1 : 1 / t), 2, false, false),
    ascHyper: format(ascensionRewards.wowHypercubes * (player.ascStatToggles[3] ? 1 : 1 / t), 2, false, false),
    ascPlatonic: format(ascensionRewards.wowPlatonicCubes * (player.ascStatToggles[4] ? 1 : 1 / t), 2, false, false),
    ascHepteract: format(ascensionRewards.wowHepteracts * (player.ascStatToggles[5] ? 1 : 1 / t), 2, false, false),
    ascC10: format(player.challengecompletions[10]),
    ascTimeAccel: `${format(calculateGlobalSpeedMult(), 3, false, false)}x${addedAsteriskHalfMind ? '*' : ''}`,
    ascAscensionTimeAccel: `${format(calculateAscensionSpeedMult(), 3, false, false)}x${
      addedAsteriskOneMind ? '*' : ''
    }`,
    ascSingularityCount: format(player.singularityCount),
    ascSingLen: formatTimeShort(player.singularityCounter),
    ascSingChallengeLen: formatTimeShort(player.singChallengeTimer)
  }
  for (const key in fillers) {
    const dom = DOMCacheGetOrSet(key)
    if (dom.textContent !== fillers[key]) {
      dom.textContent = fillers[key]
    }
    if (key === 'ascSingChallengeLen') {
      if (
        player.singularityChallenges.limitedTime.enabled
        && player.singChallengeTimer > calculateExalt6TimeLimit(player.singularityChallenges.limitedTime.completions)
      ) {
        dom.style.color = 'var(--red-color)'
      } else {
        dom.style.color = 'var(--white-color)'
      }
    }
  }
}

class AsyncQueue {
  #items: {
    action: () => Promise<unknown>
    resolve: (value: unknown) => void
    reject: (err: Error) => void
  }[] = []
  #pending = false

  enqueue<T> (action: () => Promise<T>): Promise<T> {
    return new Promise((resolve: (value: unknown) => void, reject) => {
      this.#items.push({ action, resolve, reject })
      this.dequeue()
    }) as Promise<T>
  }

  async dequeue () {
    if (this.#pending) return false

    const item = this.#items.shift()
    if (!item) return false

    try {
      this.#pending = true

      const payload = await item.action()
      item.resolve(payload)
    } catch (e) {
      item.reject(e as Error)
    } finally {
      this.#pending = false
      closeDialog(DOMCacheGetOrSet('confirmationBox'))
      this.dequeue()
    }

    return true
  }
}

const queue = new AsyncQueue()

export const Confirm = async (text: string) =>
  queue.enqueue(() => {
    const conf = DOMCacheGetOrSet('confirmationBox')
    const confWrap = DOMCacheGetOrSet('confirmWrapper')
    const popup = DOMCacheGetOrSet('confirm')
    const overlay = DOMCacheGetOrSet('transparentBG')
    const ok = DOMCacheGetOrSet('ok_confirm')
    const cancel = DOMCacheGetOrSet('cancel_confirm')

    DOMCacheGetOrSet('alertWrapper').style.display = 'none'
    DOMCacheGetOrSet('promptWrapper').style.display = 'none'
    DOMCacheGetOrSet('purchasePromptWrapper').style.display = 'none'
    DOMCacheGetOrSet('infoAlertWrapper').style.display = 'none'

    conf.style.display = 'block'
    confWrap.style.display = 'block'
    overlay.style.display = 'block'
    popup.querySelector('p')!.textContent = text
    openDialog(conf, popup)

    const p = createDeferredPromise<boolean>()

    // IF you clean up the typing here also clean up PromptCB
    const listener = ({ target }: MouseEvent | { target: HTMLElement }) => {
      const targetEl = target as HTMLButtonElement
      ok.removeEventListener('click', listener)
      cancel.removeEventListener('click', listener)
      popup.removeEventListener('keydown', kbListener)

      conf.style.display = 'none'
      confWrap.style.display = 'none'
      overlay.style.display = 'none'

      p.resolve(targetEl === ok)
    }

    const kbListener = (e: KeyboardEvent) => {
      if (e.repeat) return

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        const target = e.target instanceof HTMLButtonElement ? e.target : ok
        listener({ target })
      } else if (e.key === 'Escape') {
        listener({ target: cancel })
      }
    }

    ok.addEventListener('click', listener, { once: true })
    cancel.addEventListener('click', listener, { once: true })
    popup.addEventListener('keydown', kbListener)

    return p.promise
  })

export const Alert = (text: string): Promise<void> =>
  queue.enqueue(() => {
    const conf = DOMCacheGetOrSet('confirmationBox')
    const alertWrap = DOMCacheGetOrSet('alertWrapper')
    const overlay = DOMCacheGetOrSet('transparentBG')
    const popup = DOMCacheGetOrSet('alert')
    const ok = DOMCacheGetOrSet('ok_alert')

    DOMCacheGetOrSet('confirmWrapper').style.display = 'none'
    DOMCacheGetOrSet('promptWrapper').style.display = 'none'
    DOMCacheGetOrSet('purchasePromptWrapper').style.display = 'none'
    DOMCacheGetOrSet('infoAlertWrapper').style.display = 'none'

    conf.style.display = 'block'
    alertWrap.style.display = 'block'
    overlay.style.display = 'block'
    popup.querySelector('p')!.innerHTML = text
    openDialog(conf, popup)

    const p = createDeferredPromise<void>()

    const listener = () => {
      ok.removeEventListener('click', listener)
      popup.removeEventListener('keydown', kbListener)

      conf.style.display = 'none'
      alertWrap.style.display = 'none'
      overlay.style.display = 'none'
      p.resolve()
    }

    const kbListener = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Escape' && e.target instanceof HTMLAnchorElement)) return

      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault()
        listener()
      }
    }

    ok.addEventListener('click', listener, { once: true })
    popup.addEventListener('keydown', kbListener)

    return p.promise
  })

export interface InfoAlertSection {
  label: string
  html: () => string
}

export const infoAlertTableHTML = (headers: string[], rowsHTML: string) =>
  `<table class="freeUpgradeInfoTable">
    <thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead>
    <tbody>${rowsHTML}</tbody>
  </table>`

export const infoAlertInactiveHTML = (text: string) => `<span class="freeUpgradeInfoInactive">${text}</span>`

export const InfoAlert = (title: string, content: string | InfoAlertSection[]): Promise<void> =>
  queue.enqueue(() => {
    const conf = DOMCacheGetOrSet('confirmationBox')
    const infoWrap = DOMCacheGetOrSet('infoAlertWrapper')
    const overlay = DOMCacheGetOrSet('transparentBG')
    const popup = DOMCacheGetOrSet('infoAlert')
    const ok = DOMCacheGetOrSet('ok_infoAlert')
    const sectionBar = DOMCacheGetOrSet('infoAlertSections')
    const body = DOMCacheGetOrSet('infoAlertBody')

    DOMCacheGetOrSet('alertWrapper').style.display = 'none'
    DOMCacheGetOrSet('confirmWrapper').style.display = 'none'
    DOMCacheGetOrSet('promptWrapper').style.display = 'none'
    DOMCacheGetOrSet('purchasePromptWrapper').style.display = 'none'

    const sections = typeof content === 'string' ? [] : content
    const selectSection = (index: number) => {
      body.innerHTML = sections[index].html()
      sectionBar.querySelectorAll('button').forEach((button, i) => {
        button.setAttribute('aria-pressed', `${i === index}`)
      })
    }

    sectionBar.innerHTML = sections.map((section, i) =>
      `<button type="button" data-section="${i}" aria-pressed="false">${section.label}</button>`
    ).join('')
    sectionBar.style.display = sections.length > 0 ? '' : 'none'

    if (typeof content === 'string') {
      body.innerHTML = content
    } else {
      selectSection(0)
    }

    conf.classList.add('infoConfirmation')
    conf.style.display = 'block'
    infoWrap.style.display = 'block'
    overlay.style.display = 'block'
    DOMCacheGetOrSet('infoAlertTitle').textContent = title
    openDialog(conf, popup)

    const p = createDeferredPromise<void>()

    const sectionListener = (e: MouseEvent) => {
      const button = e.target instanceof Element ? e.target.closest('button') : null
      if (button?.dataset.section !== undefined) {
        selectSection(Number(button.dataset.section))
      }
    }

    const listener = () => {
      ok.removeEventListener('click', listener)
      popup.removeEventListener('keydown', kbListener)
      sectionBar.removeEventListener('click', sectionListener)

      conf.style.display = 'none'
      infoWrap.style.display = 'none'
      overlay.style.display = 'none'
      conf.classList.remove('infoConfirmation')
      sectionBar.innerHTML = ''
      p.resolve()
    }

    const kbListener = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Escape' && e.target instanceof HTMLAnchorElement)) return

      if (e.key !== 'Escape' && e.target instanceof Node && sectionBar.contains(e.target)) {
        return
      }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault()
        listener()
      }
    }

    ok.addEventListener('click', listener, { once: true })
    popup.addEventListener('keydown', kbListener)
    sectionBar.addEventListener('click', sectionListener)

    return p.promise
  })

export const Prompt = (text: string, defaultValue?: string): Promise<string | null> =>
  queue.enqueue(() => {
    const conf = DOMCacheGetOrSet('confirmationBox')
    const confWrap = DOMCacheGetOrSet('promptWrapper')
    const overlay = DOMCacheGetOrSet('transparentBG')
    const popup = DOMCacheGetOrSet('prompt')
    const ok = DOMCacheGetOrSet('ok_prompt')
    const cancel = DOMCacheGetOrSet('cancel_prompt')

    DOMCacheGetOrSet('alertWrapper').style.display = 'none'
    DOMCacheGetOrSet('confirmWrapper').style.display = 'none'
    DOMCacheGetOrSet('purchasePromptWrapper').style.display = 'none'
    DOMCacheGetOrSet('infoAlertWrapper').style.display = 'none'

    conf.style.display = 'block'
    confWrap.style.display = 'block'
    overlay.style.display = 'block'
    popup.querySelector('label')!.textContent = text
    if (defaultValue) {
      popup.querySelector('input')!.placeholder = defaultValue
    }
    openDialog(conf, popup.querySelector('input')!)

    const p = createDeferredPromise<string | null>()

    // kinda disgusting types but whatever
    const listener = ({ target }: MouseEvent | { target: HTMLElement }) => {
      const targetEl = target as HTMLButtonElement
      const el = targetEl.parentNode!.querySelector('input')!

      ok.removeEventListener('click', listener)
      cancel.removeEventListener('click', listener)
      popup.removeEventListener('keydown', kbListener)

      conf.style.display = 'none'
      confWrap.style.display = 'none'
      overlay.style.display = 'none'

      p.resolve(targetEl.id === ok.id ? el.value || el.placeholder : null)

      el.value = el.textContent = el.placeholder = ''
      popup.querySelector('input')!.blur()
    }

    const kbListener = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing) return

      if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
        e.preventDefault()
        listener({ target: ok })
      } else if (e.key === 'Escape') {
        e.preventDefault()
        listener({ target: cancel })
      }
    }

    ok.addEventListener('click', listener, { once: true })
    cancel.addEventListener('click', listener, { once: true })
    popup.addEventListener('keydown', kbListener)

    return p.promise
  })

type PurchasePromptText = {
  title: string
  detail: string
  hint: string
  amountLabel: string
  costLabel: string
  summaryKey: string
  affordableKey: string
  unavailable: string
  getValue?: (levels: number) => number
}

/** Buy levels of Singularity-tier upgrades by level count or resource budget. */
export const PurchasePrompt = (
  options: SingularityUpgradePurchaseOptions & {
    title: string
    getLevel: () => number
    getMaxLevel: () => number
    resource: 'goldenQuarks' | 'octeracts' | 'ambrosia' | 'redAmbrosia' | 'purpleAmbrosia'
  }
) =>
  openPurchasePrompt(options, () => ({
    title: options.title,
    detail: i18next.t('general.levelWithRatio', {
      level: format(options.getLevel(), 0, true),
      max: format(options.getMaxLevel(), 0, true)
    }),
    hint: i18next.t('general.purchasePrompt.hint'),
    amountLabel: i18next.t('general.purchasePrompt.levels'),
    costLabel: i18next.t(`general.purchasePrompt.resource.${options.resource}`),
    summaryKey: `general.purchasePrompt.summary.${options.resource}`,
    affordableKey: `general.purchasePrompt.affordable.${options.resource}`,
    unavailable: i18next.t('general.purchasePrompt.unavailable')
  }))

export const StockPurchasePrompt = (options: SingularityUpgradePurchaseOptions & { getStockValue: () => number }) =>
  openPurchasePrompt(options, () => ({
    title: i18next.t('shop.goldenQuarkStockMarket.name'),
    detail: i18next.t('shop.goldenQuarkStockMarket.prompt.value', { amount: format(options.getStockValue(), 2, true) }),
    hint: i18next.t('shop.goldenQuarkStockMarket.prompt.hint'),
    amountLabel: i18next.t('shop.goldenQuarkStockMarket.prompt.stocks'),
    costLabel: i18next.t('shop.goldenQuarkStockMarket.prompt.quarks'),
    summaryKey: 'shop.goldenQuarkStockMarket.prompt.summary',
    affordableKey: 'shop.goldenQuarkStockMarket.prompt.affordable',
    unavailable: i18next.t('shop.goldenQuarkStockMarket.prompt.unavailable'),
    getValue: (stocks) => stocks * options.getStockValue()
  }))

const openPurchasePrompt = (
  options: SingularityUpgradePurchaseOptions,
  getText: () => PurchasePromptText
): Promise<SingularityUpgradePurchaseQuote | null> =>
  queue.enqueue(() => {
    const text = getText()
    const conf = DOMCacheGetOrSet('confirmationBox')
    const confWrap = DOMCacheGetOrSet('purchasePromptWrapper')
    const overlay = DOMCacheGetOrSet('transparentBG')
    const ok = DOMCacheGetOrSet('ok_purchasePrompt') as HTMLButtonElement
    const cancel = DOMCacheGetOrSet('cancel_purchasePrompt')
    const levels = DOMCacheGetOrSet('purchasePromptLevels') as HTMLInputElement
    const cost = DOMCacheGetOrSet('purchasePromptCost') as HTMLInputElement
    const summary = DOMCacheGetOrSet('purchasePromptSummary')

    DOMCacheGetOrSet('alertWrapper').style.display = 'none'
    DOMCacheGetOrSet('confirmWrapper').style.display = 'none'
    DOMCacheGetOrSet('promptWrapper').style.display = 'none'
    DOMCacheGetOrSet('infoAlertWrapper').style.display = 'none'

    conf.classList.add('purchaseConfirmation')
    conf.style.display = 'block'
    confWrap.style.display = 'block'
    overlay.style.display = 'block'
    DOMCacheGetOrSet('purchasePromptTitle').textContent = text.title
    DOMCacheGetOrSet('purchasePromptLevel').textContent = text.detail
    DOMCacheGetOrSet('purchasePromptHint').textContent = text.hint
    DOMCacheGetOrSet('purchasePromptLevelsLabel').textContent = text.amountLabel
    DOMCacheGetOrSet('purchasePromptCostLabel').textContent = text.costLabel
    openDialog(conf, levels)

    const p = createDeferredPromise<SingularityUpgradePurchaseQuote | null>()
    let quote: SingularityUpgradePurchaseQuote | null = null

    const onInput = (event?: Event) => {
      const field = event?.target as HTMLInputElement | undefined
      const input = field === cost ? 'cost' : 'levels'
      const value = field?.value.trim() ?? ''
      const amount = parseFormattedNumber(value)
      quote = calculateSingularityUpgradePurchase(options, amount, input)
      ok.disabled = quote === null || quote.levels === 0

      if (field !== levels) levels.value = quote === null ? '' : String(quote.levels)
      if (field !== cost) cost.value = quote === null ? '' : String(Math.ceil(quote.cost))

      if (value === '') {
        const affordable = calculateSingularityUpgradePurchase(options, -1, 'levels')
        summary.textContent = affordable === null
          ? ''
          : i18next.t(text.affordableKey, {
            levels: format(affordable.levels, 0, true),
            cost: format(affordable.cost, 2, true),
            value: format(text.getValue?.(affordable.levels) ?? 0, 2, true)
          })
      } else if (quote === null) {
        summary.textContent = i18next.t('general.purchasePrompt.invalid')
      } else if (quote.levels === 0) {
        summary.textContent = text.unavailable
      } else {
        summary.textContent = i18next.t(text.summaryKey, {
          levels: format(quote.levels, 0, true),
          cost: format(quote.cost, 2, true),
          value: format(text.getValue?.(quote.levels) ?? 0, 2, true)
        })
      }
    }

    const onChange = () => {
      if (quote === null || quote.levels === 0) return
      levels.value = String(quote.levels)
      cost.value = String(Math.ceil(quote.cost))
    }

    const listener = ({ target }: MouseEvent | { target: HTMLElement }) => {
      const targetEl = target as HTMLButtonElement

      if (targetEl === ok && ok.disabled) return

      ok.removeEventListener('click', listener)
      cancel.removeEventListener('click', listener)
      confWrap.removeEventListener('keydown', kbListener)
      levels.removeEventListener('input', onInput)
      cost.removeEventListener('input', onInput)
      levels.removeEventListener('change', onChange)
      cost.removeEventListener('change', onChange)

      conf.style.display = 'none'
      confWrap.style.display = 'none'
      overlay.style.display = 'none'
      conf.classList.remove('purchaseConfirmation')

      p.resolve(targetEl.id === ok.id ? quote : null)

      levels.value = cost.value = ''
      levels.blur()
      cost.blur()
    }

    const kbListener = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing) return

      if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
        e.preventDefault()
        listener({ target: ok })
      } else if (e.key === 'Escape') {
        e.preventDefault()
        listener({ target: cancel })
      }
    }

    ok.addEventListener('click', listener, { once: true })
    cancel.addEventListener('click', listener, { once: true })
    confWrap.addEventListener('keydown', kbListener)
    levels.addEventListener('input', onInput)
    cost.addEventListener('input', onInput)
    levels.addEventListener('change', onChange)
    cost.addEventListener('change', onChange)
    onInput()

    return p.promise
  })

export const Notification = (text: string, time = 30000): Promise<void> => {
  const stack = DOMCacheGetOrSet('notificationStack')

  const wrap = document.createElement('div')
  wrap.className = 'notification-wrap'

  const notification = document.createElement('div')
  notification.className = 'notification-item'
  notification.setAttribute('role', 'alert')

  const x = document.createElement('button')
  x.className = 'notifx'
  x.type = 'button'
  x.setAttribute('aria-label', i18next.t('general.closeNotification'))

  const img = document.createElement('img')
  img.src = 'Pictures/Default/X.png'
  img.height = 16
  img.width = 16
  img.alt = ''
  x.appendChild(img)

  const textNode = document.createElement('p')
  textNode.textContent = text

  notification.appendChild(x)
  notification.appendChild(textNode)
  wrap.appendChild(notification)
  stack.appendChild(wrap)
  notification.classList.add('slide-in')

  const p = createDeferredPromise<void>()

  let closeTimer = 0
  let closedTimer = 0

  const closed = () => {
    wrap.remove()
    closedTimer = 0
  }

  const close = () => {
    if (closeTimer === 0 && closedTimer !== 0) return

    wrap.style.maxHeight = `${wrap.offsetHeight}px`
    void wrap.offsetHeight
    wrap.style.maxHeight = '0'
    wrap.style.marginBottom = '0'

    notification.classList.add('slide-out')
    notification.classList.remove('slide-in')

    clearTimeout(closeTimer)
    closeTimer = 0
    x.removeEventListener('click', close)
    closedTimer = setTimeout(closed, 1000)
    p.resolve()
  }

  x.addEventListener('click', close)
  closeTimer = setTimeout(close, time)

  return p.promise
}

const bareURL = /https?:\/\/[^\s<>"']+/g
// Trailing punctuation almost always belongs to the sentence, not the URL
const trailingPunctuation = /[.,;:!?)\]}]+$/

/**
 * Turns bare URLs inside already-rendered markup into anchors. Text nodes are collected up front
 * because replacing them mutates the tree the walker is iterating over, and anything already inside
 * an <a> is skipped so hand-written links keep their own text.
 */
const linkify = (root: HTMLElement) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []

  while (walker.nextNode() !== null) {
    const node = walker.currentNode as Text

    if (!node.parentElement?.closest('a')) {
      textNodes.push(node)
    }
  }

  for (const node of textNodes) {
    const text = node.data
    const fragment = document.createDocumentFragment()
    let index = 0

    bareURL.lastIndex = 0

    for (let match = bareURL.exec(text); match !== null; match = bareURL.exec(text)) {
      const url = match[0].replace(trailingPunctuation, '')

      const anchor = document.createElement('a')
      anchor.href = url
      anchor.textContent = url
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'

      fragment.append(text.slice(index, match.index), anchor)

      index = match.index + url.length
      bareURL.lastIndex = index
    }

    if (index === 0) continue

    fragment.append(text.slice(index))
    node.replaceWith(fragment)
  }
}

let announcementOverlay: HTMLDivElement | undefined

const getAnnouncementOverlay = () => {
  if (announcementOverlay === undefined) {
    announcementOverlay = document.createElement('div')
    announcementOverlay.id = 'announcementOverlay'
    document.body.appendChild(announcementOverlay)
  }

  return announcementOverlay
}

/**
 * Unlike Alert and friends this is not queued: several announcements may be open at the same time,
 * stacked inside a shared overlay. The returned promise resolves when this specific one is closed.
 */
export const Announcement = (title: string, content: string) => {
  const overlay = getAnnouncementOverlay()

  const card = document.createElement('div')
  card.className = 'announcement'
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-modal', 'true')
  card.setAttribute('aria-label', title)
  card.tabIndex = -1

  const close = document.createElement('button')
  close.className = 'announcement-close'
  close.type = 'button'
  close.setAttribute('aria-label', i18next.t('general.closeAnnouncement'))

  const x = document.createElement('img')
  x.src = 'Pictures/Default/X.png'
  x.height = 16
  x.width = 16
  x.alt = ''
  close.appendChild(x)

  const header = document.createElement('h2')
  header.className = 'announcement-header'
  header.textContent = i18next.t('general.announcement')

  const titleNode = document.createElement('p')
  titleNode.className = 'announcement-title'
  titleNode.textContent = title

  const body = document.createElement('div')
  body.className = 'announcement-content scrollbar'
  body.innerHTML = content
  linkify(body)

  card.append(close, header, titleNode, body)
  overlay.appendChild(card)
  overlay.style.display = 'flex'
  openDialog(card)

  const p = createDeferredPromise<void>()

  const listener = () => {
    card.removeEventListener('keydown', kbListener)
    card.remove()
    closeDialog(card)

    if (overlay.childElementCount === 0) {
      overlay.style.display = 'none'
    }

    p.resolve()
  }

  const kbListener = (e: KeyboardEvent) => e.key === 'Escape' && listener()

  close.addEventListener('click', listener, { once: true })
  card.addEventListener('keydown', kbListener)

  return p.promise
}

type OptionalHTMLStyle = Partial<CSSStyleDeclaration>
type ModalButtonClickCallback = (button: HTMLButtonElement, event: MouseEvent) => void

interface ModalOptions {
  targetElement?: HTMLElement
  buttonClick?: ModalButtonClickCallback
  backdropClick?: () => void
  centered?: boolean
  onClose?: () => void
}

let id: number | null = null
let modalEventController: AbortController | null = null
let modalTarget: HTMLElement | null = null
let previousDescription: string | null = null

const setModalTarget = (target: HTMLElement | null) => {
  if (target === modalTarget) return
  if (modalTarget) {
    if (previousDescription) modalTarget.setAttribute('aria-describedby', previousDescription)
    else modalTarget.removeAttribute('aria-describedby')
  }
  modalTarget = target
  previousDescription = target?.getAttribute('aria-describedby') ?? null
  target?.setAttribute('aria-describedby', previousDescription ? `${previousDescription} modalContent` : 'modalContent')
}

let modalCloseHandler: { modalId: number; callback: () => void } | null = null

export const MEDIUM_MODAL_UPDATE_TICK = 250
const VERY_FAST_MODAL_UPDATE_TICK = 20

const modalTemplate = document.createElement('template')

const patchNodes = (parent: Element, newParent: DocumentFragment | Element) => {
  if (parent.childNodes.length !== newParent.childNodes.length) {
    parent.replaceChildren(...newParent.cloneNode(true).childNodes)
    return
  }

  const oldNodes = parent.childNodes
  const newNodes = newParent.childNodes

  for (let i = 0; i < newNodes.length; i++) {
    const oldNode = oldNodes[i]
    const newNode = newNodes[i]

    if (
      oldNode.nodeType !== newNode.nodeType
      || (oldNode as Element).tagName !== (newNode as Element).tagName
    ) {
      parent.replaceChildren(...newParent.cloneNode(true).childNodes)
      return
    }

    if (oldNode.nodeType === Node.TEXT_NODE) {
      if (oldNode.textContent !== newNode.textContent) {
        oldNode.textContent = newNode.textContent
      }
      continue
    }

    if (oldNode.nodeType === Node.ELEMENT_NODE) {
      const oldEl = oldNode as HTMLElement
      const newEl = newNode as HTMLElement

      if (oldEl.outerHTML === newEl.outerHTML) {
        continue
      }

      // If this element or any descendant has a running animation, recurse
      // into children to preserve the animated DOM nodes. Some live modals
      // also opt into child patching to avoid replacing stable media nodes.
      const hasAnimation = oldEl.getAnimations({ subtree: true }).length > 0
      const shouldPreserveChildren = oldEl.dataset.modalPreserve === 'children'
        && newEl.dataset.modalPreserve === 'children'

      if (hasAnimation || shouldPreserveChildren) {
        // Update attributes that changed
        const oldAttrs = oldEl.attributes
        const newAttrs = newEl.attributes
        for (let a = oldAttrs.length - 1; a >= 0; a--) {
          if (!newEl.hasAttribute(oldAttrs[a].name)) {
            oldEl.removeAttribute(oldAttrs[a].name)
          }
        }
        for (let a = 0; a < newAttrs.length; a++) {
          if (oldEl.getAttribute(newAttrs[a].name) !== newAttrs[a].value) {
            oldEl.setAttribute(newAttrs[a].name, newAttrs[a].value)
          }
        }

        patchNodes(oldEl, newEl)
      } else {
        oldEl.replaceWith(newEl.cloneNode(true))
      }
    }
  }
}

const resolveModalImgSrcs = (root: Element | DocumentFragment) => {
  for (const img of root.querySelectorAll('img')) {
    const src = img.getAttribute('src')
    if (src === null) {
      continue
    }
    const resolved = resolveImgSrc(src)
    if (resolved !== src) {
      img.setAttribute('src', resolved)
    }
  }
}

const updateModal = (HTML: () => string) => {
  const modalContent = DOMCacheGetOrSet('modalContent')
  const htmlContent = HTML()

  if (modalContent.childNodes.length === 0) {
    modalTemplate.innerHTML = htmlContent
    resolveModalImgSrcs(modalTemplate.content)
    modalContent.replaceChildren(...modalTemplate.content.cloneNode(true).childNodes)
    return
  }

  modalTemplate.innerHTML = htmlContent
  resolveModalImgSrcs(modalTemplate.content)
  patchNodes(modalContent, modalTemplate.content)
}

export const Modal = (
  HTML: () => string,
  currX: number,
  currY: number,
  styleMods: OptionalHTMLStyle = {},
  updateInterval = VERY_FAST_MODAL_UPDATE_TICK,
  targetElementOrOptions?: HTMLElement | ModalOptions
) => {
  const modal = DOMCacheGetOrSet('modal')
  const modalContent = DOMCacheGetOrSet('modalContent')
  const modalOptions = targetElementOrOptions instanceof HTMLElement
    ? { targetElement: targetElementOrOptions }
    : targetElementOrOptions ?? {}

  if (modalCloseHandler !== null) {
    CloseModal()
  }

  modalEventController?.abort()
  modalEventController = new AbortController()
  const { signal } = modalEventController

  if (modalOptions.buttonClick) {
    modalContent.addEventListener('click', (event) => {
      const button = event.target instanceof Element
        ? event.target.closest('button')
        : null
      if (button && modalContent.contains(button)) {
        modalOptions.buttonClick?.(button, event)
      }
    }, { signal })
  }

  const isDialog = !!modalOptions.buttonClick || (isMobile && !(modalOptions.targetElement instanceof HTMLInputElement))
  if (isDialog) {
    const backdropClick = modalOptions.backdropClick ?? CloseModal
    modal.setAttribute('role', 'dialog')
    modal.setAttribute('aria-modal', 'true')
    modal.setAttribute('aria-label', modalOptions.targetElement?.ariaLabel || i18next.t('general.detailsDialog'))
    modal.addEventListener('click', (event) => {
      if (event.target === modal || event.target === DOMCacheGetOrSet('closeModal')) {
        backdropClick()
      }
    }, { signal })
    modal.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        backdropClick()
      }
    }, { signal })
  }

  setModalTarget(isDialog ? null : modalOptions.targetElement ?? null)

  const modalId = id = Math.random()
  modalCloseHandler = modalOptions.onClose
    ? { modalId, callback: modalOptions.onClose }
    : null
  const interval = setInterval(() => {
    if (id !== modalId) {
      clearInterval(interval)
      return
    }
    updateModal(HTML)
  }, updateInterval)

  modal.classList.toggle('modalBottomSheet', isMobile)
  modal.removeAttribute('style')
  Object.assign(modal.style, styleMods)
  // Instantly update the modal once
  updateModal(HTML)

  // Measure the dimensions of modal content and viewport
  modal.style.visibility = 'hidden'
  modal.style.display = 'block'
  requestAnimationFrame(() => {
    if (id !== modalId) return

    const modalRect = modalContent.getBoundingClientRect()
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const showModal = () => {
      modal.style.visibility = 'visible'
      if (isDialog) openDialog(modal, modalContent, modalOptions.targetElement)
    }

    // If coordinates are at (0,0) or near it, likely a keyboard event
    // Use the target element's position instead
    let baseX = currX
    let baseY = currY

    if ((currX === 0 && currY === 0) || (currX < 5 && currY < 5)) {
      if (modalOptions.targetElement) {
        const targetRect = modalOptions.targetElement.getBoundingClientRect()
        baseX = targetRect.left + targetRect.width / 2
        baseY = targetRect.top + targetRect.height / 2
      } else {
        // Not sure if this would ever happen, if it does, just use center of screen
        baseX = viewportWidth / 2
        baseY = viewportHeight / 2
      }
    }

    if (isMobile) {
      modal.style.removeProperty('left')
      modal.style.removeProperty('top')
      modal.style.removeProperty('transform')
      showModal()
      return
    }

    if (modalOptions.centered) {
      modal.style.left = '50%'
      modal.style.top = '50%'
      modal.style.transform = 'translate(-50%, -50%)'
      showModal()
      return
    }

    modal.style.removeProperty('transform')

    // Base positioning
    let modalX = baseX + 20
    let modalY = baseY + 20

    // Check right edge boundary
    if (modalX + modalRect.width > viewportWidth) {
      modalX = baseX - modalRect.width - 20
    }

    // Check bottom edge boundary
    if (modalY + modalRect.height > viewportHeight) {
      modalY = baseY - modalRect.height - 20
    }

    modalX = Math.max(0, modalX)
    modalY = Math.max(0, modalY)

    modal.style.left = `${modalX}px`
    modal.style.top = `${modalY}px`

    showModal()
  })
}

export const CloseModal = () => {
  const modal = DOMCacheGetOrSet('modal')
  const modalContent = DOMCacheGetOrSet('modalContent')
  const modalId = id
  const closeHandler = modalCloseHandler?.modalId === modalId
    ? modalCloseHandler.callback
    : null

  id = null
  modalCloseHandler = null
  modalEventController?.abort()
  modalEventController = null

  try {
    closeHandler?.()
  } catch (error) {
    console.error('Failed to run modal close handler', error)
  }

  setModalTarget(null)

  modal.classList.remove('modalBottomSheet')
  modal.removeAttribute('role')
  modal.removeAttribute('aria-modal')
  modal.removeAttribute('aria-label')
  DOMCacheGetOrSet('modalStatus').textContent = ''
  modalContent.innerHTML = ''
  modal.style.display = 'none'
  closeDialog(modal)
}

const getIframeOverlayElements = memoize(() => {
  const dialog = document.createElement('div')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.hidden = true
  document.body.appendChild(dialog)

  const wrapper = document.createElement('div')
  wrapper.id = 'iframeOverlayWrapper'
  dialog.appendChild(wrapper)

  const close = document.createElement('button')
  close.type = 'button'
  close.textContent = '×'
  close.addEventListener('click', closeIframeOverlay)
  wrapper.appendChild(close)
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeIframeOverlay()
  })

  const blur = document.createElement('div')
  blur.id = 'iframeOverlayBlur'
  blur.addEventListener('click', closeIframeOverlay)
  dialog.appendChild(blur)

  return { dialog, wrapper, close }
})

let currentOverlayIframe: HTMLIFrameElement | null = null

export const openIframeOverlay = (url: string, title = i18next.t('general.detailsDialog')) => {
  const { dialog, wrapper, close } = getIframeOverlayElements()

  if (currentOverlayIframe) {
    wrapper.removeChild(currentOverlayIframe)
  }

  const iframe = document.createElement('iframe')
  iframe.src = url
  iframe.title = title
  iframe.width = '100%'
  iframe.height = '100%'
  wrapper.appendChild(iframe)
  currentOverlayIframe = iframe

  dialog.setAttribute('aria-label', title)
  close.setAttribute('aria-label', i18next.t('general.closeDetails'))
  dialog.hidden = false
  openDialog(dialog, close)
}

export const closeIframeOverlay = () => {
  const { dialog, wrapper } = getIframeOverlayElements()
  dialog.hidden = true
  closeDialog(dialog)

  if (currentOverlayIframe) {
    wrapper.removeChild(currentOverlayIframe)
    currentOverlayIframe = null
  }
}

const fitTextElements = document.getElementsByClassName('fitText') as HTMLCollectionOf<HTMLElement>
const fittedTexts = new WeakMap<HTMLElement, string>()
const pendingFitTexts = new Set<HTMLElement>()
let fitTextFrameRequested = false

const availableFitWidth = (element: HTMLElement) => {
  const parent = element.parentElement!
  const parentStyle = getComputedStyle(parent)
  return parent.clientWidth - Number.parseFloat(parentStyle.paddingLeft) - Number.parseFloat(parentStyle.paddingRight)
}

const fitPendingTexts = () => {
  fitTextFrameRequested = false
  const elements = [...pendingFitTexts].filter((element) => element.isConnected)
  pendingFitTexts.clear()

  for (const element of elements) {
    fittedTexts.set(element, element.textContent)
    element.style.fontSize = ''
    element.style.whiteSpace = 'nowrap'
  }

  const fits = elements.map((element) => {
    const maxSize = Number.parseFloat(getComputedStyle(element).fontSize)
    return {
      element,
      size: maxSize,
      minSize: element.classList.contains('fitTextMultiLine') ? maxSize / 2 : 0,
      available: availableFitWidth(element),
      width: element.scrollWidth
    }
  })

  let overflowing = fits.filter((fit) => fit.available > 0 && fit.width > fit.available + 1)
  for (let pass = 0; pass < 4 && overflowing.length > 0; pass++) {
    for (const fit of overflowing) {
      fit.size = Math.max(fit.minSize, fit.size * fit.available / fit.width)
      fit.element.style.fontSize = `${fit.size}px`
    }
    overflowing = overflowing.filter((fit) => {
      fit.available = availableFitWidth(fit.element)
      fit.width = fit.element.scrollWidth
      return fit.size > fit.minSize && fit.width > fit.available + 1
    })
  }

  for (const fit of fits) {
    if (fit.minSize > 0 && fit.size === fit.minSize) {
      fit.element.style.whiteSpace = 'normal'
    }
  }
}

const requestFitTexts = () => {
  if (!fitTextFrameRequested && pendingFitTexts.size > 0) {
    fitTextFrameRequested = true
    requestAnimationFrame(fitPendingTexts)
  }
}

export const createFitties = (root: Document | HTMLElement = document) => {
  const elements = Array.from(root.getElementsByClassName('fitText') as HTMLCollectionOf<HTMLElement>)
    .filter((element) => element.getClientRects().length > 0)
  for (const element of elements) {
    if (!fittedTexts.has(element)) {
      fittedTexts.set(element, element.textContent)
      if (!getComputedStyle(element).display.startsWith('inline-')) {
        element.style.display = 'inline-block'
      }
    }
    pendingFitTexts.add(element)
  }
  requestFitTexts()
}

/**
 * Create a popunder under an element.
 * @example
 * popunder(document.querySelector('.currencyContainer'), () => player.coins);
 * @param el Element to create the popunder under
 * @param v function that returns the value to format
 */
/*const popunder = (
    el: HTMLElement,
    v: () => Parameters<typeof format>[0]
) => {
    const id: 'khafraIsAwesome' = 'khafraIsAwesome' as const; // DO NOT CHANGE!
    el.addEventListener('mouseenter', (ev) => {
        const isOnPage = DOMCacheGetOrSet(id);
        if (isOnPage !== null)
            document.body.removeChild(isOnPage);

        const hover = ev.target as HTMLElement;
        const popunder = document.createElement('div');
        popunder.setAttribute('id', id);
        popunder.textContent =  format(v(), undefined, undefined, false);

        popunder.style.setProperty('position', 'absolute');
        popunder.style.setProperty('text-align', 'center');
        popunder.style.setProperty('height', `${hover.offsetHeight}px`);
        popunder.style.setProperty('width', `${hover.offsetWidth}px`);
        popunder.style.setProperty('top', `${hover.offsetTop + hover.offsetHeight}px`);
        popunder.style.setProperty('left', `${hover.offsetLeft}px`);
        popunder.style.setProperty('background-color', 'red');

        document.body.appendChild(popunder);
    });

    el.addEventListener('mouseleave', () => {
        const isOnPage = DOMCacheGetOrSet(id);
        if (isOnPage !== null)
            document.body.removeChild(isOnPage);
    });
}

Object.defineProperty(window, 'popunder', { value: popunder });*/
