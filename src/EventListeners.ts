import i18next from 'i18next'
import { announce, enableUpgradeGrid, makeKeyboardClickable } from './Accessibility'
import { displayAchievementProgress, resetAchievementProgressDisplay } from './Achievements'
import { initializeAmbrosiaLedgerModals, initializeAmbrosiaUpgradeLayout } from './AmbrosiaUI'
import {
  ambrosiaEditAction,
  ambrosiaEditToString,
  ambrosiaUpgradeNames,
  ambrosiaUpgrades,
  ambrosiaUpgradeToString,
  beginAmbrosiaEdit,
  buyAmbrosiaUpgradeLevel,
  buyPurpleAmbrosiaEnchantmentLevel,
  displayLevelsBlueberry,
  displayOnlyLoadout,
  exportBlueberryTree,
  highlightPrerequisites,
  highlightRedAmbrosiaTargets,
  importBlueberryTree,
  isAmbrosiaEditMode,
  loadoutHandler,
  PURPLE_AMBROSIA_ENCHANTMENT_ACTION,
  quickSaveBlueberryTree,
  resetBlueberryTree,
  resetHighlights,
  resetLoadoutOnlyDisplay,
  setAmbrosiaEditMode,
  toggleAmbrosiaEditMode,
  updatePurpleAmbrosiaEnchantmentBadge
} from './BlueberryUpgrades'
import { boostAccelerator, buyBuilding, buyCrystalUpgrades, buyTesseractBuilding } from './Buy'
import { DOMCacheGetOrSet } from './Cache/DOM'
import { dailyReset, exitOffline, timeWarp } from './Calculate'
import { challengeDisplay, setChallengeFocus, toggleRetryChallenges } from './Challenges'
import {
  changeNextCorruptionLevel,
  cleanseCorruptions,
  corruptionCleanseConfirm,
  maxNextCorruptionLevel,
  registerCorruptionDetailsModal,
  resetCorruptionProgress,
  setNextCorruptionLevel,
  toggleCorruptionAutoIncrease,
  toggleCorruptionCleanseKeepsNext,
  toggleCorruptionCleanseToHighest,
  toggleCorruptionShowRealTime
} from './Corruptions'
import { cubes } from './CubeExperimental'
import { buyCubeUpgrades, cubeUpgradeDesc, cubeUpgradeModalHTML } from './Cubes'
import { eventPageMessageHandler } from './Event'
import { storageGetItem, storageRemoveItem, storageSetItem } from './events/storage-events'
import { buyAllAntMasteries, buyAntMastery } from './Features/Ants/AntMasteries/lib/buy-mastery'
import { antProducerData } from './Features/Ants/AntProducers/data/data'
import { buyAllAntProducers, buyAntProducers } from './Features/Ants/AntProducers/lib/buy-producer'
import { confirmAntSacrifice } from './Features/Ants/AntSacrifice/sacrifice'
import { antUpgradeData } from './Features/Ants/AntUpgrades/data/data'
import { buyAllAntUpgrades, buyAntUpgrade } from './Features/Ants/AntUpgrades/lib/buy-upgrade'
import { AntUpgrades, LAST_ANT_UPGRADE } from './Features/Ants/AntUpgrades/structs/structs'
import { antCornerQuarkHTML, antCornerStageHTML } from './Features/Ants/HTML/modals/ant-quark-corner-modal'
import { allAntProducerHTML, allAntUpgradeHTML } from './Features/Ants/HTML/modals/buy-all-ant-modal'
import { antMasteryHTML } from './Features/Ants/HTML/modals/mastery-modal'
import { antProducerHTML } from './Features/Ants/HTML/modals/producer-modal'
import { antUpgradeHTML } from './Features/Ants/HTML/modals/upgrade-modal'
import { toggleRebornELOInfo } from './Features/Ants/HTML/updates/elo-info'
import { toggleLeaderboardMode } from './Features/Ants/HTML/updates/leaderboard'
import { toggleLotusSection } from './Features/Ants/HTML/updates/lotus-section'
import {
  updateAlwaysSacrificeMaxRebornELOToggle,
  updateOnlySacrificeMaxRebornELOToggle
} from './Features/Ants/HTML/updates/toggles/additional-sacrifice-toggles'
import { AntProducers, LAST_ANT_PRODUCER } from './Features/Ants/structs/structs'
import {
  toggleAlwaysSacrificeMaxRebornELO,
  toggleAutoAntSacrificeEnabled,
  toggleAutoAntSacrificeMode,
  toggleOnlySacrificeMaxRebornELO
} from './Features/Ants/toggles/auto-sacrifice'
import { toggleAutobuyAntMastery } from './Features/Ants/toggles/autobuy-mastery'
import { toggleAutobuyAntProducer } from './Features/Ants/toggles/autobuy-producer'
import { toggleAutobuyAntUpgrade } from './Features/Ants/toggles/autobuy-upgrade'
import { toggleMaxBuyAntProducer } from './Features/Ants/toggles/max-producer-buy'
import { toggleMaxBuyAntUpgrade } from './Features/Ants/toggles/max-upgrade-buy'
import { registerFeedbackForm } from './Feedback'
import { registerHeaderLayoutEditing } from './HeaderModules'
import {
  craftHepteracts,
  expandHepteracts,
  hepteractDescriptions,
  hepteractKeys,
  hepteractToOverfluxOrbDescription,
  overfluxPowderDescription,
  overfluxPowderWarp,
  toggleAutoBuyOrbs,
  toggleAutomaticHepteracts,
  toggleAutoWarp,
  tradeHepteractToOverfluxOrb
} from './Hepteracts'
import { resetHistoryTogglePerSecond } from './History'
import { registerMobileHotkeyPanel, resetHotkeys } from './Hotkeys'
import {
  addCodeAvailableUses,
  exportStoredSave,
  exportSynergism,
  importData,
  importSynergism,
  promocodes,
  promocodesInfo,
  promocodesPrompt,
  reloadDeleteGame,
  resetGame,
  updateSaveString
} from './ImportExport'
import { exitFastForward, getLotusTimeExpiresAt, getOwnedLotus, getTips, sendToWebsocket, setTips } from './Login'
import {
  buyOcteractUpgradeLevel,
  octeractUpgradeNames,
  showOcteractFreeUpgradeInfo,
  toggleMaxedOcteractUpgrades,
  upgradeOcteractToString
} from './Octeracts'
import { buyPlatonicUpgrades, createPlatonicDescription, platonicUpgradeModalHTML } from './Platonic'
import {
  buyPurpleAmbrosiaUpgradeLevel,
  displayPurpleAmbrosiaLevels,
  getPurpleAmbrosiaUpgradeEffects,
  purpleAmbrosiaUpgradeNames,
  purpleAmbrosiaUpgradeToString,
  resetPurpleAmbrosiaDisplay
} from './PurpleAmbrosiaUpgrades'
import { getPurpleReactorPopupMode, setPurpleReactorPopupMode } from './PurpleUpgradeTab'
import { quarkCategoryKeys, quarkSourceKeys } from './Quark'
import {
  buyRedAmbrosiaUpgradeLevel,
  displayRedAmbrosiaLevels,
  redAmbrosiaUpgradeNames,
  redAmbrosiaUpgradeToString,
  resetRedAmbrosiaDisplay
} from './RedAmbrosiaUpgrades'
import {
  buyResearch,
  researchDescriptions,
  researchModalHTML,
  toggleMaxedResearches,
  updateResearchAuto
} from './Research'
import { getResetDetails, updateAutoCubesOpens, updateAutoReset, updateTesseractAutoBuyAmount } from './Reset'
import { buyAllBlessingLevels } from './RuneBlessings'
import { buyAllRuneLevels, RuneType } from './Runes'
import { buyAllSpiritLevels } from './RuneSpirits'
import { buyShopUpgrades, shopUpgrades, useConsumablePrompt } from './Shop'
import {
  goldenQuarkLedgerAwardedHTML,
  goldenQuarkSourceMultiplierHTML,
  quarkLedgerAwardedHTML,
  quarkSourceMultiplierHTML
} from './ShopTab'
import {
  addSingularityPerkToTree,
  buyGoldenQuarks,
  buyGQUpgradeLevel,
  calculateMaxSingularityLookahead,
  goldenQuarkSourceKeys,
  goldenQuarkUpgradeNames,
  initializeSingularityPerkTree,
  showFreeUpgradeInfo,
  singularityPerkModalHTML,
  singularityPerks,
  teleportToSingularity,
  toggleMaxedGoldenQuarkUpgrades,
  updateSingularityElevator,
  upgradeGQToString
} from './singularity'
import { type SingularityChallengeDataKeys, singularityChallenges } from './SingularityChallenges'
import { registerSpriteAlias, updateIconsFromSprites } from './SpriteSheets'
import { displayStats } from './Statistics'
import { generateExportSummary } from './Summary'
import { player, resetCheck, saveSynergy } from './Synergism'
import {
  buySynthesisUpgrade,
  craftFromSynthesis,
  getSynthesisUpgradePurchaseButtonID,
  setSynthesisAutomationEnabled,
  synthesisCraftButtons,
  synthesisUpgradeNames,
  synthesisUpgradePurchaseAmounts,
  unlockSynthesisAutomation,
  updateSynthesis
} from './Synthesis'
import { changeSubTab, changeTab, registerSubTabSwitches, Tabs } from './Tabs'
import { toggleAllBuildingAutomation, toggleAutomatedBuildingVisibility } from './tabs/buildings'
import { IconSets, imgErrorHandler, themeValues, toggleAnnotation, toggleIconSet, toggleTheme } from './Themes'
import {
  autoCubeUpgradesToggle,
  autoPlatonicUpgradesToggle,
  buyAmountTypes,
  toggleAscStatPerSecond,
  toggleauto,
  toggleAutoAscendResetActive,
  toggleAutoAscensionMode,
  toggleautobuytesseract,
  toggleAutoChallengeRun,
  toggleAutoChallengesIgnore,
  toggleautoopensCubes,
  toggleAutoPrestigeMode,
  toggleAutoReincarnateMode,
  toggleAutoResearch,
  toggleAutoResearchMode,
  toggleAutoTesseracts,
  toggleAutoTranscendMode,
  toggleBlueberryLoadoutmode,
  toggleBuyAmount,
  toggleBuyMaxShop,
  toggleChallenges,
  toggleHepteractAutoPercentage,
  toggleHideShop,
  toggleMaxBuyCube,
  toggleMaxPlat,
  toggleMonospaceFont,
  toggleResearchBuy,
  toggleSettings,
  toggleShopConfirmation,
  toggleStatSymbol,
  updateAutoChallenge
} from './Toggles'
import type { OneToFive, resetNames, ZeroToFour } from './types/Synergism'
import {
  Alert,
  CloseModal,
  Confirm,
  createFitties,
  MEDIUM_MODAL_UPDATE_TICK,
  Modal,
  openIframeOverlay,
  Prompt
} from './UpdateHTML'
import { visualUpdatePurple } from './UpdateVisuals'
import {
  buyAllUpgrades,
  buyConstantUpgrades,
  constantUpgradeDescriptions,
  constantUpgradeHTML,
  crystalupgradedescriptions,
  crystalUpgradeHTML,
  togglePurchasedUpgrades
} from './Upgrades'
import { isMobile } from './Utility'
import { Globals as G } from './Variables'

type PurchasableModalOptions = {
  element: HTMLElement
  html: () => string
  style: Partial<CSSStyleDeclaration>
  buy: (event: MouseEvent, action?: string) => void | Promise<void>
  mobileButtons?: Array<{ action: string; label: string }>
  updateInterval?: number
  onOpen?: () => void
  onClose?: () => void
  disabled?: () => boolean
}

type MobileSubTabIconConfig = {
  wrapperSelector: string
  icons: Record<string, string>
  remainingControlsLayout?: 'inline' | 'fullRow'
}

const MOBILE_HEADER_EXPANDED_STORAGE_VALUE = 'expanded'
const mobileSubTabIconContainerIDs = new Set(['switchSettingSubTab10'])

const mobileSubTabIconConfigs: MobileSubTabIconConfig[] = [
  {
    wrapperSelector: '#buildings > .subTabWrapper',
    icons: {
      switchToCoinBuilding: 'Pictures/Subtab Icons/Buildings/Coin.png',
      switchToDiamondBuilding: 'Pictures/Subtab Icons/Buildings/Diamond.png',
      switchToMythosBuilding: 'Pictures/Subtab Icons/Buildings/Mythos.png',
      switchToParticleBuilding: 'Pictures/Subtab Icons/Buildings/Particle.png',
      switchToTesseractBuilding: 'Pictures/Subtab Icons/Buildings/Tesseract.png'
    }
  },
  {
    wrapperSelector: '#runesToggle',
    icons: {
      toggleRuneSubTab1: 'Pictures/Subtab Icons/Runes/Runes.png',
      toggleRuneSubTab2: 'Pictures/Subtab Icons/Runes/Talismans.png',
      toggleRuneSubTab3: 'Pictures/Subtab Icons/Runes/Blessings.png'
    }
  },
  {
    wrapperSelector: '#achievementsToggle',
    icons: {
      toggleAchievementSubTab1: 'Pictures/Subtab Icons/Achievements/Achievements.png',
      toggleAchievementSubTab2: 'Pictures/Subtab Icons/Achievements/Levels.png'
    }
  },
  {
    wrapperSelector: '#challengesTabsToggle',
    icons: {
      toggleChallengesSubTab1: 'Pictures/Subtab Icons/Challenges/Challenge.png',
      toggleChallengesSubTab2: 'Pictures/Subtab Icons/Challenges/Exalt.png'
    }
  },
  {
    wrapperSelector: '#antSubtabs',
    icons: {
      toggleAntSubtab1: 'Pictures/Subtab Icons/Anthill/Anthill.png',
      toggleAntSubtab2: 'Pictures/Subtab Icons/Anthill/Altar.png',
      toggleAntSubtab3: 'Pictures/Subtab Icons/Anthill/QuarkCorner.png'
    }
  },
  {
    wrapperSelector: '#wowCubeSidebarButtons',
    icons: {
      switchCubeSubTab1: 'Pictures/Subtab Icons/Wow! Cubes/CubeTributes.png',
      switchCubeSubTab2: 'Pictures/Subtab Icons/Wow! Cubes/TesseractGifts.png',
      switchCubeSubTab3: 'Pictures/Subtab Icons/Wow! Cubes/HypercubeBenedictions.png',
      switchCubeSubTab4: 'Pictures/Subtab Icons/Wow! Cubes/PlatonicStatues.png',
      switchCubeSubTab5: 'Pictures/Subtab Icons/Wow! Cubes/CubeUpgrades.png',
      switchCubeSubTab6: 'Pictures/Subtab Icons/Wow! Cubes/PlatonicUpgrades.png',
      switchCubeSubTab7: 'Pictures/Subtab Icons/Wow! Cubes/HepteractForge.png'
    }
  },
  {
    wrapperSelector: '#singularityTabsToggle',
    icons: {
      toggleSingularitySubTab1: 'Pictures/Subtab Icons/Singularity/Elevator.png',
      toggleSingularitySubTab2: 'Pictures/Subtab Icons/Singularity/GoldenQuarkUpgrades.png',
      toggleSingularitySubTab3: 'Pictures/Subtab Icons/Singularity/SingularityPerks.png',
      toggleSingularitySubTab4: 'Pictures/Subtab Icons/Singularity/Octeracts.png',
      toggleSingularitySubTab5: 'Pictures/Subtab Icons/Singularity/Ambrosia.png',
      toggleSingularitySubTab6: 'Pictures/Subtab Icons/Singularity/Purple.png'
    }
  },
  {
    wrapperSelector: '#settings > .subtabSwitcher',
    remainingControlsLayout: 'fullRow',
    icons: {
      switchSettingSubTab1: 'Pictures/Subtab Icons/Settings/Settings.png',
      switchSettingSubTab2: 'Pictures/Subtab Icons/Settings/Languages.png',
      switchSettingSubTab3: 'Pictures/Subtab Icons/Settings/Credits.png',
      switchSettingSubTab4: 'Pictures/Subtab Icons/Settings/StatsForNerds.png',
      switchSettingSubTab5: 'Pictures/Subtab Icons/Settings/ResetHistory.png',
      switchSettingSubTab6: 'Pictures/Subtab Icons/Settings/AscendHistory.png',
      switchSettingSubTab7: 'Pictures/Subtab Icons/Settings/SingularityHistory.png',
      switchSettingSubTab8: 'Pictures/Subtab Icons/Settings/Hotkeys.png',
      switchSettingSubTab9: 'Pictures/Subtab Icons/Settings/Account.png',
      switchSettingSubTab10: 'Pictures/Default/Notifications.png'
    }
  },
  {
    wrapperSelector: '#pseudoCoins > .subtabSwitcher',
    icons: {
      cartSubTab1: 'Pictures/Subtab Icons/PseudoCoins/PseudoCoins.png',
      cartSubTab2: 'Pictures/Subtab Icons/PseudoCoins/Subscriptions.png',
      cartSubTab3: 'Pictures/Subtab Icons/PseudoCoins/Upgrades.png',
      cartSubTab4: 'Pictures/Subtab Icons/PseudoCoins/Consumables.png',
      cartSubTab5: 'Pictures/Subtab Icons/PseudoCoins/Checkout.png'
    }
  }
]

const mobileStatsIconConfig: Record<string, string> = {
  kMisc: 'Pictures/Stats for Nerds Icons/Categories/Miscellaneous.png',
  kBaseOffering: 'Pictures/Stats for Nerds Icons/Categories/BaseOfferings.png',
  kOfferingMult: 'Pictures/Stats for Nerds Icons/Categories/OfferingMultiplier.png',
  kRuneEffectMult: 'Pictures/Stats for Nerds Icons/Categories/RunePower.png',
  kSalvage: 'Pictures/Stats for Nerds Icons/Categories/Salvage.png',
  kConstruction: 'Pictures/Runes/Thrift.png',
  kFreeAccelMult: 'Pictures/Runes/Speed.png',
  kBaseObtainium: 'Pictures/Stats for Nerds Icons/Categories/BaseObtainium.png',
  kObtIgnoreDR: 'Pictures/Stats for Nerds Icons/Categories/ImmaculateObtainium.png',
  kObtMult: 'Pictures/Stats for Nerds Icons/Categories/ObtainiumMultiplier.png',
  kQuarkMult: 'Pictures/Stats for Nerds Icons/Categories/QuarkMultiplier.png',
  kGSpeedMultIgnoreDR: 'Pictures/Stats for Nerds Icons/Categories/GlobalSpeedImmaculate.png',
  kGSpeedMult: 'Pictures/Stats for Nerds Icons/Categories/GlobalSpeedMultiplier.png',
  kAntSpeedMult: 'Pictures/Stats for Nerds Icons/Categories/AntSpeedMultiplier.png',
  kAntSacrificeMult: 'Pictures/Stats for Nerds Icons/Categories/AntSacrificeMultiplier.png',
  kAntELO: 'Pictures/Stats for Nerds Icons/Categories/AntELO.png',
  kAdditiveAntELOMult: 'Pictures/Stats for Nerds Icons/Categories/AntELOMult.png',
  kRebornELOCreationSpeedMult: 'Pictures/Stats for Nerds Icons/Categories/RebornELOCreation.png',
  kTalismanRuneBonusMult: 'Pictures/Stats for Nerds Icons/Categories/TalismanPower.png',
  kASCMult: 'Pictures/Stats for Nerds Icons/Categories/AscensionSpeedMultiplier.png',
  kACountMult: 'Pictures/Stats for Nerds Icons/Categories/AscensionCountMultiplier.png',
  kFreeCorruptionLevels: 'Pictures/Stats for Nerds Icons/Categories/AscensionCountMultiplier.png',
  kCubeBank: 'Pictures/Stats for Nerds Icons/Categories/GlobalCubeMultiplier.png',
  kGlobalCubeMult: 'Pictures/Stats for Nerds Icons/Categories/GlobalCubeMultiplier.png',
  kCubeMult: 'Pictures/Stats for Nerds Icons/Categories/CubeMultiplier.png',
  kTessMult: 'Pictures/Stats for Nerds Icons/Categories/TesseractMultiplier.png',
  kHypercubeMult: 'Pictures/Stats for Nerds Icons/Categories/HypercubeMultiplier.png',
  kPlatMult: 'Pictures/Stats for Nerds Icons/Categories/PlatonicCubeMultiplier.png',
  kHeptMult: 'Pictures/Stats for Nerds Icons/Categories/HepteractMultiplier.png',
  kOrbPowderMult: 'Pictures/img_transparent.png',
  kGQMult: 'Pictures/Stats for Nerds Icons/Categories/GoldenQuarkMultiplier.png',
  kGQCost: 'Pictures/Stats for Nerds Icons/Categories/GoldenQuarkCostMultiplier.png',
  kAddStats: 'Pictures/Stats for Nerds Icons/Categories/AddCodeStats.png',
  kOctMult: 'Pictures/Stats for Nerds Icons/Categories/OcteractMultiplier.png',
  kAmbrosiaAdditiveLuckMult: 'Pictures/Stats for Nerds Icons/Categories/AmbrosiaLuckMult.png',
  kAmbrosiaLuck: 'Pictures/Stats for Nerds Icons/Categories/AmbrosiaLuck.png',
  kAmbrosiaBlueberries: 'Pictures/Stats for Nerds Icons/Categories/BlueberryInventory.png',
  kAmbrosiaGenMult: 'Pictures/Stats for Nerds Icons/Categories/AmbrosiaBarPoints.png',
  kLuckConversion: 'Pictures/Stats for Nerds Icons/Categories/LuckConversion.png',
  kRedAmbrosiaLuck: 'Pictures/Stats for Nerds Icons/Categories/RedLuck.png',
  kRedAmbrosiaGenMult: 'Pictures/Stats for Nerds Icons/Categories/RedBarPoints.png',
  kShopVouchers: 'Pictures/Stats for Nerds Icons/Categories/ShopVouchers.png',
  kCoins: 'Pictures/Default/Coin.png',
  kTaxes: 'Pictures/Default/perktaxReduction.png',
  kPurpleHoneyEfficiency: 'Pictures/PurpleAmbrosia/Purple Upgrades/PurplePurpleEfficiency1.png',
  kPurpleHalfLife: 'Pictures/PurpleAmbrosia/Purple Upgrades/PurpleHalfLife1.png',
  kPurpleReactantCapacity: 'Pictures/PurpleAmbrosia/Purple Upgrades/PurplePurpleCapacityExpander1.png',
  kPurpleHoneyLuck: 'Pictures/PurpleAmbrosia/Purple Upgrades/PurplePurpleHoneyLuck1.png',
  kPurpleHoneyProgressRequirement: 'Pictures/PurpleAmbrosia/Purple Upgrades/PurplePurpleHoneyRequirementReduction1.png'
}

const getSubTabI18nKey = (button: HTMLButtonElement) =>
  button.getAttribute('i18n') ?? button.querySelector<HTMLElement>('[i18n]')?.getAttribute('i18n') ?? null

const termsOfServiceUrl = 'https://synergism.cc/terms-of-service'
const privacyPolicyUrl = 'https://synergism.cc/privacy-policy'
const platformStoreLinks = [
  ['platformSteam', 'https://store.steampowered.com/app/3552310/'],
  ['platformIOS', 'https://apps.apple.com/app/id6761206610'],
  ['platformAndroid', 'https://play.google.com/store/apps/details?id=cc.pseudocorp.synergism']
] as const
const shopPotionKeys = ['offeringPotion', 'obtainiumPotion'] as const
const corruptionLevelSteps = [
  ['corruptionLevelDown10', -10],
  ['corruptionLevelDown1', -1],
  ['corruptionLevelUp1', 1],
  ['corruptionLevelUp10', 10]
] as const

const registerIframeOverlayLink = (id: string, url: string) => {
  DOMCacheGetOrSet(id).addEventListener('click', (event) => {
    event.preventDefault()
    openIframeOverlay(url, DOMCacheGetOrSet(id).textContent)
  })
}

const defaultModalBuyButtons = () => [
  { action: 'one', label: i18next.t('general.buyOne') },
  { action: 'max', label: i18next.t('general.buyMax') }
]

const modalBuyButtonsHTML = (buttons = defaultModalBuyButtons()) =>
  `<br><br><div class="modalButtonRow">${
    buttons.map(({ action, label }) => `<button class="modalBtnBuy" data-modal-action="${action}">${label}</button>`)
      .join('')
  }</div>`

const resetDetailsModalHTML = (input: resetNames, element: HTMLElement, label: string) => {
  const details = getResetDetails(input)
  const rewards = details.rewards.map(({ src, text }) =>
    `<span class="resetModalReward" data-modal-preserve="children"><img src="${src}">${text}</span>`
  ).join('')

  return `<div class="resetModal" data-modal-preserve="children">
    <div class="resetModalTitle" data-modal-preserve="children">
      <img src="${(element as HTMLImageElement).src}" alt="">
      <span>${label}</span>
    </div>
    ${rewards ? `<div class="resetModalRewards" data-modal-preserve="children">${rewards}</div>` : ''}
    <div class="resetModalInfo" style="color: ${details.infoColor}">${details.infoText}</div>
  </div>`
}

const registerPurchasableModal = ({
  element,
  html,
  style,
  buy,
  mobileButtons,
  updateInterval,
  onOpen,
  onClose,
  disabled
}: PurchasableModalOptions) => {
  const showDesktopModal = (x: number, y: number) => {
    Modal(html, x, y, style, updateInterval, { targetElement: element, onClose })
    onOpen?.()
  }

  const showMobileModal = (event: MouseEvent) => {
    Modal(
      () => `${html()}${modalBuyButtonsHTML(mobileButtons)}`,
      event.clientX,
      event.clientY,
      style,
      updateInterval,
      {
        targetElement: element,
        onClose,
        buttonClick: (button, buttonEvent) => {
          void buy(buttonEvent, button.dataset.modalAction)
        }
      }
    )
    onOpen?.()
  }

  if (!(element instanceof HTMLButtonElement)) {
    makeKeyboardClickable(element)
  }

  if (isMobile) {
    element.setAttribute('aria-haspopup', 'dialog')
    element.addEventListener('click', (event) => {
      if (disabled?.()) return
      showMobileModal(event)
    })
    return
  }

  element.addEventListener('mousemove', (event) => {
    if (disabled?.()) return
    showDesktopModal(event.clientX, event.clientY)
  })
  element.addEventListener('focus', () => {
    if (disabled?.()) return
    const elmRect = element.getBoundingClientRect()
    showDesktopModal(elmRect.x, elmRect.y + elmRect.height / 2)
  })
  element.addEventListener('mouseout', () => {
    if (disabled?.()) return
    CloseModal()
  })
  element.addEventListener('blur', () => {
    if (disabled?.()) return
    CloseModal()
  })
  element.addEventListener('click', async (event) => {
    if (disabled?.()) return
    const purchase = buy(event)
    showDesktopModal(event.clientX, event.clientY)

    if (event.detail === 0) {
      await purchase
      if (document.activeElement === element) {
        announce(html())
      }
    }
  })
}

const createMobileIcon = (sourceButton: HTMLButtonElement, src: string, className: string) => {
  const icon = document.createElement('img')

  for (const attribute of sourceButton.attributes) {
    icon.setAttribute(attribute.name, attribute.value)
  }

  icon.classList.add(className)
  icon.src = src
  icon.loading = 'lazy'
  icon.width = 32
  icon.height = 32

  const i18nKey = getSubTabI18nKey(sourceButton)
  if (i18nKey !== null) {
    const label = i18next.t(i18nKey)
    icon.setAttribute('i18n', i18nKey)
    icon.alt = label
    icon.title = label
    icon.setAttribute('aria-label', label)
  } else {
    const label = sourceButton.textContent?.trim()
    if (label !== undefined && label.length > 0) {
      icon.alt = label
      icon.title = label
      icon.setAttribute('aria-label', label)
    }
  }

  makeKeyboardClickable(icon)

  return icon
}

const createMobileIconContainer = (sourceButton: HTMLButtonElement, icon: HTMLImageElement) => {
  const container = document.createElement('span')

  for (const attribute of sourceButton.attributes) {
    container.setAttribute(attribute.name, attribute.value)
  }

  container.removeAttribute('style')
  container.removeAttribute('i18n')
  container.classList.remove('active-subtab')
  container.classList.add('mobileSubTabIconContainer')

  const i18nKey = getSubTabI18nKey(sourceButton)
  if (i18nKey !== null) {
    const label = i18next.t(i18nKey)
    container.title = label
    container.setAttribute('aria-label', label)
    container.setAttribute('i18n-aria-label', i18nKey)
  }

  icon.removeAttribute('id')
  icon.removeAttribute('style')
  icon.removeAttribute('role')
  icon.removeAttribute('tabindex')
  icon.removeAttribute('i18n-aria-label')
  icon.classList.remove('active-subtab')

  container.appendChild(icon)
  makeKeyboardClickable(container)

  return container
}

const registerMobileSubTabIcons = () => {
  if (!isMobile) {
    return
  }

  for (const { wrapperSelector, icons, remainingControlsLayout = 'inline' } of mobileSubTabIconConfigs) {
    const wrapper = document.querySelector<HTMLElement>(wrapperSelector)
    if (wrapper === null) {
      continue
    }

    wrapper.classList.add('mobileIconSubTabWrapper')

    for (const [buttonID, src] of Object.entries(icons)) {
      const sourceButton = wrapper.querySelector<HTMLButtonElement>(`button#${buttonID}`)
      if (sourceButton === null) {
        continue
      }

      const icon = createMobileIcon(sourceButton, src, 'mobileSubTabIcon')
      const existingIconContainer = sourceButton.parentElement?.parentElement === wrapper
        ? sourceButton.parentElement
        : null

      if (existingIconContainer !== null) {
        icon.removeAttribute('style')
        existingIconContainer.classList.add('mobileSubTabIconContainer')
        sourceButton.replaceWith(icon)
        continue
      }

      sourceButton.replaceWith(
        mobileSubTabIconContainerIDs.has(buttonID)
          ? createMobileIconContainer(sourceButton, icon)
          : icon
      )
    }

    if (wrapper.querySelector(':scope > :not(.mobileSubTabIcon, .mobileSubTabIconContainer)') !== null) {
      wrapper.classList.add(
        remainingControlsLayout === 'inline'
          ? 'mobileIconSubTabWrapperWithInlineControl'
          : 'mobileIconSubTabWrapperWithFullRowControl'
      )
    }
  }
}

const registerMobileStatsIcons = () => {
  if (!isMobile) {
    return
  }

  const wrapper = DOMCacheGetOrSet('statsForNerds')
  for (const [buttonID, src] of Object.entries(mobileStatsIconConfig)) {
    const sourceButton = wrapper.querySelector<HTMLButtonElement>(`button#${buttonID}`)
    if (sourceButton === null) {
      continue
    }

    const icon = createMobileIcon(sourceButton, src, 'mobileStatsNerdsIcon')
    icon.style.backgroundColor = ''
    sourceButton.replaceWith(icon)
  }

  registerSpriteAlias('overfluxPowderImage', 'kOrbPowderMult')
  updateIconsFromSprites(IconSets[player.iconSet][0])
}

const getMobileHeaderContentMaxHeight = (content: HTMLElement) => {
  return Math.max(0, content.scrollHeight)
}

const clampMobileHeaderContentHeight = (height: number, maxHeight: number) => {
  return Math.round(Math.max(0, Math.min(height, maxHeight)))
}

const updateMobileHeaderResizeHandleValue = (handle: HTMLElement, height: number, maxHeight: number) => {
  handle.setAttribute('aria-valuemin', '0')
  handle.setAttribute('aria-valuemax', `${Math.round(maxHeight)}`)
  handle.setAttribute('aria-valuenow', `${Math.round(height)}`)
}

const setMobileHeaderContentHeight = (
  content: HTMLElement,
  handle: HTMLElement,
  height: number,
  persist: boolean
) => {
  const maxHeight = getMobileHeaderContentMaxHeight(content)
  const nextHeight = clampMobileHeaderContentHeight(height, maxHeight)

  if (nextHeight >= maxHeight) {
    content.style.removeProperty('--mobile-header-content-height')
  } else {
    content.style.setProperty('--mobile-header-content-height', `${nextHeight}px`)
  }

  updateMobileHeaderResizeHandleValue(handle, nextHeight, maxHeight)

  if (persist) {
    storageSetItem(
      'mobileHeaderContentHeight',
      nextHeight >= maxHeight ? MOBILE_HEADER_EXPANDED_STORAGE_VALUE : `${nextHeight}`
    )
  }

  requestAnimationFrame(updateMobileSubTabLayout)
}

const registerMobileHeaderResize = () => {
  if (!isMobile) {
    return
  }

  const content = DOMCacheGetOrSet('mobileHeaderContent')
  const handle = DOMCacheGetOrSet('mobileHeaderResizeHandle')
  const storedHeight = storageGetItem('mobileHeaderContentHeight')
  let storedHeightApplied = false

  if (storedHeight !== null && storedHeight !== 'mobileHeaderContentHeight') {
    const parsedHeight = Number.parseInt(storedHeight, 10)
    if (Number.isFinite(parsedHeight)) {
      setMobileHeaderContentHeight(content, handle, parsedHeight, false)
      storedHeightApplied = true
    }
  }

  if (!storedHeightApplied) {
    updateMobileHeaderResizeHandleValue(
      handle,
      content.getBoundingClientRect().height,
      getMobileHeaderContentMaxHeight(content)
    )
  }

  let activePointerId: number | null = null
  let dragStartY = 0
  let dragStartHeight = 0

  handle.addEventListener('focus', () => {
    updateMobileHeaderResizeHandleValue(
      handle,
      content.getBoundingClientRect().height,
      getMobileHeaderContentMaxHeight(content)
    )
  })

  handle.addEventListener('keydown', (event) => {
    let height = content.getBoundingClientRect().height
    switch (event.key) {
      case 'ArrowUp':
        height -= 16
        break
      case 'ArrowDown':
        height += 16
        break
      case 'Home':
        height = 0
        break
      case 'End':
        height = getMobileHeaderContentMaxHeight(content)
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
    setMobileHeaderContentHeight(content, handle, height, true)
  })

  handle.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    activePointerId = event.pointerId
    dragStartY = event.clientY
    dragStartHeight = content.getBoundingClientRect().height
    handle.setPointerCapture(event.pointerId)
    document.body.classList.add('mobileHeaderIsResizing')
    event.preventDefault()
  })

  handle.addEventListener('pointermove', (event) => {
    if (event.pointerId !== activePointerId) {
      return
    }

    setMobileHeaderContentHeight(content, handle, dragStartHeight + event.clientY - dragStartY, false)
    event.preventDefault()
  })

  const finishDragging = (event: PointerEvent) => {
    if (event.pointerId !== activePointerId) {
      return
    }

    activePointerId = null
    document.body.classList.remove('mobileHeaderIsResizing')

    if (handle.hasPointerCapture(event.pointerId)) {
      handle.releasePointerCapture(event.pointerId)
    }

    setMobileHeaderContentHeight(content, handle, content.getBoundingClientRect().height, true)
  }

  handle.addEventListener('pointerup', finishDragging)
  handle.addEventListener('pointercancel', finishDragging)
}

const updateMobileSubTabLayout = () => {
  if (!isMobile) {
    return
  }

  const main = document.querySelector<HTMLElement>('main')
  const mainHeader = DOMCacheGetOrSet('mainHeader')
  if (main === null) {
    return
  }

  const activeMainPanel = Array.from(main.children)
    .find((child): child is HTMLElement => child instanceof HTMLElement && getComputedStyle(child).display !== 'none')
  const activeSubTabWrapper = activeMainPanel?.querySelector<HTMLElement>('.subTabWrapper')
  const subTabHeight = activeSubTabWrapper != null && getComputedStyle(activeSubTabWrapper).display !== 'none'
    ? activeSubTabWrapper.getBoundingClientRect().height
    : 0

  document.body.style.setProperty('--mobile-subtab-height', `${subTabHeight}px`)
  document.body.style.setProperty('--mobile-subtab-top', `${mainHeader.getBoundingClientRect().bottom}px`)
}

const registerMobileSubTabLayout = () => {
  if (!isMobile) {
    return
  }

  const update = () => requestAnimationFrame(updateMobileSubTabLayout)
  const resizeObserver = new ResizeObserver(update)
  resizeObserver.observe(DOMCacheGetOrSet('mainHeader'))
  document.querySelectorAll<HTMLElement>('.subTabWrapper').forEach((element) => resizeObserver.observe(element))

  window.addEventListener('resize', update)
  update()
}

const buyAntUpgrades = () => buyAllAntUpgrades(player.ants.toggles.maxBuyUpgrades)

const buyAntProducersAndMasteries = () => {
  buyAllAntProducers(player.ants.toggles.maxBuyProducers)
  buyAllAntMasteries()
}

const useLotus = () => {
  const timeNow = Date.now()
  const lotusTime = getLotusTimeExpiresAt()
  let extraHTML = ''
  if (lotusTime !== undefined && timeNow < lotusTime) {
    extraHTML = i18next.t('pseudoCoins.lotus.useConfirmMulti')
  }
  Confirm(`${i18next.t('pseudoCoins.lotus.useConfirm')} ${extraHTML}`)
    .then((bool) => {
      if (!bool) {
        return
      }

      if (getOwnedLotus() < 1) {
        void Alert(i18next.t('pseudoCoins.lotus.noLotus'))
        return
      }

      sendToWebsocket(
        JSON.stringify({
          type: 'applied-lotus',
          amount: 1
        })
      )
    })
}

const saveStringHTML = () =>
  [
    i18next.t('settings.saveString.version'),
    i18next.t('settings.saveString.time'),
    i18next.t('settings.saveString.year'),
    i18next.t('settings.saveString.day'),
    i18next.t('settings.saveString.min'),
    i18next.t('settings.saveString.period'),
    i18next.t('settings.saveString.date'),
    i18next.t('settings.saveString.times'),
    i18next.t('settings.saveString.sing'),
    i18next.t('settings.saveString.quarks'),
    i18next.t('settings.saveString.gq'),
    i18next.t('settings.saveString.stage')
  ].join('<br>')

const setPurpleReactantPercentage = (
  reactant: 'ambrosia' | 'redAmbrosia',
  percentage: number
) => {
  if (reactant === 'ambrosia') {
    player.purpleReactor.ambrosiaBarPointPercentage = percentage
  } else {
    player.purpleReactor.redAmbrosiaBarPointPercentage = percentage
  }
}

function visitConsumableTab () {
  changeTab(Tabs.Purchase)
  changeSubTab(Tabs.Purchase, { page: 3 })
}

const bindShopConsumableModal = (
  iconId: string,
  containerId: string,
  name: () => string,
  description: () => string,
  effect: () => string
) => {
  const icon = DOMCacheGetOrSet(iconId)
  const container = DOMCacheGetOrSet(containerId)
  const showModal = (x: number, y: number) => {
    Modal(
      () =>
        `<span style="color: var(--gold-color)">${name()}</span><br><br>
        <span style="color: var(--plum-color)">${description()}</span><br><br>
        <span style="color: var(--limegreen-color)">${effect()}</span>`,
      x,
      y,
      { borderColor: 'var(--gold-color)' },
      MEDIUM_MODAL_UPDATE_TICK,
      icon
    )
  }

  icon.addEventListener('click', (event) => showModal(event.clientX, event.clientY))
  makeKeyboardClickable(icon)

  if (!isMobile) {
    container.addEventListener('mousemove', (event) => showModal(event.clientX, event.clientY))
    container.addEventListener('focusin', (event) => {
      const rect = (event.target as HTMLElement).getBoundingClientRect()
      showModal(rect.x, rect.y + rect.height / 2)
    })
    container.addEventListener('mouseleave', CloseModal)
    container.addEventListener('focusout', CloseModal)
  }
}

const bindLedgerModal = (id: string, html: () => string, borderColor: string) => {
  const element = DOMCacheGetOrSet(id)
  const showLedgerModal = (x: number, y: number) => {
    Modal(html, x, y, { borderColor }, MEDIUM_MODAL_UPDATE_TICK, element)
  }

  makeKeyboardClickable(element)
  element.addEventListener('click', (event) => showLedgerModal(event.clientX, event.clientY))
  if (!isMobile) {
    element.addEventListener('mousemove', (event) => showLedgerModal(event.clientX, event.clientY))
    element.addEventListener('mouseleave', CloseModal)
    element.addEventListener('focus', () => {
      const rect = element.getBoundingClientRect()
      showLedgerModal(rect.x, rect.y + rect.height / 2)
    })
    element.addEventListener('blur', CloseModal)
  }
}

const showAmbrosiaLevels = () => {
  displayLevelsBlueberry()
  displayRedAmbrosiaLevels()
  displayPurpleAmbrosiaLevels()
}

const hideAmbrosiaLevels = () => {
  resetLoadoutOnlyDisplay()
  resetRedAmbrosiaDisplay()
  resetPurpleAmbrosiaDisplay()
}

export const generateEventHandlers = () => {
  enableUpgradeGrid(DOMCacheGetOrSet('researchtable'))
  enableUpgradeGrid(DOMCacheGetOrSet('cubeUpgradeTable'))
  enableUpgradeGrid(DOMCacheGetOrSet('platonicUpgradePics'))
  registerMobileSubTabIcons()
  registerMobileStatsIcons()
  registerMobileHotkeyPanel()
  registerMobileHeaderResize()
  registerHeaderLayoutEditing()
  registerSubTabSwitches()
  registerMobileSubTabLayout()
  window.addEventListener('resize', () => createFitties())

  if (TESTING) {
    const warp = document.createElement('button')
    const dayReset = document.createElement('button')
    warp.textContent = 'Click here to warp time! [TESTING ONLY]'
    warp.setAttribute(
      'style',
      'width: auto; height: 30px; border: 6px solid var(--gold-color);'
    )
    warp.addEventListener('click', () => timeWarp())
    dayReset.textContent = 'Click to force a new day! [TESTING ONLY]'
    dayReset.setAttribute(
      'style',
      'width: auto; height: 30px; border: 6px solid var(--orange-color);'
    )
    dayReset.addEventListener('click', () => dailyReset())

    const consumables = DOMCacheGetOrSet('actualConsumables')
    consumables.appendChild(warp)
    consumables.appendChild(dayReset)

    const corruptionReset = document.createElement('button')
    corruptionReset.textContent = i18next.t('corruptions.resetProgress.button')
    corruptionReset.setAttribute(
      'style',
      'width: auto; height: 30px; border: 2px solid var(--crimson-color);'
    )
    corruptionReset.addEventListener('click', () => resetCorruptionProgress())
    DOMCacheGetOrSet('corruptionDisplays').after(corruptionReset)
  }
  // Offline Button
  DOMCacheGetOrSet('exitOffline').addEventListener('click', () => exitOffline())
  DOMCacheGetOrSet('offlineContainer').addEventListener('dblclick', () => exitOffline())

  // Fast forward button
  DOMCacheGetOrSet('exitFastForward').addEventListener('click', () => exitFastForward())
  DOMCacheGetOrSet('fastForwardContainer').addEventListener('dblclick', () => exitFastForward())

  // UPPER UI ELEMENTS
  // Prelude: Cube/Tesseract/Hypercube/Platonic display UIs (Onclicks)
  for (
    const id of [
      'ascCubeStats',
      'ascTessStats',
      'ascHyperStats',
      'ascPlatonicStats',
      'ascHepteractStats',
      'ascTimeTakenStats'
    ]
  ) {
    makeKeyboardClickable(DOMCacheGetOrSet(id))
  }
  DOMCacheGetOrSet('ascCubeStats').addEventListener('click', () => toggleAscStatPerSecond(1))
  DOMCacheGetOrSet('ascTessStats').addEventListener('click', () => toggleAscStatPerSecond(2))
  DOMCacheGetOrSet('ascHyperStats').addEventListener('click', () => toggleAscStatPerSecond(3))
  DOMCacheGetOrSet('ascPlatonicStats').addEventListener('click', () => toggleAscStatPerSecond(4))
  DOMCacheGetOrSet('ascHepteractStats').addEventListener('click', () => toggleAscStatPerSecond(5))
  DOMCacheGetOrSet('ascTimeTakenStats').addEventListener('click', () => toggleAscStatPerSecond(6))
  // Part 1: Reset Tiers
  const resetButtons = [
    {
      id: 'prestigebtn',
      input: 'prestige',
      label: i18next.t('reset.buttonLabels.prestige'),
      action: () => resetCheck('prestige'),
      borderColor: 'var(--cyan-color)'
    },
    {
      id: 'transcendbtn',
      input: 'transcension',
      label: i18next.t('reset.buttonLabels.transcension'),
      action: () => resetCheck('transcension'),
      borderColor: 'var(--orchid-color)'
    },
    {
      id: 'reincarnatebtn',
      input: 'reincarnation',
      label: i18next.t('reset.buttonLabels.reincarnation'),
      action: () => resetCheck('reincarnation'),
      borderColor: 'var(--green-color)'
    },
    {
      id: 'challengebtn',
      input: 'transcensionChallenge',
      label: i18next.t('reset.buttonLabels.transcensionChallenge'),
      action: () => resetCheck('transcensionChallenge', undefined, true),
      borderColor: 'var(--orchid-color)'
    },
    {
      id: 'reincarnatechallengebtn',
      input: 'reincarnationChallenge',
      label: i18next.t('reset.buttonLabels.reincarnationChallenge'),
      action: () => resetCheck('reincarnationChallenge', undefined, true),
      borderColor: 'var(--green-color)'
    },
    {
      id: 'ascendChallengeBtn',
      input: 'ascensionChallenge',
      label: i18next.t('reset.buttonLabels.ascensionChallenge'),
      action: () => resetCheck('ascensionChallenge'),
      borderColor: 'var(--orange-color)'
    },
    {
      id: 'ascendbtn',
      input: 'ascension',
      label: i18next.t('reset.buttonLabels.ascension'),
      action: () => resetCheck('ascension'),
      borderColor: 'var(--orange-color)'
    },
    {
      id: 'singularitybtn',
      input: 'singularity',
      label: i18next.t('reset.buttonLabels.singularity'),
      action: () => resetCheck('singularity'),
      borderColor: 'var(--lightgoldenrodyellow-color)'
    }
  ] satisfies Array<
    { id: string; input: resetNames; label: string; action: () => void | Promise<void>; borderColor: string }
  >

  for (const reset of resetButtons) {
    const element = DOMCacheGetOrSet(reset.id)
    registerPurchasableModal({
      element,
      html: () => resetDetailsModalHTML(reset.input, element, reset.label),
      style: { borderColor: reset.borderColor },
      buy: async (_, modalAction) => {
        if (isMobile && modalAction !== 'reset') {
          return
        }
        if (isMobile) {
          CloseModal()
        }
        await reset.action()
      },
      mobileButtons: [{ action: 'reset', label: reset.label }],
      updateInterval: MEDIUM_MODAL_UPDATE_TICK
    })
  }

  for (const resetButton of document.getElementsByClassName('resetbtn')) {
    function onFocusMouseover () {
      resetButton.classList.add('hover')
    }

    function onBlurMouseout () {
      resetButton.classList.remove('hover')
    }

    resetButton.addEventListener('mouseover', onFocusMouseover)
    resetButton.addEventListener('focus', onFocusMouseover)

    resetButton.addEventListener('mouseout', onBlurMouseout)
    resetButton.addEventListener('blur', onBlurMouseout)
  }

  // BUILDINGS TAB
  // Part 2: Building Amount Toggles
  for (const type of buyAmountTypes) {
    makeKeyboardClickable(DOMCacheGetOrSet(`${type}one`))
    makeKeyboardClickable(DOMCacheGetOrSet(`${type}max`))
    DOMCacheGetOrSet(`${type}one`).addEventListener('click', () => toggleBuyAmount(1, type))
    DOMCacheGetOrSet(`${type}max`).addEventListener('click', () => toggleBuyAmount('max', type))
  }
  // Part 3: Building Purchasers + Upgrades
  // Accelerator, Multiplier, Accelerator Boost
  DOMCacheGetOrSet('buyaccelerator').addEventListener('click', () => buyBuilding('accelerator'))
  DOMCacheGetOrSet('buymultiplier').addEventListener('click', () => buyBuilding('multiplier'))
  DOMCacheGetOrSet('buyacceleratorboost').addEventListener('click', () => boostAccelerator())

  // Coin, Diamond and Mythos Buildings
  const buildingTypesAlternate2 = ['coin', 'diamond', 'mythos'] as const
  buildingTypesAlternate2.forEach((type) => {
    for (let index2 = 1; index2 <= 5; index2++) {
      const buyButton = DOMCacheGetOrSet(`buy${type}${index2}`)
      buyButton.addEventListener('pointerdown', () => buyBuilding(type, undefined, index2 - 1 as ZeroToFour))
      buyButton.addEventListener('click', (event) => {
        if (event.detail === 0) {
          buyBuilding(type, undefined, index2 - 1 as ZeroToFour)
        }
      })
    }
  })

  // Crystal Upgrades
  for (let index = 1; index <= 5; index++) {
    const buyUpgrade = DOMCacheGetOrSet(`buycrystalupgrade${index}`)
    registerPurchasableModal({
      element: buyUpgrade,
      html: () => crystalUpgradeHTML(index),
      style: { borderColor: 'var(--cyan-color)' },
      buy: () => {
        buyCrystalUpgrades(index)
        crystalupgradedescriptions(index)
      },
      mobileButtons: [{ action: 'buy', label: i18next.t('general.buyOne') }]
    })
  }

  // Particle Buildings
  for (let index = 0; index < 5; index++) {
    DOMCacheGetOrSet(`buyparticles${index + 1}`).addEventListener(
      'click',
      () => buyBuilding('particle', undefined, index as ZeroToFour)
    )
  }

  // Tesseract Buildings
  for (let index = 0; index < 5; index++) {
    const buyTesseracts = DOMCacheGetOrSet(`buyTesseracts${index + 1}`)
    buyTesseracts.addEventListener('pointerdown', () => buyTesseractBuilding((index + 1) as OneToFive))
    buyTesseracts.addEventListener('click', (event) => {
      if (event.detail === 0) {
        buyTesseractBuilding((index + 1) as OneToFive)
      }
    })
    DOMCacheGetOrSet(`tesseractAutoToggle${index + 1}`).addEventListener(
      'click',
      () => toggleAutoTesseracts(index + 1)
    )
  }

  // Constant Upgrades
  for (let index = 0; index < 10; index++) {
    const buyConstantUpgrade = DOMCacheGetOrSet(`buyConstantUpgrade${index + 1}`)
    registerPurchasableModal({
      element: buyConstantUpgrade,
      html: () => constantUpgradeHTML(index + 1),
      style: { borderColor: 'var(--gold-color)' },
      buy: () => {
        buyConstantUpgrades(index + 1)
        constantUpgradeDescriptions(index + 1)
      },
      mobileButtons: [{ action: 'buy', label: i18next.t('general.buyOne') }]
    })
  }

  // Part 4: Toggles
  // I'm just addressing all global toggles here
  const toggles = document.querySelectorAll<HTMLElement>('.auto[toggleid]')
  toggles.forEach((b) => b.addEventListener('click', () => toggleSettings(b)))
  const buildingAutomationToggles = document.querySelectorAll<HTMLButtonElement>('.buildingAutomationToggle')
  buildingAutomationToggles.forEach((button) =>
    button.addEventListener('click', () => {
      toggleAllBuildingAutomation(button)
      toggleauto()
    })
  )
  const automatedBuildingVisibilityToggles = document.querySelectorAll<HTMLButtonElement>(
    '.automatedBuildingVisibilityToggle'
  )
  automatedBuildingVisibilityToggles.forEach((button) =>
    button.addEventListener('click', () => {
      toggleAutomatedBuildingVisibility(button)
    })
  )
  // Toggles auto reset type (between TIME and AMOUNT for 3 first Tiers, and between PERCENTAGE and AMOUNT for Tesseracts)
  DOMCacheGetOrSet('prestigeautotoggle').addEventListener('click', () => toggleAutoPrestigeMode())
  DOMCacheGetOrSet('transcendautotoggle').addEventListener('click', () => toggleAutoTranscendMode())
  DOMCacheGetOrSet('reincarnateautotoggle').addEventListener('click', () => toggleAutoReincarnateMode())
  DOMCacheGetOrSet('tesseractautobuymode').addEventListener('click', () => toggleAutoAscensionMode())
  // Toggles auto reset amount required to trigger
  DOMCacheGetOrSet('prestigeamount').addEventListener('blur', () => updateAutoReset(1))
  DOMCacheGetOrSet('transcendamount').addEventListener('blur', () => updateAutoReset(2))
  DOMCacheGetOrSet('reincarnationamount').addEventListener('blur', () => updateAutoReset(3))
  DOMCacheGetOrSet('autoAntSacrificeAmount').addEventListener('blur', () => updateAutoReset(5))
  // Tesseract-specific of the above. I don't know why I didn't standardize names here.
  DOMCacheGetOrSet('tesseractautobuytoggle').addEventListener('click', () => toggleautobuytesseract())
  DOMCacheGetOrSet('tesseractAmount').addEventListener('blur', () => updateTesseractAutoBuyAmount())
  // Auto Opening of Cubes
  DOMCacheGetOrSet('cubeOpensInput').addEventListener('blur', () => updateAutoCubesOpens(1))
  DOMCacheGetOrSet('tesseractsOpensInput').addEventListener('blur', () => updateAutoCubesOpens(2))
  DOMCacheGetOrSet('hypercubesOpensInput').addEventListener('blur', () => updateAutoCubesOpens(3))
  DOMCacheGetOrSet('platonicCubeOpensInput').addEventListener('blur', () => updateAutoCubesOpens(4))
  DOMCacheGetOrSet('openCubes').addEventListener('click', () => toggleautoopensCubes(1))
  DOMCacheGetOrSet('openTesseracts').addEventListener('click', () => toggleautoopensCubes(2))
  DOMCacheGetOrSet('openHypercubes').addEventListener('click', () => toggleautoopensCubes(3))
  DOMCacheGetOrSet('openPlatonicCube').addEventListener('click', () => toggleautoopensCubes(4))

  // UPGRADES TAB
  // For all upgrades in the Upgrades Tab (125) count, we have the same mouseover event. So we'll work on those first.
  DOMCacheGetOrSet('buyAllUpgrades').addEventListener('click', () => buyAllUpgrades(false))
  DOMCacheGetOrSet('togglePurchasedUpgrades').addEventListener('click', togglePurchasedUpgrades)

  // ACHIEVEMENTS TAB
  // TODO: Remove 1 indexing
  /*for (let index = 1; index <= achievementpointvalues.length - 1; index++) {
    // Onmouseover events (Achievement descriptions)
    const achievement = DOMCacheGetOrSet(`ach${index}`)
    achievement.addEventListener('mouseover', () => achievementdescriptions(index))
    achievement.addEventListener('focus', () => achievementdescriptions(index))
  }*/

  const achievementProgress = DOMCacheGetOrSet('showAchievementProgress')

  if (isMobile) {
    achievementProgress.addEventListener('click', function(this: HTMLElement) {
      const toggled = this.toggleAttribute('show-progress')
      if (!toggled) {
        resetAchievementProgressDisplay()
      } else {
        displayAchievementProgress()
      }
    })
  } else {
    achievementProgress.addEventListener('mouseover', () => displayAchievementProgress())
    achievementProgress.addEventListener('focus', () => displayAchievementProgress())
    achievementProgress.addEventListener('mouseout', () => resetAchievementProgressDisplay())
    achievementProgress.addEventListener('blur', () => resetAchievementProgressDisplay())
  }

  // RUNES TAB [And all corresponding subtabs]

  // RUNES TAB

  DOMCacheGetOrSet('buyAllRunes').addEventListener('click', () => buyAllRuneLevels(player.offerings))
  DOMCacheGetOrSet('buyAllBlessings').addEventListener('click', () => buyAllBlessingLevels(player.offerings))
  DOMCacheGetOrSet('buyAllSpirits').addEventListener('click', () => buyAllSpiritLevels(player.offerings))

  // CHALLENGES TAB
  // Part 1: Challenges
  // Challenge 1-15 buttons
  for (let index = 0; index < 15; index++) {
    const challenge = DOMCacheGetOrSet(`challenge${index + 1}`)
    challenge.setAttribute('i18n-aria-label', `challenges.${index + 1}.progressName`)
    challenge.setAttribute('aria-describedby', `challenge${index + 1}level`)
    makeKeyboardClickable(challenge)
    challenge.addEventListener('click', (event) => {
      setChallengeFocus(index + 1)
      if (event.detail === 0) {
        challengeDisplay(index + 1)
        DOMCacheGetOrSet('startChallenge').focus()
      }
    })
    challenge.addEventListener(
      'dblclick',
      () => {
        setChallengeFocus(index + 1)
        toggleChallenges(G.triggerChallenge, false)
      }
    )
  }
  // Part 2: QoL Buttons
  // Individual buttons (Start, Retry)
  DOMCacheGetOrSet('startChallenge').addEventListener('click', () => toggleChallenges(G.triggerChallenge, false))
  DOMCacheGetOrSet('retryChallenge').addEventListener('click', () => toggleRetryChallenges())
  // Autochallenge buttons
  DOMCacheGetOrSet('toggleAutoChallengeIgnore').addEventListener(
    'click',
    () => toggleAutoChallengesIgnore(G.triggerChallenge)
  )
  DOMCacheGetOrSet('toggleAutoChallengeStart').addEventListener('click', () => toggleAutoChallengeRun())
  DOMCacheGetOrSet('startAutoChallengeTimerInput').addEventListener(
    'input',
    () => {
      updateAutoChallenge(1)
    }
  )
  DOMCacheGetOrSet('exitAutoChallengeTimerInput').addEventListener(
    'input',
    () => {
      updateAutoChallenge(2)
    }
  )
  DOMCacheGetOrSet('enterAutoChallengeTimerInput').addEventListener(
    'input',
    () => {
      updateAutoChallenge(3)
    }
  )

  // RESEARCH TAB
  // Part 1: Researches
  // There are 200 researches, ideally in rewrite 200 would instead be length of research list/array
  for (let index = 1; index <= 200; index++) {
    const research = DOMCacheGetOrSet(`res${index}`)
    const buySelectedResearch = (buyMaxOverride?: boolean) => {
      buyResearch(index, false, false, buyMaxOverride)
      if (player.autoResearchMode === 'manual' && player.autoResearchToggle) {
        updateResearchAuto(index)
      }
    }

    if (isMobile) {
      research.setAttribute('aria-haspopup', 'dialog')
      const updateDescription = researchDescriptions.bind(null, index)

      research.addEventListener('click', (event) => {
        updateDescription()
        let buyMaxOverride: boolean | undefined

        Modal(
          () => `${researchModalHTML(index, false, buyMaxOverride)}${modalBuyButtonsHTML()}`,
          event.clientX,
          event.clientY,
          { borderColor: 'var(--limegreen-color)' },
          MEDIUM_MODAL_UPDATE_TICK,
          {
            targetElement: research,
            buttonClick: (button) => {
              buyMaxOverride = button.dataset.modalAction === 'max'
              buySelectedResearch(buyMaxOverride)
            }
          }
        )
      })
      continue
    }

    research.addEventListener('click', () => buySelectedResearch())
    research.addEventListener('mouseover', () => {
      if (player.toggles[38] && player.highestSingularityCount > 0) {
        const auto = false
        const hover = true
        buyResearch(index, auto, hover)
      }
      researchDescriptions(index)
    })
    research.addEventListener('focus', () => researchDescriptions(index))
  }

  // Part 2: QoL buttons
  DOMCacheGetOrSet('toggleresearchbuy').addEventListener('click', () => toggleResearchBuy())
  DOMCacheGetOrSet('toggleautoresearch').addEventListener('click', () => toggleAutoResearch())
  DOMCacheGetOrSet('toggleautoresearchmode').addEventListener('click', () => toggleAutoResearchMode())
  DOMCacheGetOrSet('toggleMaxedResearches').addEventListener('click', toggleMaxedResearches)

  const buyAllAntUpgradesButton = DOMCacheGetOrSet('buyAllAntUpgrades')
  const buyAllAntProducersButton = DOMCacheGetOrSet('buyAllAntProducers')

  // Keep the existing modal behavior for browser builds, including browsers on mobile devices.
  if (PLATFORM === 'mobile') {
    buyAllAntUpgradesButton.addEventListener('click', buyAntUpgrades)
    buyAllAntProducersButton.addEventListener('click', buyAntProducersAndMasteries)
  } else {
    registerPurchasableModal({
      element: buyAllAntUpgradesButton,
      html: allAntUpgradeHTML,
      style: { borderColor: 'var(--crimson-color)' },
      buy: buyAntUpgrades,
      mobileButtons: [{ action: 'buyAll', label: i18next.t('ants.buyAllUpgrades') }],
      updateInterval: MEDIUM_MODAL_UPDATE_TICK
    })
    registerPurchasableModal({
      element: buyAllAntProducersButton,
      html: allAntProducerHTML,
      style: { borderColor: 'var(--gold-color)' },
      buy: buyAntProducersAndMasteries,
      mobileButtons: [{ action: 'buyAll', label: i18next.t('ants.buyAllProducers') }],
      updateInterval: MEDIUM_MODAL_UPDATE_TICK
    })
  }

  for (let ant = AntProducers.Workers; ant <= LAST_ANT_PRODUCER; ant++) {
    const antTier = DOMCacheGetOrSet(`anttier${ant + 1}`)
    antTier.style.setProperty('--glow-color', antProducerData[ant].color)
    registerPurchasableModal({
      element: antTier,
      html: () => antProducerHTML(ant),
      style: { borderColor: antProducerData[ant].color },
      buy: (_event, action) =>
        buyAntProducers(
          ant,
          action === 'max' || (action === undefined && player.ants.toggles.maxBuyProducers)
        )
    })

    const antMastery = DOMCacheGetOrSet(`antMastery${ant + 1}`)
    const blendedColor = `color-mix(in srgb, ${antProducerData[ant].color} 75%, var(--lime-color) 25%)`
    antMastery.style.setProperty(
      '--glow-color',
      blendedColor
    )
    registerPurchasableModal({
      element: antMastery,
      html: () => antMasteryHTML(ant),
      style: { borderColor: blendedColor },
      buy: () => buyAntMastery(ant),
      mobileButtons: [{ action: 'buy', label: i18next.t('general.upgrade') }]
    })
  }
  // Part 2: Ant Upgrades
  for (let upgrade = AntUpgrades.AntSpeed; upgrade <= LAST_ANT_UPGRADE; upgrade++) {
    const antUpgrade = DOMCacheGetOrSet(`antUpgrade${upgrade + 1}`)

    antUpgrade.style.setProperty(
      '--glow-color',
      `color-mix(in srgb, ${antUpgradeData[upgrade].antUpgradeHTML.color} 75%, var(--crimson-color) 25%)`
    )

    registerPurchasableModal({
      element: antUpgrade,
      html: () => antUpgradeHTML(upgrade),
      style: { borderColor: 'var(--burlywood-color)' },
      buy: () => buyAntUpgrade(upgrade, player.ants.toggles.maxBuyUpgrades),
      mobileButtons: [{ action: 'buy', label: i18next.t('general.upgrade') }]
    })
  }
  // Part 3: Sacrifice
  DOMCacheGetOrSet('antSacrifice').addEventListener('click', () => confirmAntSacrifice())
  DOMCacheGetOrSet('immortalELOInfoToggleButton').addEventListener('click', () => toggleRebornELOInfo())

  const alwaysMaxRebornELOToggle = DOMCacheGetOrSet('alwaysMaxRebornELOToggle')
  const onlyMaxRebornELOToggle = DOMCacheGetOrSet('onlyMaxRebornELOToggle')

  alwaysMaxRebornELOToggle.addEventListener('change', () => {
    toggleAlwaysSacrificeMaxRebornELO()
    updateAlwaysSacrificeMaxRebornELOToggle(player.ants.toggles.alwaysSacrificeMaxRebornELO)
  })

  onlyMaxRebornELOToggle.addEventListener('change', () => {
    toggleOnlySacrificeMaxRebornELO()
    updateOnlySacrificeMaxRebornELOToggle(player.ants.toggles.onlySacrificeMaxRebornELO)
  })

  DOMCacheGetOrSet('use-lotus').addEventListener('click', useLotus)
  DOMCacheGetOrSet('use-lotus-collapsed').addEventListener('click', useLotus)

  // Part 3.5: Leaderboard
  DOMCacheGetOrSet('antLeaderboardToggle').addEventListener('click', () => toggleLeaderboardMode())
  bindLedgerModal('antLeaderboardValueAmount', antCornerStageHTML, 'var(--orange-color)')

  bindLedgerModal('antLeaderboardQuarkValueAmount', antCornerQuarkHTML, 'var(--cyan-color)')

  // Part 4: QoL Buttons
  DOMCacheGetOrSet('toggleBuyAntProducerMax').addEventListener('click', () => toggleMaxBuyAntProducer())
  DOMCacheGetOrSet('toggleBuyAntUpgradesMax').addEventListener('click', () => toggleMaxBuyAntUpgrade())
  DOMCacheGetOrSet('toggleAutobuyAntProducer').addEventListener('click', () => toggleAutobuyAntProducer())
  DOMCacheGetOrSet('toggleAutobuyAntMastery').addEventListener('click', () => toggleAutobuyAntMastery())
  DOMCacheGetOrSet('toggleAutobuyAntUpgrades').addEventListener('click', () => toggleAutobuyAntUpgrade())
  DOMCacheGetOrSet('toggleAutoSacrificeAnt').addEventListener('click', () => toggleAutoAntSacrificeEnabled())
  DOMCacheGetOrSet('autoSacrificeAntMode').addEventListener('click', () => toggleAutoAntSacrificeMode())

  // WOW! Cubes Tab
  // Part 1: Cube Upgrades
  const cubeUpgradeModalStyle = { borderColor: 'var(--gold-color)' }
  const desktopCubeUpgradeModal = (index: number, cubeUpgrade: HTMLElement, x: number, y: number) => {
    cubeUpgradeDesc(index)
    const image = cubeUpgrade.querySelector('img')

    Modal(
      () => cubeUpgradeModalHTML(index, player.cubeUpgradesBuyMaxToggle, image?.style.cssText),
      x,
      y,
      cubeUpgradeModalStyle,
      MEDIUM_MODAL_UPDATE_TICK,
      cubeUpgrade
    )
  }

  const mobileCubeUpgradeModal = (index: number, cubeUpgrade: HTMLElement, event: MouseEvent) => {
    cubeUpgradeDesc(index)
    let buyMaxOverride = player.cubeUpgradesBuyMaxToggle
    const image = cubeUpgrade.querySelector('img')

    Modal(
      () => `${cubeUpgradeModalHTML(index, buyMaxOverride, image?.style.cssText)}${modalBuyButtonsHTML()}`,
      event.clientX,
      event.clientY,
      cubeUpgradeModalStyle,
      MEDIUM_MODAL_UPDATE_TICK,
      {
        targetElement: cubeUpgrade,
        buttonClick: (button) => {
          buyMaxOverride = button.dataset.modalAction === 'max'
          buyCubeUpgrades(index, buyMaxOverride)
        }
      }
    )
  }

  for (let index = 1; index < player.cubeUpgrades.length; index++) {
    const cubeUpgrade = DOMCacheGetOrSet(`cubeUpg${index}`)
    if (isMobile) {
      cubeUpgrade.setAttribute('aria-haspopup', 'dialog')
      cubeUpgrade.addEventListener('click', (event) => mobileCubeUpgradeModal(index, cubeUpgrade, event))
      continue
    }

    cubeUpgrade.addEventListener('mousemove', (event) => {
      desktopCubeUpgradeModal(index, cubeUpgrade, event.clientX, event.clientY)
    })
    cubeUpgrade.addEventListener('focus', () => {
      const elmRect = cubeUpgrade.getBoundingClientRect()
      desktopCubeUpgradeModal(index, cubeUpgrade, elmRect.x, elmRect.y + elmRect.height / 2)
    })
    cubeUpgrade.addEventListener('mouseout', CloseModal)
    cubeUpgrade.addEventListener('blur', CloseModal)
    cubeUpgrade.addEventListener('click', (event) => {
      buyCubeUpgrades(index)
      desktopCubeUpgradeModal(index, cubeUpgrade, event.clientX, event.clientY)
      if (event.detail === 0) {
        announce(cubeUpgradeModalHTML(index, player.cubeUpgradesBuyMaxToggle))
      }
    })
  }

  // Toggle
  DOMCacheGetOrSet('toggleCubeBuy').addEventListener('click', () => toggleMaxBuyCube())
  DOMCacheGetOrSet('toggleAutoCubeUpgrades').addEventListener('click', () => autoCubeUpgradesToggle())

  // Part 2: Cube Opening Buttons
  // Wow Cubes
  DOMCacheGetOrSet('open1Cube').addEventListener('click', () => cubes.wowCubes.open(1, false))
  DOMCacheGetOrSet('open20Cube').addEventListener(
    'click',
    () => cubes.wowCubes.open(Math.floor(player.wowCubes / 10), false)
  )
  DOMCacheGetOrSet('open1000Cube').addEventListener(
    'click',
    () => cubes.wowCubes.open(Math.floor(player.wowCubes / 2), false)
  )
  DOMCacheGetOrSet('openCustomCube').addEventListener('click', () => cubes.wowCubes.openCustom())
  DOMCacheGetOrSet('openMostCube').addEventListener('click', () => cubes.wowCubes.open(0, true))
  // Wow Tesseracts
  DOMCacheGetOrSet('open1Tesseract').addEventListener('click', () => cubes.wowTesseracts.open(1, false))
  DOMCacheGetOrSet('open20Tesseract').addEventListener('click', () =>
    cubes.wowTesseracts.open(
      Math.floor(player.wowTesseracts / 10),
      false
    ))
  DOMCacheGetOrSet('open1000Tesseract').addEventListener('click', () =>
    cubes.wowTesseracts.open(
      Math.floor(player.wowTesseracts / 2),
      false
    ))
  DOMCacheGetOrSet('openCustomTesseract').addEventListener('click', () => cubes.wowTesseracts.openCustom())
  DOMCacheGetOrSet('openMostTesseract').addEventListener('click', () => cubes.wowTesseracts.open(1, true))
  // Wow Hypercubes
  DOMCacheGetOrSet('open1Hypercube').addEventListener('click', () => cubes.wowHypercubes.open(1, false))
  DOMCacheGetOrSet('open20Hypercube').addEventListener('click', () =>
    cubes.wowHypercubes.open(
      Math.floor(player.wowHypercubes / 10),
      false
    ))
  DOMCacheGetOrSet('open1000Hypercube').addEventListener('click', () =>
    cubes.wowHypercubes.open(
      Math.floor(player.wowHypercubes / 2),
      false
    ))
  DOMCacheGetOrSet('openCustomHypercube').addEventListener('click', () => cubes.wowHypercubes.openCustom())
  DOMCacheGetOrSet('openMostHypercube').addEventListener('click', () => cubes.wowHypercubes.open(1, true))
  // Wow Platonic Cubes
  DOMCacheGetOrSet('open1PlatonicCube').addEventListener('click', () => cubes.wowPlatonicCubes.open(1, false))
  DOMCacheGetOrSet('open40kPlatonicCube').addEventListener('click', () =>
    cubes.wowPlatonicCubes.open(
      Math.floor(player.wowPlatonicCubes / 10),
      false
    ))
  DOMCacheGetOrSet('open1mPlatonicCube').addEventListener('click', () =>
    cubes.wowPlatonicCubes.open(
      Math.floor(player.wowPlatonicCubes / 2),
      false
    ))
  DOMCacheGetOrSet('openCustomPlatonicCube').addEventListener('click', () => cubes.wowPlatonicCubes.openCustom())
  DOMCacheGetOrSet('openMostPlatonicCube').addEventListener('click', () => cubes.wowPlatonicCubes.open(1, true))

  DOMCacheGetOrSet('maxPlatToggle').addEventListener('click', () => toggleMaxPlat())
  // Part 3: Platonic Upgrade Section
  for (let upgradeIndex = 1; upgradeIndex < player.platonicUpgrades.length; upgradeIndex++) {
    const platonicUpgrade = DOMCacheGetOrSet(`platUpg${upgradeIndex}`)
    const platonicUpgradeImage = DOMCacheGetOrSet(`platUpg${upgradeIndex}Image`)
    platonicUpgrade.setAttribute('i18n-aria-label', 'wowCubes.platonicUpgrades.descriptionBox.modalTitle')
    platonicUpgrade.setAttribute('i18n-aria-label-options', JSON.stringify({ index: upgradeIndex }))
    platonicUpgrade.addEventListener('focus', () => createPlatonicDescription(upgradeIndex))

    if (isMobile) {
      platonicUpgrade.addEventListener('click', () => createPlatonicDescription(upgradeIndex))
      registerPurchasableModal({
        element: platonicUpgrade,
        html: () => platonicUpgradeModalHTML(upgradeIndex, platonicUpgradeImage.style.cssText),
        style: { borderColor: 'var(--orchid-color)' },
        buy: () => {
          buyPlatonicUpgrades(upgradeIndex)
        },
        mobileButtons: [
          {
            action: 'buy',
            label: i18next.t('wowCubes.platonicUpgrades.descriptionBox.buyButton')
          }
        ],
        updateInterval: MEDIUM_MODAL_UPDATE_TICK
      })
    } else {
      platonicUpgrade.addEventListener('mouseover', () => createPlatonicDescription(upgradeIndex))
      platonicUpgrade.addEventListener('click', () => buyPlatonicUpgrades(upgradeIndex))
    }
  }
  DOMCacheGetOrSet('toggleAutoPlatonicUpgrades').addEventListener('click', () => autoPlatonicUpgradesToggle())

  // Part 4: Hepteract Subtab

  for (const key of hepteractKeys) {
    const moused = DOMCacheGetOrSet(`${key}Hepteract`)
    moused.setAttribute('role', 'group')
    moused.setAttribute('aria-labelledby', `${key}HepteractImage`)
    moused.addEventListener('mouseover', () => hepteractDescriptions(key))
    moused.addEventListener('focusin', () => hepteractDescriptions(key))

    const craft = DOMCacheGetOrSet(`${key}HepteractCraft`)
    craft.addEventListener('click', () => craftHepteracts(key))

    const craftMax = DOMCacheGetOrSet(`${key}HepteractCraftMax`)
    craftMax.addEventListener('click', () => craftHepteracts(key, true))

    const cap = DOMCacheGetOrSet(`${key}HepteractCap`)
    cap.addEventListener('click', () => expandHepteracts(key))

    const auto = DOMCacheGetOrSet(`${key}HepteractAuto`)
    auto.addEventListener('click', () => toggleAutomaticHepteracts(key))
  }

  DOMCacheGetOrSet('hepteractToQuark').addEventListener('mouseover', () => hepteractToOverfluxOrbDescription())
  DOMCacheGetOrSet('hepteractToQuark').addEventListener('focusin', () => hepteractToOverfluxOrbDescription())
  DOMCacheGetOrSet('hepteractToQuarkTrade').addEventListener('click', () => tradeHepteractToOverfluxOrb())
  DOMCacheGetOrSet('hepteractToQuarkTradeMax').addEventListener('click', () => tradeHepteractToOverfluxOrb(true))
  DOMCacheGetOrSet('hepteractToQuarkTradeAuto').addEventListener('click', () => toggleAutoBuyOrbs())
  DOMCacheGetOrSet('overfluxPowder').addEventListener('mouseover', () => overfluxPowderDescription())
  DOMCacheGetOrSet('overfluxPowder').addEventListener('focusin', () => overfluxPowderDescription())
  DOMCacheGetOrSet('powderDayWarp').addEventListener('click', () => overfluxPowderWarp())
  DOMCacheGetOrSet('warpAuto').addEventListener('click', () => toggleAutoWarp())

  DOMCacheGetOrSet('hepteractAutoPercentageButton').addEventListener(
    'click',
    () => toggleHepteractAutoPercentage()
  )

  // CORRUPTION TAB
  // Part 1: Displays
  registerCorruptionDetailsModal(DOMCacheGetOrSet('corruptionExitIcon'), 'exit')
  registerCorruptionDetailsModal(DOMCacheGetOrSet('corruptionCubeBankIcon'), 'cubeBank')
  DOMCacheGetOrSet('corruptionCleanse').addEventListener('click', () => corruptionCleanseConfirm())
  DOMCacheGetOrSet('corruptionCleanseConfirm').addEventListener('click', () => cleanseCorruptions())
  DOMCacheGetOrSet('corruptionAutoIncreaseToggle').addEventListener('change', () => toggleCorruptionAutoIncrease())
  DOMCacheGetOrSet('corruptionCleanseToHighestToggle').addEventListener(
    'change',
    () => toggleCorruptionCleanseToHighest()
  )
  DOMCacheGetOrSet('corruptionCleanseKeepsNextToggle').addEventListener(
    'change',
    () => toggleCorruptionCleanseKeepsNext()
  )
  DOMCacheGetOrSet('corruptionShowRealTimeToggle').addEventListener('change', () => toggleCorruptionShowRealTime())
  for (const [id, delta] of corruptionLevelSteps) {
    DOMCacheGetOrSet(id).addEventListener('click', () => changeNextCorruptionLevel(delta))
  }
  DOMCacheGetOrSet('corruptionLevelMin').addEventListener('click', () => setNextCorruptionLevel(0))
  DOMCacheGetOrSet('corruptionLevelMax').addEventListener('click', () => maxNextCorruptionLevel())
  DOMCacheGetOrSet('corruptionLevelInput').addEventListener('change', (event) => {
    setNextCorruptionLevel(Number((event.target as HTMLInputElement).value))
  })

  // Extra toggle
  DOMCacheGetOrSet('ascensionAutoEnable').addEventListener('click', () => toggleAutoAscendResetActive())

  // SETTNGS TAB
  const t = document.querySelectorAll<HTMLElement>('.statsNerds')
  for (const s of t) {
    s.addEventListener('click', (e) => displayStats(e.target as HTMLElement))
  }

  DOMCacheGetOrSet('summaryGeneration').addEventListener('click', () => generateExportSummary())

  // Various functions
  const saveStringInput = DOMCacheGetOrSet('saveStringInput')

  DOMCacheGetOrSet('exportgame').addEventListener('click', () => exportSynergism())
  saveStringInput.addEventListener('blur', (e) => updateSaveString(e.target as HTMLInputElement))
  DOMCacheGetOrSet('savegame').addEventListener('click', () => saveSynergy(true))
  DOMCacheGetOrSet('deleteGame').addEventListener('click', () => resetGame(false))
  DOMCacheGetOrSet('preloadDeleteGame').addEventListener('click', () => reloadDeleteGame())
  DOMCacheGetOrSet('preloadExportSave').addEventListener('click', () => exportStoredSave())
  DOMCacheGetOrSet('preloadImportSave').addEventListener('click', () => DOMCacheGetOrSet('importfile').click())
  DOMCacheGetOrSet('promocodes').addEventListener('click', () => promocodesPrompt())
  DOMCacheGetOrSet('addCodeBox').addEventListener('mouseover', () => promocodesInfo('add'))
  DOMCacheGetOrSet('addCodeBox').addEventListener('focusin', () => promocodesInfo('add'))
  DOMCacheGetOrSet('addCode').addEventListener('click', () => promocodes('add'))
  DOMCacheGetOrSet('addCodeAll').addEventListener('click', () => promocodes('add', addCodeAvailableUses()))
  DOMCacheGetOrSet('addCodeOne').addEventListener('click', () => promocodes('add', 1))
  DOMCacheGetOrSet('dailyCode').addEventListener('click', () => promocodes('daily'))
  DOMCacheGetOrSet('dailyCode').addEventListener('mouseover', () => promocodesInfo('daily'))
  DOMCacheGetOrSet('dailyCode').addEventListener('focusin', () => promocodesInfo('daily'))
  DOMCacheGetOrSet('timeCode').addEventListener('click', () => promocodes('time'))
  DOMCacheGetOrSet('timeCode').addEventListener('mouseover', () => promocodesInfo('time'))
  DOMCacheGetOrSet('timeCode').addEventListener('focusin', () => promocodesInfo('time'))
  if (isMobile) {
    const promocodeStatus = document.createElement('p')
    promocodeStatus.id = 'promocodeStatus'
    DOMCacheGetOrSet('promocodeinfo').before(promocodeStatus)
  }
  DOMCacheGetOrSet('historyTogglePerSecondButton').addEventListener(
    'click',
    () => resetHistoryTogglePerSecond()
  )
  DOMCacheGetOrSet('resetHotkeys').addEventListener('click', () => resetHotkeys())
  DOMCacheGetOrSet('notation').addEventListener('click', () => toggleAnnotation())
  DOMCacheGetOrSet('iconSet').addEventListener('click', () => toggleIconSet(player.iconSet + 1))
  DOMCacheGetOrSet('monospaceFont').addEventListener('click', () => toggleMonospaceFont())
  DOMCacheGetOrSet('statSymbols').addEventListener('click', () => toggleStatSymbol())
  if (TESTING) {
    const testingDtMultiplierSetting = document.createElement('div')
    testingDtMultiplierSetting.className = 'appearanceSetting'
    const testingDtMultiplierTitle = document.createElement('p')
    testingDtMultiplierTitle.textContent = i18next.t('settings.testingDtMultiplier')
    const testingDtMultiplierSlider = document.createElement('input')
    testingDtMultiplierSlider.type = 'range'
    testingDtMultiplierSlider.min = '0.1'
    testingDtMultiplierSlider.max = '10'
    testingDtMultiplierSlider.step = '0.1'
    testingDtMultiplierSlider.value = '1'
    testingDtMultiplierSlider.setAttribute('aria-label', i18next.t('settings.testingDtMultiplier'))
    const testingDtMultiplierValue = document.createElement('p')
    testingDtMultiplierValue.textContent = i18next.t('settings.testingDtMultiplierValue', { x: '1.0' })
    testingDtMultiplierSlider.addEventListener('input', () => {
      const requested = testingDtMultiplierSlider.valueAsNumber
      G.testingDtMultiplier = Number.isFinite(requested) ? Math.min(10, Math.max(0.1, requested)) : 1
      testingDtMultiplierValue.textContent = i18next.t('settings.testingDtMultiplierValue', {
        x: G.testingDtMultiplier.toFixed(1)
      })
    })
    testingDtMultiplierSetting.append(testingDtMultiplierTitle, testingDtMultiplierSlider, testingDtMultiplierValue)
    document.querySelector('.appearanceSettings')!.append(testingDtMultiplierSetting)
  }

  saveStringInput.addEventListener('mousemove', (e) => Modal(() => saveStringHTML(), e.clientX, e.clientY))
  saveStringInput.addEventListener('focus', () => {
    const elmRect = saveStringInput.getBoundingClientRect()
    Modal(
      () => saveStringHTML(),
      elmRect.x,
      elmRect.y + elmRect.height / 2,
      {},
      MEDIUM_MODAL_UPDATE_TICK,
      saveStringInput
    )
  })
  saveStringInput.addEventListener('mouseout', CloseModal)
  if (!isMobile) {
    saveStringInput.addEventListener('blur', CloseModal)
  }

  document.querySelector('#thirdParty > #discord > button')?.addEventListener(
    'click',
    () => location.href = 'https://www.discord.gg/ameCknq' // TODO: redirect with synergism.cc
  )
  document.querySelector('#thirdParty > #patreon > button')?.addEventListener('click', () => {
    changeTab(Tabs.Purchase)
    changeSubTab(Tabs.Purchase, { page: 1 })
  })

  if (PLATFORM === 'browser') {
    DOMCacheGetOrSet('platformWeb').classList.add('currentPlatform')
    for (const [id, url] of platformStoreLinks) {
      const tile = DOMCacheGetOrSet(id)
      tile.classList.add('platformLink')
      makeKeyboardClickable(tile)
      tile.setAttribute('role', 'link')
      tile.addEventListener('click', () => window.open(url, '_blank', 'noopener'))
    }
  } else if (PLATFORM === 'steam') {
    DOMCacheGetOrSet('platformSteam').classList.add('currentPlatform')
  } else if (PLATFORM === 'mobile') {
    import('@capacitor/core')
      .then(({ Capacitor }) => {
        if (Capacitor.getPlatform() === 'ios') {
          DOMCacheGetOrSet('platformIOS').classList.add('currentPlatform')
          DOMCacheGetOrSet('platformAndroid').remove()
        } else {
          DOMCacheGetOrSet('platformAndroid').classList.add('currentPlatform')
        }
      })
      .catch(console.error)
  }

  // SHOP TAB

  /*

TODO: Fix this entire tab it's utter shit
- Update (Jan. 23rd 2025) this is still shit PLATONIC! - Khafra

  */

  // Part 1: The Settings
  /*Toggle Shop Confirmations*/ DOMCacheGetOrSet(
    'toggleConfirmShop'
  ).addEventListener('click', () => toggleShopConfirmation())
  /*Toggle Shop Buy Max*/ DOMCacheGetOrSet('toggleBuyMaxShop').addEventListener(
    'click',
    (event) => toggleBuyMaxShop(event)
  )
  /*Toggle Hide Permanent Maxed*/ DOMCacheGetOrSet(
    'toggleHideShop'
  ).addEventListener('click', () => toggleHideShop())

  // Part 2: Potions
  for (const key of shopPotionKeys) {
    bindShopConsumableModal(
      `${key}s`,
      `${key}Hide`,
      shopUpgrades[key].name,
      shopUpgrades[key].description,
      shopUpgrades[key].effectDescription
    )
  }
  bindShopConsumableModal(
    'buySingularityQuarks',
    'goldenQuarksShop',
    () => i18next.t('shop.goldenQuarkStockMarket.name'),
    () => i18next.t('shop.goldenQuarkStockMarket.description'),
    () => i18next.t('shop.goldenQuarkStockMarket.bonus')
  )

  for (const key of quarkSourceKeys) {
    bindLedgerModal(`quarkLedger-${key}-multiplier`, () => quarkSourceMultiplierHTML(key), 'var(--cyan-color)')
  }
  for (const key of goldenQuarkSourceKeys) {
    bindLedgerModal(
      `goldenQuarkLedger-${key}-multiplier`,
      () => goldenQuarkSourceMultiplierHTML(key),
      'var(--gold-color)'
    )
  }
  for (const category of quarkCategoryKeys) {
    bindLedgerModal(`quarkLedgerAwardedInfo-${category}`, quarkLedgerAwardedHTML, 'var(--cyan-color)')
  }
  bindLedgerModal('quarkLedgerAwardedInfo-goldenQuarks', goldenQuarkLedgerAwardedHTML, 'var(--gold-color)')

  /*Offering Potion*/
  DOMCacheGetOrSet('buyofferingpotion').addEventListener('click', () => buyShopUpgrades('offeringPotion'))
  DOMCacheGetOrSet('useofferingpotion').addEventListener('click', () => useConsumablePrompt('offeringPotion'))
  DOMCacheGetOrSet('toggle42').addEventListener('click', () => {
    player.autoPotionTimer = 0
  })
  /*Obtainium Potion*/
  DOMCacheGetOrSet('buyobtainiumpotion').addEventListener('click', () => buyShopUpgrades('obtainiumPotion'))
  DOMCacheGetOrSet('useobtainiumpotion').addEventListener('click', () => useConsumablePrompt('obtainiumPotion'))
  DOMCacheGetOrSet('toggle43').addEventListener('click', () => {
    player.autoPotionTimerObtainium = 0
  })
  DOMCacheGetOrSet('buySingularityQuarksButton').addEventListener('click', () => buyGoldenQuarks())
  // SINGULARITY TAB

  // ELEVATOR
  const elevatorInput = DOMCacheGetOrSet('elevatorTargetInput')
  const teleportButton = DOMCacheGetOrSet('elevatorTeleportButton')
  const lockToggle = DOMCacheGetOrSet('elevatorLockToggle')
  const slowClimbToggle = DOMCacheGetOrSet('elevatorSlowClimbToggle')

  elevatorInput.addEventListener('change', () => {
    const value = Number.parseInt((elevatorInput as HTMLInputElement).value) || 1

    const canLookahead = player.runeLevels[RuneType.Antiquities] > 0
    let singLook = 0
    if (canLookahead) {
      const lookahead = calculateMaxSingularityLookahead(true)
      singLook = player.singularityCount + lookahead
    }

    const maxTarget = Math.max(1, player.highestSingularityCount, singLook)
    const validValue = Math.max(1, Math.min(value, maxTarget))
    player.singularityElevatorTarget = validValue
    updateSingularityElevator()
  })

  // Do the cool scrolling thing
  elevatorInput.addEventListener('wheel', (e) => {
    e.preventDefault()

    if (e.deltaY < 0) {
      // Scroll up: Means we can *increase* singularity
      if (player.singularityElevatorTarget < player.highestSingularityCount) {
        player.singularityElevatorTarget++
        updateSingularityElevator()
      }
    } else if (e.deltaY > 0) {
      // Scroll down: Means we can *decrease* singularity
      if (player.singularityElevatorTarget > 1) {
        player.singularityElevatorTarget--
        updateSingularityElevator()
      }
    }
  })

  teleportButton.addEventListener('click', () => {
    teleportToSingularity()
    updateSingularityElevator()
  })

  lockToggle.addEventListener('change', () => {
    player.singularityElevatorLocked = !player.singularityElevatorLocked
    updateSingularityElevator()
  })

  slowClimbToggle.addEventListener('change', () => {
    player.singularityElevatorSlowClimb = !player.singularityElevatorSlowClimb
    updateSingularityElevator()
  })

  DOMCacheGetOrSet('toggleMaxedGoldenQuarkUpgrades').addEventListener('click', toggleMaxedGoldenQuarkUpgrades)
  DOMCacheGetOrSet('freeUpgradeInfoButton').addEventListener('click', showFreeUpgradeInfo)

  for (const key of goldenQuarkUpgradeNames) {
    registerPurchasableModal({
      element: DOMCacheGetOrSet(key),
      html: () => upgradeGQToString(key),
      style: { borderColor: 'var(--gold-color)' },
      buy: (event, action) => buyGQUpgradeLevel(key, event, action === 'max')
    })
  }

  initializeSingularityPerkTree()
  for (const perk of singularityPerks) {
    const perkHTML = document.createElement('span')
    const perkIconSrc = () => `Pictures/${IconSets[player.iconSet][0]}/perk${perk.ID}.png`
    const unlockSingularity = perk.levels[0]
    perkHTML.innerHTML = `<img src="${perkIconSrc()}" alt="" loading="lazy">`
    perkHTML.id = perk.ID
    perkHTML.classList.add('oldPerk', 'singularityPerkNode')
    if (isMobile) {
      makeKeyboardClickable(perkHTML)
      perkHTML.setAttribute('aria-haspopup', 'dialog')
    } else {
      perkHTML.setAttribute('role', 'img')
      perkHTML.tabIndex = 0
    }
    perkHTML.setAttribute(
      'aria-label',
      i18next.t('singularity.perks.treePerkLabel', {
        name: perk.name,
        singularity: unlockSingularity
      })
    )
    perkHTML.style.display = 'none' // Ensure the perk is hidden if not unlocked as an anti-spoiler failsafe.
    addSingularityPerkToTree(perkHTML, perk.ID)
    const singularityPerkElement = DOMCacheGetOrSet(perk.ID)
    if (isMobile) {
      singularityPerkElement.addEventListener('click', (event) => {
        Modal(
          () => singularityPerkModalHTML(perk, perkIconSrc()),
          event.clientX,
          event.clientY,
          { borderColor: 'var(--gold-color)' },
          MEDIUM_MODAL_UPDATE_TICK,
          singularityPerkElement
        )
      })
      continue
    }

    singularityPerkElement.addEventListener('mousemove', (event: MouseEvent) => {
      Modal(
        () => singularityPerkModalHTML(perk, perkIconSrc()),
        event.clientX,
        event.clientY,
        { borderColor: 'var(--gold-color)' },
        MEDIUM_MODAL_UPDATE_TICK,
        singularityPerkElement
      )
    })
    singularityPerkElement.addEventListener('focus', () => {
      const perkRect = singularityPerkElement.getBoundingClientRect()
      Modal(
        () => singularityPerkModalHTML(perk, perkIconSrc()),
        perkRect.x,
        perkRect.y + perkRect.height / 2,
        { borderColor: 'var(--gold-color)' },
        MEDIUM_MODAL_UPDATE_TICK,
        singularityPerkElement
      )
    })
    singularityPerkElement.addEventListener('mouseleave', CloseModal)
    singularityPerkElement.addEventListener('blur', CloseModal)
  }

  // Octeract Upgrades
  DOMCacheGetOrSet('toggleMaxedOcteractUpgrades').addEventListener('click', toggleMaxedOcteractUpgrades)
  DOMCacheGetOrSet('octeractFreeUpgradeInfoButton').addEventListener('click', showOcteractFreeUpgradeInfo)

  for (const key of octeractUpgradeNames) {
    registerPurchasableModal({
      element: DOMCacheGetOrSet(key),
      html: () => upgradeOcteractToString(key),
      style: { borderColor: 'var(--lightseagreen-color)' },
      buy: (event, action) => buyOcteractUpgradeLevel(key, event, action === 'max')
    })
  }

  // EXALT
  const singularityChallengeKeys = Object.keys(player.singularityChallenges) as SingularityChallengeDataKeys[]
  for (const key of singularityChallengeKeys) {
    const element = DOMCacheGetOrSet(key)
    element.setAttribute('i18n-aria-label', `singularityChallenge.data.${key}.name`)
    makeKeyboardClickable(element)

    if (isMobile) {
      element.addEventListener('click', (event) => {
        Modal(
          () =>
            `${singularityChallenges[key].modalHTML()}${
              modalBuyButtonsHTML([
                {
                  action: 'toggle',
                  label: player.singularityChallenges[key].enabled
                    ? i18next.t('singularityChallenge.modal.exit', { defaultValue: 'Exit EXALT' })
                    : i18next.t('singularityChallenge.modal.enter', { defaultValue: 'Enter EXALT' })
                }
              ])
            }`,
          event.clientX,
          event.clientY,
          { borderColor: 'var(--gold-color)' },
          MEDIUM_MODAL_UPDATE_TICK,
          {
            targetElement: element,
            buttonClick: () => {
              CloseModal()
              void singularityChallenges[key].challengeEntryHandler()
            }
          }
        )
      })
      continue
    }

    element.addEventListener('mouseover', () => singularityChallenges[key].updateChallengeHTML())
    element.addEventListener('focus', () => singularityChallenges[key].updateChallengeHTML())
    element.addEventListener('click', () => {
      void singularityChallenges[key].challengeEntryHandler()
    })
  }

  // BLUEBERRY UPGRADES
  initializeAmbrosiaUpgradeLayout()
  initializeAmbrosiaLedgerModals()

  for (const key of ambrosiaUpgradeNames) {
    const element = DOMCacheGetOrSet(key)
    element.setAttribute('i18n-aria-label', `ambrosia.data.${key}.name`)
    const enchantment = ambrosiaUpgrades[key].purpleAmbrosiaEnchantment
    if (element.querySelector('.purpleAmbrosiaEnchantmentIcon') === null) {
      const enchantmentIcon = document.createElement('img')
      enchantmentIcon.classList.add('purpleAmbrosiaEnchantmentIcon', 'Exalt9x1')
      enchantmentIcon.classList.toggle(
        'purpleAmbrosiaEnchantmentIconType2',
        enchantment.type === 'blueberryCostReduction'
      )
      enchantmentIcon.src = 'Pictures/PurpleAmbrosia/PurpleAmbrosia.png'
      enchantmentIcon.alt = ''
      element.appendChild(enchantmentIcon)
      updatePurpleAmbrosiaEnchantmentBadge(key)
    }

    registerPurchasableModal({
      element,
      html: () => ambrosiaUpgradeToString(key),
      style: { borderColor: 'var(--blue-color)' },
      buy: (event, action) => {
        const target = event.target instanceof Element ? event.target : null
        if (
          action === PURPLE_AMBROSIA_ENCHANTMENT_ACTION
          || target?.classList.contains('purpleAmbrosiaEnchantmentIcon')
        ) {
          return buyPurpleAmbrosiaEnchantmentLevel(key)
        }
        return buyAmbrosiaUpgradeLevel(key, event, action === 'max')
      },
      onOpen: () => highlightPrerequisites(key),
      onClose: resetHighlights,
      disabled: isAmbrosiaEditMode
    })

    element.addEventListener('click', (event) => {
      if (!isAmbrosiaEditMode()) return

      resetHighlights()
      beginAmbrosiaEdit(key)

      Modal(
        () => ambrosiaEditToString(key),
        event.clientX,
        event.clientY,
        { borderColor: 'var(--orange-color)' },
        MEDIUM_MODAL_UPDATE_TICK,
        {
          targetElement: element,
          buttonClick: (button) => {
            if (ambrosiaEditAction(key, button.dataset.modalAction)) {
              CloseModal()
            }
          },
          onClose: resetHighlights
        }
      )
      highlightPrerequisites(key)
    })
  }

  // BLUEBERRY LOADOUTS
  const blueberryLoadouts = document.querySelectorAll('[id^="blueberryLoadout"]')

  const loadoutContainer = DOMCacheGetOrSet('blueberryUpgradeContainer')

  for (let i = 0; i < blueberryLoadouts.length; i++) {
    const shiftedKey = i + 1
    const el = blueberryLoadouts[i]
    const showLoadout = () => {
      loadoutContainer.classList.add(`hoveredBlueberryLoadout${shiftedKey}`)
      displayOnlyLoadout(player.blueberryLoadouts[shiftedKey])
    }
    const hideLoadout = () => {
      loadoutContainer.classList.remove(`hoveredBlueberryLoadout${shiftedKey}`)
      resetLoadoutOnlyDisplay()
      if (DOMCacheGetOrSet('showCurrAmbrosiaUpgrades').hasAttribute('show-levels')) {
        displayLevelsBlueberry()
      }
    }
    el.setAttribute('i18n-aria-label', 'corruptions.autoAscend.rules.ui.ambrosiaLoadoutSlot')
    el.setAttribute('i18n-aria-label-options', JSON.stringify({ slot: shiftedKey }))
    el.addEventListener('mouseover', showLoadout)
    el.addEventListener('mouseout', hideLoadout)
    el.addEventListener('focus', showLoadout)
    el.addEventListener('blur', hideLoadout)
    el.addEventListener('click', () =>
      loadoutHandler(
        shiftedKey,
        player.blueberryLoadouts[shiftedKey] ?? { ambrosiaTutorial: 0 }
      ))
  }

  DOMCacheGetOrSet('blueberryToggleMode').addEventListener('click', () => toggleBlueberryLoadoutmode())
  DOMCacheGetOrSet('blueberryQuickSave').addEventListener('click', () => quickSaveBlueberryTree())

  setAmbrosiaEditMode(false)
  DOMCacheGetOrSet('ambrosiaEditLevels').addEventListener('click', () => {
    CloseModal()
    resetHighlights()
    toggleAmbrosiaEditMode()
  })

  DOMCacheGetOrSet('getBlueberries').addEventListener('click', () => exportBlueberryTree())
  DOMCacheGetOrSet('refundBlueberries').addEventListener('click', () => resetBlueberryTree())
  // Import blueberries
  DOMCacheGetOrSet('importBlueberries').addEventListener('change', (e) => importData(e, importBlueberryTree))

  DOMCacheGetOrSet('importBlueberriesButton').addEventListener('click', () => {
    DOMCacheGetOrSet('importBlueberries').click()
  })

  const currAmbrosiaUpgrades = DOMCacheGetOrSet('showCurrAmbrosiaUpgrades')

  if (isMobile) {
    currAmbrosiaUpgrades.addEventListener('click', function(this: HTMLElement) {
      const toggled = this.toggleAttribute('show-levels')
      if (!toggled) {
        hideAmbrosiaLevels()
      } else {
        showAmbrosiaLevels()
      }
    })
  } else {
    currAmbrosiaUpgrades.addEventListener('mouseover', showAmbrosiaLevels)
    currAmbrosiaUpgrades.addEventListener('mouseout', hideAmbrosiaLevels)
    currAmbrosiaUpgrades.addEventListener('focus', showAmbrosiaLevels)
    currAmbrosiaUpgrades.addEventListener('blur', hideAmbrosiaLevels)
  }

  // RED AMBROSIA
  for (const key of redAmbrosiaUpgradeNames) {
    const capitalizedName = key.charAt(0).toUpperCase() + key.slice(1)
    const element = DOMCacheGetOrSet(`redAmbrosia${capitalizedName}`)
    element.setAttribute('i18n-aria-label', `redAmbrosia.data.${key}.name`)
    registerPurchasableModal({
      element,
      html: () => redAmbrosiaUpgradeToString(key),
      style: { borderColor: 'var(--red-color)' },
      buy: (event, action) => buyRedAmbrosiaUpgradeLevel(key, event, action === 'max'),
      onOpen: () => highlightRedAmbrosiaTargets(key),
      onClose: resetHighlights
    })
  }

  // PURPLE AMBROSIA
  const purpleAmbrosiaUpgradeElements = document.querySelectorAll<HTMLElement>('.purpleAmbrosiaUpgrade')
  purpleAmbrosiaUpgradeNames.forEach((key, index) => {
    const element = purpleAmbrosiaUpgradeElements.item(index)
    if (element === null) {
      return
    }

    element.setAttribute('i18n-aria-label', `purpleAmbrosia.data.${key}.name`)
    registerPurchasableModal({
      element,
      html: () => purpleAmbrosiaUpgradeToString(key),
      style: { borderColor: 'var(--purple-color)' },
      buy: (event, action) => buyPurpleAmbrosiaUpgradeLevel(key, event, action === 'max')
    })
  })

  const registerPurpleReactantSlider = (
    elementId: string,
    reactant: 'ambrosia' | 'redAmbrosia'
  ) => {
    const slider = DOMCacheGetOrSet(elementId) as HTMLInputElement
    slider.addEventListener('input', () => {
      const requestedPercentage = slider.valueAsNumber
      const percentage = Number.isFinite(requestedPercentage)
        ? Math.min(100, Math.max(0, Math.round(requestedPercentage)))
        : 0

      setPurpleReactantPercentage(reactant, percentage)
    })
  }

  registerPurpleReactantSlider('ambrosiaBarPointPercentageSlider', 'ambrosia')
  registerPurpleReactantSlider('redAmbrosiaBarPointPercentageSlider', 'redAmbrosia')

  DOMCacheGetOrSet('encabulatorOvercapToggle').addEventListener('change', (event) => {
    if (!getPurpleAmbrosiaUpgradeEffects('libra', 'overcapToggleUnlocked')) {
      return
    }
    player.encabulatorOvercapToggle = (event.target as HTMLInputElement).checked
    visualUpdatePurple()
  })

  for (const upgradeKey of synthesisUpgradeNames) {
    for (const amount of synthesisUpgradePurchaseAmounts) {
      DOMCacheGetOrSet(getSynthesisUpgradePurchaseButtonID(upgradeKey, amount)).addEventListener('click', () => {
        buySynthesisUpgrade(upgradeKey, amount)
      })
    }
  }

  for (const { id, amount } of synthesisCraftButtons) {
    DOMCacheGetOrSet(id).addEventListener('click', () => {
      craftFromSynthesis(amount, id)
    })
  }

  DOMCacheGetOrSet('synthesisAutomationUnlock').addEventListener('click', () => {
    if (unlockSynthesisAutomation()) {
      DOMCacheGetOrSet('synthesisAutomationToggle').focus()
    }
  })
  DOMCacheGetOrSet('synthesisAutomationToggle').addEventListener('change', (event) => {
    setSynthesisAutomationEnabled((event.target as HTMLInputElement).checked)
  })

  DOMCacheGetOrSet('purpleSynthesisToggle').addEventListener('click', () => {
    const mode = getPurpleReactorPopupMode() === 'synthesis' ? null : 'synthesis'
    setPurpleReactorPopupMode(mode)
    updateSynthesis()

    if (mode === 'synthesis') {
      createFitties()
    }
  })

  DOMCacheGetOrSet('purpleSynthesisClose').addEventListener('click', () => {
    setPurpleReactorPopupMode(null)
  })

  DOMCacheGetOrSet('purpleSynthesisContainer').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setPurpleReactorPopupMode(null)
    }
  })

  // EVENT TAB
  document.querySelector('#consumableEvents > .consumableButton')?.addEventListener('click', visitConsumableTab)
  DOMCacheGetOrSet('lotusConsumablesButton').addEventListener('click', visitConsumableTab)
  DOMCacheGetOrSet('lotusConsumablesButtonCollapsed').addEventListener('click', visitConsumableTab)
  DOMCacheGetOrSet('toggleLotusSection').addEventListener('click', toggleLotusSection)

  document.getElementById('apply-tips')?.addEventListener('click', () => {
    Prompt(i18next.t('pseudoCoins.consumables.applyTipsPrompt', { tips: getTips() }))
      .then((amount) => {
        const n = Number(amount)

        if (Number.isNaN(n) || !Number.isSafeInteger(n) || n <= 0 || n > getTips()) {
          return
        }

        sendToWebsocket(JSON.stringify({ type: 'applied-tip', amount: n }))
        setTips(getTips() - n)
      })
  })

  // Import button
  DOMCacheGetOrSet('importfile').addEventListener('change', (e) => importData(e, importSynergism))

  registerFeedbackForm()

  const themeArea = DOMCacheGetOrSet('themeArea')
  DOMCacheGetOrSet('theme').addEventListener('click', () => {
    themeArea.classList.toggle('open')
  })

  for (const themeNumber of themeValues) {
    DOMCacheGetOrSet(`switchTheme${themeNumber}`).addEventListener('click', () => {
      toggleTheme(false, themeNumber, true)
      themeArea.classList.remove('open')
    })
  }

  DOMCacheGetOrSet('saveType').addEventListener('click', async (event) => {
    const element = event.target as HTMLInputElement

    if (!element.checked) {
      storageRemoveItem('copyToClipboard')
      event.stopPropagation()
      return
    }

    event.preventDefault()

    const confirmed = await Confirm(i18next.t('save.saveToClipboard'))

    if (confirmed) {
      element.checked = !element.checked
      storageSetItem('copyToClipboard', '')
    } else {
      storageRemoveItem('copyToClipboard')
    }
  })

  DOMCacheGetOrSet('patchnotes').addEventListener(
    'click',
    () => openIframeOverlay('https://changelog.synergism.cc/latest', i18next.t('general.patchNotes'))
  )
  registerIframeOverlayLink('tosLink', termsOfServiceUrl)
  registerIframeOverlayLink('supportTermsLink', termsOfServiceUrl)
  registerIframeOverlayLink('supportPrivacyLink', privacyPolicyUrl)

  // Window
  window.addEventListener('error', imgErrorHandler, { capture: true })
  window.addEventListener('message', eventPageMessageHandler)
}
