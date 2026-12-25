import Decimal from 'break_infinity.js'
import i18next from 'i18next'
import { makeKeyboardClickable } from './Accessibility'
import {
  achievementPoints,
  awardUngroupedAchievement,
  getAchievementReward,
  UngroupedAchievement
} from './Achievements'
import { DOMCacheGetOrSet } from './Cache/DOM'
import { getAntUpgradeEffect } from './Features/Ants/AntUpgrades/lib/upgrade-effects'
import { AntUpgrades } from './Features/Ants/AntUpgrades/structs/structs'
import { getLevelMilestone } from './Levels'
import { getOcteractUpgradeEffect } from './Octeracts'
import { PCoinUpgradeEffects } from './PseudoCoinUpgrades'
import { getPurpleAmbrosiaUpgradeEffects } from './PurpleAmbrosiaUpgrades'
import { resetTiers } from './Reset'
import { allRuneTypes, runes, RuneType } from './Runes'
import { getShopUpgradeEffects } from './Shop'
import { getSingularityChallengeEffect } from './SingularityChallenges'
import { allTalismanRuneBonusStatsSum } from './Statistics'
import { format, formatAsPercentIncrease, player } from './Synergism'
import { getActiveSubTab, Tabs } from './Tabs'
import { toggleAutoBuyFragment, toggleautofortify } from './Toggles'
import type { Player } from './types/Synergism'
import { assert, isMobile, memoize } from './Utility'
import { Globals as G } from './Variables'

interface TalismanFragmentCost {
  obtainium: number
  offerings: number
}

export type TalismanCraftItems =
  | 'shard'
  | 'commonFragment'
  | 'uncommonFragment'
  | 'rareFragment'
  | 'epicFragment'
  | 'legendaryFragment'
  | 'mythicalFragment'

interface TalismanCraftItemsMetadata {
  iconName: string
  cost: TalismanFragmentCost
  i18n: string
  spanId: string
  color: string
  playerKey: keyof Player
}

const talismanResourceData: Record<TalismanCraftItems, TalismanCraftItemsMetadata> = {
  shard: {
    iconName: 'TalismanShard',
    cost: {
      obtainium: 1e13,
      offerings: 1e2
    },
    i18n: 'talismanShard',
    spanId: 'talismanShardInventory',
    color: 'var(--yellow-color)',
    playerKey: 'talismanShards'
  },
  commonFragment: {
    iconName: 'TalismanShardCommon',
    cost: {
      obtainium: 1e14,
      offerings: 1e4
    },
    i18n: 'talismanShardCommon',
    spanId: 'commonFragmentInventory',
    color: 'var(--white-color)',
    playerKey: 'commonFragments'
  },
  uncommonFragment: {
    iconName: 'TalismanShardUncommon',
    cost: {
      obtainium: 1e16,
      offerings: 1e5
    },
    i18n: 'talismanShardUncommon',
    spanId: 'uncommonFragmentInventory',
    color: 'var(--lime-color)',
    playerKey: 'uncommonFragments'
  },
  rareFragment: {
    iconName: 'TalismanShardRare',
    cost: {
      obtainium: 1e18,
      offerings: 1e6
    },
    i18n: 'talismanShardRare',
    spanId: 'rareFragmentInventory',
    color: 'var(--aqua-color)',
    playerKey: 'rareFragments'
  },
  epicFragment: {
    iconName: 'TalismanShardEpic',
    cost: {
      obtainium: 1e20,
      offerings: 1e7
    },
    i18n: 'talismanShardEpic',
    spanId: 'epicFragmentInventory',
    color: 'var(--plum-color)',
    playerKey: 'epicFragments'
  },
  legendaryFragment: {
    iconName: 'TalismanShardLegendary',
    cost: {
      obtainium: 1e22,
      offerings: 1e8
    },
    i18n: 'talismanShardLegendary',
    spanId: 'legendaryFragmentInventory',
    color: 'var(--orange-color)',
    playerKey: 'legendaryFragments'
  },
  mythicalFragment: {
    iconName: 'TalismanShardMythical',
    cost: {
      obtainium: 1e24,
      offerings: 1e9
    },
    i18n: 'talismanShardMythic',
    spanId: 'mythicalFragmentInventory',
    color: 'var(--crimson-color)',
    playerKey: 'mythicalFragments'
  }
}

export const talismanCraftItems = Object.keys(talismanResourceData) as TalismanCraftItems[]

type TalismanRuneBonus = Record<RuneType, number>

type TalismanTypeMap = {
  exemption: { taxReduction: number; duplicationOOMBonus: number }
  chronos: { globalSpeed: number; speedOOMBonus: number }
  midas: { blessingBonus: number; thriftOOMBonus: number }
  metaphysics: { talismanEffect: number; extraTalismanEffect: number }
  polymath: { ascensionSpeedBonus: number; SIOOMBonus: number }
  mortuus: { antBonus: number; prismOOMBonus: number }
  plastic: { quarkBonus: number }
  wowSquare: { evenDimBonus: number; oddDimBonus: number }
  achievement: { positiveSalvageMult: number; negativeSalvageMult: number }
  cookieGrandma: { freeCorruptionLevel: number; cookieSix: boolean }
  purpleGem: { purpleHoneyLuck: number; purpleAmbrosiaDiscount: number }
  horseShoe: { luckPercentage: number; redLuck: number }
}

export type TalismanKeys = keyof TalismanTypeMap

export const noTalismanFragments: Record<TalismanCraftItems, Decimal> = {
  shard: new Decimal(),
  commonFragment: new Decimal(),
  uncommonFragment: new Decimal(),
  rareFragment: new Decimal(),
  epicFragment: new Decimal(),
  legendaryFragment: new Decimal(),
  mythicalFragment: new Decimal()
}

const rarityValues: Record<number, number> = {
  0: 0,
  1: 1,
  2: 1.2,
  3: 1.5,
  4: 1.8,
  5: 2.1,
  6: 2.5,
  7: 3,
  8: 3.25,
  9: 3.5,
  10: 4
}

interface TalismanData<K extends TalismanKeys> {
  level: number
  rarity: number
  baseMult: Decimal
  maxLevel: number
  costs: (this: void, baseMult: Decimal, level: number) => Record<TalismanCraftItems, Decimal>
  levelCapIncrease: () => number
  effects(n: number): TalismanTypeMap[K]
  inscriptionDesc(n: number): string
  signatureDesc(n: number): string
  isUnlocked: () => boolean
  minimalResetTier: keyof typeof resetTiers
  talismanBaseCoefficient: TalismanRuneBonus
  name: () => string
  description: () => string
}

const regularCostProgression = (baseMult: Decimal, level: number): Record<TalismanCraftItems, Decimal> => {
  let priceMult = baseMult
  if (level >= 120) {
    priceMult = priceMult.times((level - 90) / 30)
  }
  if (level >= 150) {
    priceMult = priceMult.times((level - 120) / 30)
  }
  if (level >= 180) {
    priceMult = priceMult.times((level - 170) / 10)
  }

  const shardCost = Decimal.pow(level, 3).times(1 / 8).plus(1).floor().times(priceMult)
  const commonCost = level >= 30
    ? Decimal.pow(level - 30, 3).times(1 / 32).plus(1).floor().times(priceMult)
    : new Decimal()
  const uncommonCost = level >= 60
    ? Decimal.pow(level - 60, 3).times(1 / 384).plus(1).floor().times(priceMult)
    : new Decimal()
  const rareCost = level >= 90
    ? Decimal.pow(level - 90, 3).times(1 / 500).plus(1).floor().times(priceMult)
    : new Decimal()
  const epicCost = level >= 120
    ? Decimal.pow(level - 120, 3).times(1 / 375).plus(1).floor().times(priceMult)
    : new Decimal()
  const legendaryCost = level >= 150
    ? Decimal.pow(level - 150, 3).times(1 / 192).plus(1).floor().times(priceMult)
    : new Decimal()
  const mythicalCost = level >= 150
    ? Decimal.pow(level - 150, 3).times(1 / 1280).plus(1).floor().times(priceMult)
    : new Decimal()

  return {
    'shard': Decimal.max(0, shardCost),
    'commonFragment': Decimal.max(0, commonCost),
    'uncommonFragment': Decimal.max(0, uncommonCost),
    'rareFragment': Decimal.max(0, rareCost),
    'epicFragment': Decimal.max(0, epicCost),
    'legendaryFragment': Decimal.max(0, legendaryCost),
    'mythicalFragment': Decimal.max(0, mythicalCost)
  }
}

const exponentialCostProgression = (
  baseMult: Decimal,
  level: number,
  ratio: number
): Record<TalismanCraftItems, Decimal> => {
  const baseMultDecimal = new Decimal(baseMult)

  return {
    shard: Decimal.pow(ratio, level).times(baseMultDecimal).times(100).floor(),
    commonFragment: level >= 30
      ? Decimal.pow(ratio, level - 30).times(baseMultDecimal).times(50).floor()
      : new Decimal(),
    uncommonFragment: level >= 60
      ? Decimal.pow(ratio, level - 60).times(baseMultDecimal).times(25).floor()
      : new Decimal(),
    rareFragment: level >= 90
      ? Decimal.pow(ratio, level - 90).times(baseMultDecimal).times(20).floor()
      : new Decimal(),
    epicFragment: level >= 120
      ? Decimal.pow(ratio, level - 120).times(baseMultDecimal).times(15).floor()
      : new Decimal(),
    legendaryFragment: level >= 150
      ? Decimal.pow(ratio, level - 150).times(baseMultDecimal).times(10).floor()
      : new Decimal(),
    mythicalFragment: level >= 150
      ? Decimal.pow(ratio, level - 150).times(baseMultDecimal).times(5).floor()
      : new Decimal()
  }
}

const universalTalismanMaxLevelIncreasers = () => {
  return (
    6 * player.challengecompletions[13]
    + Math.floor(player.researches[200] / 400)
    + getSingularityChallengeEffect('taxmanLastStand', 'talismanFreeLevel')
    + getOcteractUpgradeEffect('octeractTalismanLevelCap1', 'talismanLevelCapIncrease')
    + getOcteractUpgradeEffect('octeractTalismanLevelCap2', 'talismanLevelCapIncrease')
    + getOcteractUpgradeEffect('octeractTalismanLevelCap3', 'talismanLevelCapIncrease')
    + getOcteractUpgradeEffect('octeractTalismanLevelCap4', 'talismanLevelCapIncrease')
  )
}

const metaphysicsTalismanMaxLevelIncreasers = () => {
  return player.cubeUpgrades[67] > 0 ? 1337 : 0
}

const mortuusTalismanMaxLevelIncreasers = () => {
  return getAntUpgradeEffect(AntUpgrades.Mortuus2).talismanLevelIncreaser
}

const plasticTalismanMaxLevelIncreasers = () => {
  return PCoinUpgradeEffects.INSTANT_UNLOCK_1 ? 10 : 0
}

const exemptionInscriptValues = [0, -0.2, -0.3, -0.4, -0.45, -0.5, -0.55, -0.6, -0.61, -0.62, -0.65]
const chronosInscriptValues = [1, 1.04, 1.08, 1.12, 1.16, 1.20, 1.25, 1.30, 1.325, 1.35, 1.4]
const midasInscriptValues = [1, 1.04, 1.08, 1.12, 1.16, 1.20, 1.25, 1.30, 1.325, 1.35, 1.40]
const metaphysicsInscriptValues = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2]
const polymathInscriptValues = [1, 1.04, 1.08, 1.12, 1.16, 1.20, 1.25, 1.30, 1.325, 1.35, 1.40]
const mortuusInscriptValues = [1, 1.05, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5, 1.65, 1.8, 2]
const plasticInscriptValues = [1, 1.005, 1.01, 1.015, 1.02, 1.025, 1.03, 1.04, 1.045, 1.05, 1.0666]
const wowSquareInscriptValues = [1, 1.025, 1.05, 1.075, 1.1, 1.125, 1.15, 1.2, 1.225, 1.25, 1.30]
const achievementEffectInscriptValues = [0, 0.001, 0.002, 0.003, 0.004, 0.006, 0.008, .01, .015, .02, .03]
const purpleGemInscriptValues = [0, 1, 2, 3, 4, 5, 6, 10, 20, 30, 40]
const cookieGrandmaInscriptValues = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
const horseShoeInscriptValues = [0, 0.001, 0.002, 0.003, 0.004, 0.005, 0.007, 0.01, 0.012, 0.015, 0.02]

const achievementSignatureNegativeSalvage = (n: number) => n >= 6 ? -0.02 : 0

export const talismans: { [K in TalismanKeys]: TalismanData<K> } = {
  exemption: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(1),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => universalTalismanMaxLevelIncreasers(),
    effects: (n) => {
      const duplicationBonus = (n >= 6) ? 12 : 0
      return {
        taxReduction: exemptionInscriptValues[n] ?? 0,
        duplicationOOMBonus: duplicationBonus
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.exemption.inscription', {
        val: format(1 + (exemptionInscriptValues[n] ?? 1), 2, true)
      })
    },
    signatureDesc: (n) => {
      const duplicationBonus = (n >= 6) ? 12 : 0
      return i18next.t('runes.talismans.exemption.signature', {
        val: format(duplicationBonus, 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0,
      [RuneType.Duplication]: 1.5,
      [RuneType.Prism]: 0.75,
      [RuneType.Thrift]: 0.75,
      [RuneType.SuperiorIntellect]: 0,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return player.unlocks.talismans
    },
    name: () => i18next.t('runes.talismans.exemption.name'),
    description: () => i18next.t('runes.talismans.exemption.description')
  },
  chronos: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(10),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => universalTalismanMaxLevelIncreasers(),
    effects: (n) => {
      const speedBonus = (n >= 6) ? 12 : 0
      return {
        globalSpeed: chronosInscriptValues[n] ?? 1,
        speedOOMBonus: speedBonus
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.chronos.inscription', {
        val: formatAsPercentIncrease(chronosInscriptValues[n] ?? 1, 1)
      })
    },
    signatureDesc: (n) => {
      const speedBonus = (n >= 6) ? 12 : 0
      return i18next.t('runes.talismans.chronos.signature', {
        val: format(speedBonus, 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 1.5,
      [RuneType.Duplication]: 0,
      [RuneType.Prism]: 0,
      [RuneType.Thrift]: 0.75,
      [RuneType.SuperiorIntellect]: 0.75,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return getAchievementReward('chronosTalisman')
    },
    name: () => i18next.t('runes.talismans.chronos.name'),
    description: () => i18next.t('runes.talismans.chronos.description')
  },
  midas: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(1e4),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => universalTalismanMaxLevelIncreasers(),
    effects: (n) => {
      const thriftBonus = (n >= 6) ? 12 : 0
      return {
        blessingBonus: midasInscriptValues[n] ?? 1,
        thriftOOMBonus: thriftBonus
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.midas.inscription', {
        val: formatAsPercentIncrease(midasInscriptValues[n] ?? 1, 1)
      })
    },
    signatureDesc: (n) => {
      const thriftBonus = (n >= 6) ? 12 : 0
      return i18next.t('runes.talismans.midas.signature', {
        val: format(thriftBonus, 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0,
      [RuneType.Duplication]: 0.75,
      [RuneType.Prism]: 0.75,
      [RuneType.Thrift]: 1.5,
      [RuneType.SuperiorIntellect]: 0,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return getAchievementReward('midasTalisman')
    },
    name: () => i18next.t('runes.talismans.midas.name'),
    description: () => i18next.t('runes.talismans.midas.description')
  },
  metaphysics: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(1e8),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => {
      return universalTalismanMaxLevelIncreasers() + metaphysicsTalismanMaxLevelIncreasers()
    },
    effects: (n) => {
      const signatureValue = (n >= 6) ? 1.07 : 1
      return {
        talismanEffect: metaphysicsInscriptValues[n] ?? 1,
        extraTalismanEffect: signatureValue
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.metaphysics.inscription', {
        val: formatAsPercentIncrease(metaphysicsInscriptValues[n] ?? 1, 0)
      })
    },
    signatureDesc: (n) => {
      const signatureValue = (n >= 6) ? 1.07 : 1
      return i18next.t('runes.talismans.metaphysics.signature', {
        val: formatAsPercentIncrease(signatureValue, 2)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0.6,
      [RuneType.Duplication]: 0.6,
      [RuneType.Prism]: 0.6,
      [RuneType.Thrift]: 0.6,
      [RuneType.SuperiorIntellect]: 0.6,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return getAchievementReward('metaphysicsTalisman')
    },
    name: () => i18next.t('runes.talismans.metaphysics.name'),
    description: () => i18next.t('runes.talismans.metaphysics.description')
  },
  polymath: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(1e16),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => universalTalismanMaxLevelIncreasers(),
    effects: (n) => {
      const SIOOMBonus = (n >= 6) ? 12 : 0
      return {
        ascensionSpeedBonus: polymathInscriptValues[n] ?? 1,
        SIOOMBonus: SIOOMBonus
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.polymath.inscription', {
        val: formatAsPercentIncrease(polymathInscriptValues[n] ?? 1, 1)
      })
    },
    signatureDesc: (n) => {
      const SIOOMBonus = (n >= 6) ? 12 : 0
      return i18next.t('runes.talismans.polymath.signature', {
        val: format(SIOOMBonus, 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0.75,
      [RuneType.Duplication]: 0.75,
      [RuneType.Prism]: 0,
      [RuneType.Thrift]: 0,
      [RuneType.SuperiorIntellect]: 1.5,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return getAchievementReward('polymathTalisman')
    },
    name: () => i18next.t('runes.talismans.polymath.name'),
    description: () => i18next.t('runes.talismans.polymath.description')
  },
  mortuus: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(100),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => universalTalismanMaxLevelIncreasers() + mortuusTalismanMaxLevelIncreasers(),
    effects: (n) => {
      const prismOOMBonus = (n >= 6) ? 12 : 0
      return {
        antBonus: mortuusInscriptValues[n] ?? 1,
        prismOOMBonus: prismOOMBonus
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.mortuus.inscription', {
        val: formatAsPercentIncrease(mortuusInscriptValues[n] ?? 1, 1)
      })
    },
    signatureDesc: (n) => {
      const prismOOMBonus = (n >= 6) ? 12 : 0
      return i18next.t('runes.talismans.mortuus.signature', {
        val: format(prismOOMBonus, 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0.6,
      [RuneType.Duplication]: 0.6,
      [RuneType.Prism]: 0.6,
      [RuneType.Thrift]: 0.6,
      [RuneType.SuperiorIntellect]: 0.6,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return getAntUpgradeEffect(AntUpgrades.Mortuus).talismanUnlock
    },
    name: () => i18next.t('runes.talismans.mortuus.name'),
    description: () => i18next.t('runes.talismans.mortuus.description')
  },
  plastic: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(1e5),
    maxLevel: 180,
    costs: regularCostProgression,
    levelCapIncrease: () => {
      return universalTalismanMaxLevelIncreasers() + plasticTalismanMaxLevelIncreasers()
    },
    effects: (n) => {
      return {
        quarkBonus: plasticInscriptValues[n] ?? 1
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.plastic.inscription', {
        val: formatAsPercentIncrease(plasticInscriptValues[n] ?? 1, 2)
      })
    },
    signatureDesc: () => i18next.t('runes.talismans.plastic.signature'),
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0.75,
      [RuneType.Duplication]: 0,
      [RuneType.Prism]: 1.5,
      [RuneType.Thrift]: 0,
      [RuneType.SuperiorIntellect]: 0.75,
      [RuneType.InfiniteAscent]: 0.005,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return getShopUpgradeEffects('shopTalisman', 'talismanUnlocked')
    },
    name: () => i18next.t('runes.talismans.plastic.name'),
    description: () => i18next.t('runes.talismans.plastic.description')
  },
  wowSquare: {
    level: 0,
    rarity: 0,
    maxLevel: 210,
    baseMult: new Decimal(1e5),
    costs: (baseMult: Decimal, level: number) => exponentialCostProgression(baseMult, level, 2),
    levelCapIncrease: () => universalTalismanMaxLevelIncreasers(),
    effects: (n) => {
      return {
        evenDimBonus: wowSquareInscriptValues[n] ?? 1,
        oddDimBonus: n >= 6 ? 1.20 : 1
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.wowSquare.inscription', {
        val: formatAsPercentIncrease(wowSquareInscriptValues[n] ?? 1, 1)
      })
    },
    signatureDesc: () => i18next.t('runes.talismans.wowSquare.signature'),
    talismanBaseCoefficient: {
      [RuneType.Speed]: 0,
      [RuneType.Duplication]: 1,
      [RuneType.Prism]: 1,
      [RuneType.Thrift]: 0,
      [RuneType.SuperiorIntellect]: 1,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'ascension',
    isUnlocked: () => {
      return player.ascensionCount >= 100
    },
    name: () => i18next.t('runes.talismans.wowSquare.name'),
    description: () => i18next.t('runes.talismans.wowSquare.description')
  },
  achievement: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal(1e30),
    maxLevel: 40,
    costs: (baseMult: Decimal, level: number) => exponentialCostProgression(baseMult, level, 10),
    levelCapIncrease: () => getLevelMilestone('achievementTalismanEnhancement'),
    effects: (n) => {
      return {
        positiveSalvageMult: achievementEffectInscriptValues[n] ?? 1,
        negativeSalvageMult: achievementSignatureNegativeSalvage(n)
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.achievement.inscription', {
        val: formatAsPercentIncrease(1 + (achievementEffectInscriptValues[n] ?? 1), 1)
      })
    },
    signatureDesc: (n) => {
      return i18next.t('runes.talismans.achievement.signature', {
        val: format(-100 * achievementSignatureNegativeSalvage(n), 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 1.4,
      [RuneType.Duplication]: 1.4,
      [RuneType.Prism]: 1.4,
      [RuneType.Thrift]: 1.4,
      [RuneType.SuperiorIntellect]: 1.4,
      [RuneType.InfiniteAscent]: 0.01,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'singularity',
    isUnlocked: () => {
      return getLevelMilestone('achievementTalismanUnlock') === 1
    },
    name: () => i18next.t('runes.talismans.achievement.name'),
    description: () =>
      i18next.t('runes.talismans.achievement.description', {
        num: achievementPoints
      })
  },
  purpleGem: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal('1e1100'),
    maxLevel: 6,
    costs: (baseMult: Decimal, level: number) => exponentialCostProgression(baseMult, level, 1e2),
    levelCapIncrease: () => 54,
    effects: (n) => {
      return {
        purpleHoneyLuck: purpleGemInscriptValues[n] ?? 0,
        purpleAmbrosiaDiscount: n >= 6 ? 0.80 : 1
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.purpleGem.inscription', {
        val: format(purpleGemInscriptValues[n])
      })
    },
    signatureDesc: () => i18next.t('runes.talismans.purpleGem.signature'),
    talismanBaseCoefficient: {
      [RuneType.Speed]: 1,
      [RuneType.Duplication]: 1,
      [RuneType.Prism]: 1,
      [RuneType.Thrift]: 1,
      [RuneType.SuperiorIntellect]: 1,
      [RuneType.InfiniteAscent]: 0.01,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'never',
    isUnlocked: () => {
      return getSingularityChallengeEffect('taxmanLastStand', 'talismanUnlock')
    },
    name: () => i18next.t('runes.talismans.purpleGem.name'),
    description: () => i18next.t('runes.talismans.purpleGem.description')
  },
  cookieGrandma: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal('1e1000'),
    maxLevel: 6,
    costs: (baseMult: Decimal, level: number) => exponentialCostProgression(baseMult, level, 100),
    levelCapIncrease: () => 54,
    effects: (n) => {
      const cookiesSix = n >= 6
      return {
        freeCorruptionLevel: cookieGrandmaInscriptValues[n] ?? 0,
        cookieSix: cookiesSix
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.cookieGrandma.inscription', {
        val: format(cookieGrandmaInscriptValues[n] ?? 0, 2)
      })
    },
    signatureDesc: () => i18next.t('runes.talismans.cookieGrandma.signature'),
    talismanBaseCoefficient: {
      [RuneType.Speed]: 1,
      [RuneType.Duplication]: 1,
      [RuneType.Prism]: 1,
      [RuneType.Thrift]: 1,
      [RuneType.SuperiorIntellect]: 1,
      [RuneType.InfiniteAscent]: 0.01,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'never',
    isUnlocked: () => {
      return player.cubeUpgrades[80] > 0
    },
    name: () => i18next.t('runes.talismans.cookieGrandma.name'),
    description: () => i18next.t('runes.talismans.cookieGrandma.description')
  },
  horseShoe: {
    level: 0,
    rarity: 0,
    baseMult: new Decimal('1e1000'),
    maxLevel: 12,
    costs: (baseMult: Decimal, level: number) => exponentialCostProgression(baseMult, level, 100),
    levelCapIncrease: () => 88,
    effects: (n) => {
      const signatureValue = (n >= 6) ? 40 : 0
      return {
        luckPercentage: horseShoeInscriptValues[n] ?? 0,
        redLuck: signatureValue
      }
    },
    inscriptionDesc: (n) => {
      return i18next.t('runes.talismans.horseShoe.inscription', {
        val: format(100 * (horseShoeInscriptValues[n] ?? 0), 2)
      })
    },
    signatureDesc: (n) => {
      const signatureValue = (n >= 6) ? 40 : 0
      return i18next.t('runes.talismans.horseShoe.signature', {
        val: format(signatureValue, 0, true)
      })
    },
    talismanBaseCoefficient: {
      [RuneType.Speed]: 1.2,
      [RuneType.Duplication]: 1.2,
      [RuneType.Prism]: 1.2,
      [RuneType.Thrift]: 1.2,
      [RuneType.SuperiorIntellect]: 1.2,
      [RuneType.InfiniteAscent]: 0,
      [RuneType.Antiquities]: 0,
      [RuneType.HorseShoe]: 0.01,
      [RuneType.FiniteDescent]: 0,
      [RuneType.TopHat]: 0
    },
    minimalResetTier: 'never',
    isUnlocked: () => {
      return getPurpleAmbrosiaUpgradeEffects('capricorn', 'horseshoeTalismanUnlocked')
    },
    name: () => i18next.t('runes.talismans.horseShoe.name'),
    description: () => i18next.t('runes.talismans.horseShoe.description')
  }
}

export const talismanKeys = Object.keys(talismans) as TalismanKeys[]

export const maxTalismansRarityAP = 50 * talismanKeys.length

interface TalismanCostCacheEntry {
  level: number
  costs: Record<TalismanCraftItems, Decimal>
}

const talismanCostCache: Partial<Record<TalismanKeys, TalismanCostCacheEntry>> = {}

const getTalismanCost = (t: TalismanKeys, level: number): Record<TalismanCraftItems, Decimal> => {
  const cached = talismanCostCache[t]
  if (cached?.level === level) {
    return cached.costs
  }

  const costs = talismans[t].costs(talismans[t].baseMult, level)
  talismanCostCache[t] = { level, costs }
  return costs
}

export const getTalismanLevelCap = (t: TalismanKeys) => {
  return talismans[t].maxLevel + talismans[t].levelCapIncrease()
}

const setTalismanRarity = (t: TalismanKeys) => {
  if (!talismans[t].isUnlocked()) {
    talismans[t].rarity = 0
    return
  }

  // Since the actual level cap depends on
  // level cap increasers, this can be greater than 1
  const levelRatio = talismans[t].level / talismans[t].maxLevel

  let extraRarity = 0
  if (levelRatio >= 1) {
    if (levelRatio >= 2) {
      extraRarity += 1
    }
    if (levelRatio >= 4) {
      extraRarity += 1
    }
    if (levelRatio >= 8) {
      extraRarity += 1
    }
  }

  talismans[t].rarity = 1 + Math.min(6, Math.floor(6 * levelRatio)) + extraRarity
}

const levelsUntilRarityIncrease = (t: TalismanKeys) => {
  const level = talismans[t].level
  const maxLevel = talismans[t].maxLevel
  if (level >= maxLevel) {
    // Rarities 8-10
    if (level < maxLevel * 2) {
      return maxLevel * 2 - level
    } else if (level < maxLevel * 4) {
      return maxLevel * 4 - level
    } else if (level < maxLevel * 8) {
      return maxLevel * 8 - level
    } else {
      // Default state: just tries to level to max
      return getTalismanLevelCap(t) - level
    }
  } else {
    const currentRarity = talismans[t].rarity
    const levelReq = Math.ceil(maxLevel * currentRarity / 6)
    return levelReq - level
  }
}

const affordableNextLevel = (
  t: TalismanKeys,
  budget: Record<TalismanCraftItems, Decimal>,
  level: number,
  loadingTalismans = false
): boolean => {
  const costs = getTalismanCost(t, level)
  // This fixes a bug where imprecisions cause Talismans to be one level lower after loading
  // Talismans might need a redesign in terms of leveling, to make it more in line with Runes/Spirits/Blessings

  for (const item of talismanCraftItems) {
    const available = loadingTalismans ? budget[item].times(1.0001) : budget[item]
    if (costs[item].gt(available)) {
      return false
    }
  }

  return true
}

export const updateTalismanLevelAndSpentFromInvested = (t: TalismanKeys): void => {
  let level = 0

  const budget = { ...player.talismans[t] }
  const trueLevelCap = getTalismanLevelCap(t)

  let nextCost = getTalismanCost(t, level)
  const loadingTalismans = true

  let canAffordNextLevel = affordableNextLevel(t, budget, level, loadingTalismans)

  while (canAffordNextLevel) {
    for (const item in nextCost) {
      budget[item as TalismanCraftItems] = budget[item as TalismanCraftItems].sub(nextCost[item as TalismanCraftItems])
    }
    level += 1
    nextCost = getTalismanCost(t, level)

    if (level >= trueLevelCap) {
      break
    }

    canAffordNextLevel = affordableNextLevel(t, budget, level, loadingTalismans)
  }

  talismans[t].level = level
  setTalismanRarity(t)
}

export const updateTalismanRarities = (): void => {
  for (const t of talismanKeys) {
    if (talismans[t].isUnlocked()) {
      setTalismanRarity(t)
    }
  }
}

const getPlayerTalismanBudget = (): Record<TalismanCraftItems, Decimal> => {
  return {
    shard: player.talismanShards,
    commonFragment: player.commonFragments,
    uncommonFragment: player.uncommonFragments,
    rareFragment: player.rareFragments,
    epicFragment: player.epicFragments,
    legendaryFragment: player.legendaryFragments,
    mythicalFragment: player.mythicalFragments
  }
}

export const buyTalismanLevel = (t: TalismanKeys, fromMultibuy = false): void => {
  if (!talismans[t].isUnlocked()) {
    return
  }

  if (talismans[t].level >= getTalismanLevelCap(t)) {
    return
  }

  const costs = getTalismanCost(t, talismans[t].level)
  const budget = getPlayerTalismanBudget()
  const canAffordNextLevel = affordableNextLevel(t, budget, talismans[t].level)

  if (canAffordNextLevel) {
    player.talismanShards = player.talismanShards.sub(costs.shard)
    player.commonFragments = player.commonFragments.sub(costs.commonFragment)
    player.uncommonFragments = player.uncommonFragments.sub(costs.uncommonFragment)
    player.rareFragments = player.rareFragments.sub(costs.rareFragment)
    player.epicFragments = player.epicFragments.sub(costs.epicFragment)
    player.legendaryFragments = player.legendaryFragments.sub(costs.legendaryFragment)
    player.mythicalFragments = player.mythicalFragments.sub(costs.mythicalFragment)

    player.talismans[t] = {
      shard: player.talismans[t].shard.add(costs.shard),
      commonFragment: player.talismans[t].commonFragment.add(costs.commonFragment),
      uncommonFragment: player.talismans[t].uncommonFragment.add(costs.uncommonFragment),
      rareFragment: player.talismans[t].rareFragment.add(costs.rareFragment),
      epicFragment: player.talismans[t].epicFragment.add(costs.epicFragment),
      legendaryFragment: player.talismans[t].legendaryFragment.add(costs.legendaryFragment),
      mythicalFragment: player.talismans[t].mythicalFragment.add(costs.mythicalFragment)
    }

    talismans[t].level += 1
  }

  if (!fromMultibuy) {
    updateTalismanCostHTML(t)
    updateTalismanInventory()
    setTalismanRarity(t)
  }
}

export const buyTalismanLevelToRarityIncrease = (t: TalismanKeys, auto = false): void => {
  const levelsUntilCap = talismans[t].isUnlocked()
    ? getTalismanLevelCap(t) - talismans[t].level
    : 0
  const levelsToBuy = levelsUntilCap > 0
    ? Math.min(levelsUntilRarityIncrease(t), levelsUntilCap)
    : 0
  if (levelsToBuy > 0) {
    for (let i = 0; i < levelsToBuy; i++) {
      const budget = getPlayerTalismanBudget()
      if (!affordableNextLevel(t, budget, talismans[t].level)) {
        break
      }
      buyTalismanLevel(t, true)
    }
  }

  if (!auto) {
    updateTalismanCostHTML(t)
    updateTalismanInventory()
  }
  setTalismanRarity(t)
}

export const buyTalismanLevelToMax = (t: TalismanKeys): void => {
  const trueLevelCap = getTalismanLevelCap(t)
  const levelsToBuy = talismans[t].isUnlocked() ? trueLevelCap - talismans[t].level : 0
  if (levelsToBuy > 0) {
    for (let i = 0; i < levelsToBuy; i++) {
      const budget = getPlayerTalismanBudget()
      if (!affordableNextLevel(t, budget, talismans[t].level)) {
        break
      }
      buyTalismanLevel(t, true)
    }
  }

  updateTalismanCostHTML(t)
  updateTalismanInventory()
  setTalismanRarity(t)
}

const getRuneBonusFromIndividualTalisman = (t: TalismanKeys, rune: RuneType): number => {
  const talisman = talismans[t]
  if (talisman.talismanBaseCoefficient[rune] === 0 || !talisman.isUnlocked()) {
    return 0
  }

  let bonusMult = 1
  if (t === 'metaphysics') {
    const effects = talisman.effects(talisman.rarity) as TalismanTypeMap['metaphysics']
    bonusMult *= effects.talismanEffect
    bonusMult *= effects.extraTalismanEffect
  }
  if (t === 'mortuus') {
    bonusMult *= getAntUpgradeEffect(AntUpgrades.Mortuus2).talismanEffectBuff
  }

  return talisman.talismanBaseCoefficient[rune] * bonusMult * talisman.level * rarityValues[talisman.rarity]
}

export const getRuneBonusFromAllTalismans = (rune: RuneType): number => {
  let totalBonus = 0
  for (const t of talismanKeys) {
    totalBonus += getRuneBonusFromIndividualTalisman(t, rune)
  }
  if (totalBonus === 0) {
    return 0
  }

  return totalBonus * allTalismanRuneBonusStatsSum()
}

export const getTalismanEffects = <T extends TalismanKeys>(
  t: T
): TalismanTypeMap[T] => {
  return talismans[t].effects(talismans[t].rarity)
}

export const talismanRarityInfo = (t: TalismanKeys): void => {
  DOMCacheGetOrSet('rarityInfoTexts').style.display = 'block'

  const title = `<span style="color: var(--lightgoldenrodyellow-color)">${
    i18next.t('runes.talismans.rarityInfo.title', {
      talismanName: i18next.t(`runes.talismans.${t}.name`)
    })
  }
  </span>`

  const levelCap = talismans[t].maxLevel
  const rarity = talismans[t].rarity

  const common = `<span style="color: var(--white-color)">${
    i18next.t('runes.talismans.rarityInfo.common')
  } <span class="rarityReqNum">
  ${rarity === 1 ? '▶ ' : ''}
  ${i18next.t('runes.talismans.rarityInfo.default')}
  </span>
  </span>`

  const uncommon = `<span style="color: var(--limegreen-color)">${
    i18next.t('runes.talismans.rarityInfo.uncommon')
  } <span class="rarityReqNum">
  ${rarity === 2 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(Math.ceil(levelCap / 6), 0, true)
    })
  }
  </span>
  </span>`

  const rare = `<span style="color: var(--lightblue-color)">${
    i18next.t('runes.talismans.rarityInfo.rare')
  } <span class="rarityReqNum">
  ${rarity === 3 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(Math.ceil(levelCap / 3), 0, true)
    })
  }
  </span>
  </span>`

  const epic = `<span style="color: var(--plum-color)">${
    i18next.t('runes.talismans.rarityInfo.epic')
  } <span class="rarityReqNum">
  ${rarity === 4 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(Math.ceil(levelCap / 2), 0, true)
    })
  }
  </span>
  </span>`

  const legendary = `<span style="color: var(--orange-color)">${
    i18next.t('runes.talismans.rarityInfo.legendary')
  } <span class="rarityReqNum">
  ${rarity === 5 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(Math.ceil(levelCap * 2 / 3), 0, true)
    })
  }
  </span>
  </span>`

  const mythic = `<span style="color: var(--crimson-color)">${
    i18next.t('runes.talismans.rarityInfo.mythic')
  } <span class="rarityReqNum">
  ${rarity === 6 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(Math.ceil(levelCap * 5 / 6), 0, true)
    })
  }
  </span>
  </span>`

  const extraordinary = `<span style="color: var(--cyan-color)">${
    i18next.t('runes.talismans.rarityInfo.extraordinary')
  } <span class="rarityReqNum">
  ${rarity === 7 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(levelCap, 0, true)
    })
  }
  </span>
  </span>`

  const godlike = `<span class="godlikeText">${
    i18next.t('runes.talismans.rarityInfo.godlike')
  } <span class="rarityReqNum godlikeText">
  ${rarity === 8 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(2 * levelCap, 0, true)
    })
  }
  </span>
  </span>`

  const perfect = `<span class="perfectText">${
    i18next.t('runes.talismans.rarityInfo.perfect')
  } <span class="rarityReqNum perfectText">
  ${rarity === 9 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(4 * levelCap, 0, true)
    })
  }
  </span>
  </span>`

  const immaculate = `<span class="rainbowText">${
    i18next.t('runes.talismans.rarityInfo.immaculate')
  } <span class="rarityReqNum rainbowText">
  ${rarity === 10 ? '▶ ' : ''}
  ${
    i18next.t('runes.talismans.rarityInfo.levelReq', {
      level: format(8 * levelCap, 0, true)
    })
  }
  </span>
  </span>`

  DOMCacheGetOrSet('rarityInfoMultiline').innerHTML = `${title}<br>${common}<br>${uncommon}
  <br>${rare}<br>${epic}<br>${legendary}
  <br>${mythic}<br>${extraordinary}<br>${godlike}
  <br>${perfect}<br>${immaculate}`
}

export const talismanToStringHTML = (t: TalismanKeys): void => {
  assert(G.currentTab === Tabs.Runes, 'Talisman updateRewardHTML called outside of Runes tab')
  const talisman = talismans[t]
  DOMCacheGetOrSet('talismanLevelUpCost').style.visibility = 'hidden'
  DOMCacheGetOrSet('talismanEffect').style.visibility = 'visible'

  DOMCacheGetOrSet('talismanTitle').innerHTML = `${talisman.name()} - ${
    i18next.t(`runes.talismans.rarity.${talisman.rarity}`)
  }`
  DOMCacheGetOrSet('talismanDescription').innerHTML = talisman.description()

  const inscriptionHTML = DOMCacheGetOrSet('talismanInscriptionBonus')
  const signatureHTML = DOMCacheGetOrSet('talismanSignatureBonus')

  const noResetHTML = DOMCacheGetOrSet('talismanNoResetText')

  inscriptionHTML.innerHTML = talisman.inscriptionDesc(talisman.rarity)
  signatureHTML.style.display = talisman.rarity >= 6 ? 'block' : 'none'
  signatureHTML.innerHTML = talisman.signatureDesc(talisman.rarity)

  const runeLevelMult = allTalismanRuneBonusStatsSum()
  for (const rune of allRuneTypes) {
    const levels = getRuneBonusFromIndividualTalisman(t, rune) * runeLevelMult
    const key = runes[rune].key
    const capitalizedRune = key.charAt(0).toUpperCase() + key.slice(1)
    if (levels > 0 && runes[rune].isUnlocked()) {
      DOMCacheGetOrSet(`talisman${capitalizedRune}Effect`).style.display = 'block'
      DOMCacheGetOrSet(`talisman${capitalizedRune}Effect`).innerHTML = i18next.t(
        `runes.talismans.bonusRuneLevels.${key}`,
        {
          x: format(levels, 3, true)
        }
      )
    } else {
      DOMCacheGetOrSet(`talisman${capitalizedRune}Effect`).style.display = 'none'
    }
  }

  if (talisman.minimalResetTier === 'never') {
    noResetHTML.style.display = 'block'
    noResetHTML.innerHTML = i18next.t('runes.talismans.doesNotReset')
  } else {
    noResetHTML.style.display = 'none'
  }
}

export const updateWebTalismanCostHTML = (t: TalismanKeys) => {
  assert(G.currentTab === Tabs.Runes, 'Talisman updateCostHTML called outside of Runes tab')
  DOMCacheGetOrSet('talismanEffect').style.visibility = 'hidden'
  DOMCacheGetOrSet('talismanLevelUpCost').style.visibility = 'visible'
  const a = DOMCacheGetOrSet('talismanShardCost')
  const b = DOMCacheGetOrSet('talismanCommonFragmentCost')
  const c = DOMCacheGetOrSet('talismanUncommonFragmentCost')
  const d = DOMCacheGetOrSet('talismanRareFragmentCost')
  const e = DOMCacheGetOrSet('talismanEpicFragmentCost')
  const f = DOMCacheGetOrSet('talismanLegendaryFragmentCost')
  const g = DOMCacheGetOrSet('talismanMythicalFragmentCost')

  DOMCacheGetOrSet('talismanLevelUpSummary').textContent = i18next.t('runes.resourcesToLevelup')
  DOMCacheGetOrSet('talismanLevelUpSummary').style.color = 'var(--silver-color)'

  const nextCost = getTalismanCost(t, talismans[t].level)
  a.textContent = format(nextCost.shard, 0, false)
  b.textContent = format(nextCost.commonFragment, 0, false)
  c.textContent = format(nextCost.uncommonFragment, 0, false)
  d.textContent = format(nextCost.rareFragment, 0, false)
  e.textContent = format(nextCost.epicFragment, 0, false)
  f.textContent = format(nextCost.legendaryFragment, 0, false)
  g.textContent = format(nextCost.mythicalFragment, 0, false)
}

export const updateMobileTalismanCostHTML = (t: TalismanKeys) => {
  const nextCost = getTalismanCost(t, talismans[t].level)
  for (const item of talismanCraftItems) {
    DOMCacheGetOrSet(`mobile${t}Cost${item}Talisman`).textContent = format(nextCost[item], 0, false)
  }
}

export const updateTalismanCostHTML = (t: TalismanKeys) => {
  if (isMobile) {
    updateMobileTalismanCostHTML(t)
  } else {
    updateWebTalismanCostHTML(t)
  }
}

const talismanRarityColors = [
  { border: 'var(--white-color)', level: 'var(--white-color)' },
  { border: 'var(--limegreen-color)', level: 'var(--limegreen-color)' },
  { border: 'var(--lightblue-color)', level: 'var(--lightblue-color)' },
  { border: 'var(--plum-color)', level: 'var(--plum-color)' },
  { border: 'var(--orange-color)', level: 'var(--darkorange-color)' },
  { border: 'var(--crimson-color)', level: 'var(--crimson-text-color)' },
  { border: 'var(--cyan-color)', level: 'var(--cyan-color)' },
  { border: 'var(--lightgoldenrodyellow-color)', level: 'var(--lightgoldenrodyellow-color)' },
  { border: 'var(--gold-color)', level: 'var(--gold-color)' }
]

const updateWebTalismanDisplay = (t: TalismanKeys) => {
  assert(G.currentTab === Tabs.Runes, 'Talisman updateTalismanDisplay called outside of Runes tab')
  const talisman = talismans[t]
  const el = DOMCacheGetOrSet(`${t}TalismanIconWrapper`)
  const la = DOMCacheGetOrSet(`${t}TalismanLevel`)
  const ti = DOMCacheGetOrSet(`${t}Talisman`)

  el.classList.remove('rainbowBorder')
  el.classList.add('talismanIcon')
  la.classList.remove('rainbowText', 'godlikeText', 'perfectText')

  la.textContent = `${format(talisman.level)}/${format(getTalismanLevelCap(t))}`
  const rarity = talisman.rarity
  if (rarity === 1) {
    ti.style.border = '3px solid var(--white-color)'
    la.style.color = 'var(--white-color)'
  }
  if (rarity === 2) {
    ti.style.border = '3px solid var(--limegreen-color)'
    la.style.color = 'var(--limegreen-color)'
  }
  if (rarity === 3) {
    ti.style.border = '3px solid var(--lightblue-color)'
    la.style.color = 'var(--lightblue-color)'
  }
  if (rarity === 4) {
    ti.style.border = '3px solid var(--plum-color)'
    la.style.color = 'var(--plum-color)'
  }
  if (rarity === 5) {
    ti.style.border = '3px solid var(--orange-color)'
    la.style.color = 'var(--darkorange-color)'
  }
  if (rarity === 6) {
    ti.style.border = '3px solid var(--crimson-color)'
    la.style.color = 'var(--crimson-text-color)'
  }
  if (rarity === 7) {
    ti.style.border = '3px solid var(--cyan-color)'
    la.style.color = 'var(--cyan-color)'
  }
  if (rarity === 8) {
    ti.style.border = '3px solid var(--lightgoldenrodyellow-color)'
    la.style.color = ''
    la.classList.add('godlikeText')
  }
  if (rarity === 9) {
    ti.style.border = '3px solid var(--gold-color)'
    la.style.color = ''
    la.classList.add('perfectText')
  }
  if (rarity === 10) {
    ti.style.border = ''
    el.classList.remove('talismanIcon')
    el.classList.add('rainbowBorder')
    la.style.color = ''
    la.classList.add('talismanLevel')
    la.classList.add('rainbowText')
  }
}

const updateMobileTalismanDisplay = (t: TalismanKeys) => {
  const talisman = talismans[t]
  const itemCosts = getTalismanCost(t, talismans[t].level)
  const container = DOMCacheGetOrSet(`${t}TalismanContainer`)
  const level = DOMCacheGetOrSet(`${t}TalismanLevel`)

  level.textContent = i18next.t('general.levelWithRatio', {
    level: format(talisman.level),
    max: format(getTalismanLevelCap(t))
  })

  const colors = talismanRarityColors[talisman.rarity - 1]

  container.classList.toggle('talismanRarityRainbowBorder', talisman.rarity === 10)
  level.classList.toggle('rainbowText', talisman.rarity === 10)
  level.classList.toggle('godlikeText', talisman.rarity === 8)
  level.classList.toggle('perfectText', talisman.rarity === 9)

  if (talisman.rarity === 10) {
    container.style.border = ''
    level.style.color = ''
  } else if (colors !== undefined) {
    container.style.border = `2px solid ${colors.border}`
    level.style.color = talisman.rarity >= 8 ? '' : colors.level
  }

  DOMCacheGetOrSet(`${t}TalismanRarity`).innerHTML = i18next.t('runes.talismans.mobile.currentRarity', {
    rarity: i18next.t(`runes.talismans.rarity.${talisman.rarity}`),
    num: format(talisman.rarity)
  })

  if (talisman.rarity < 10) {
    DOMCacheGetOrSet(`${t}TalismanUpgradeRarity`).innerHTML = i18next.t('runes.talismans.mobile.nextRarity', {
      rarity: i18next.t(`runes.talismans.rarity.${Math.min(talisman.rarity + 1, 10)}`),
      level: format(levelsUntilRarityIncrease(t) + talisman.level, 0, true)
    })
  } else {
    DOMCacheGetOrSet(`${t}TalismanUpgradeRarity`).innerHTML = i18next.t('runes.talismans.mobile.maxRarity')
  }
  DOMCacheGetOrSet(`${t}TalismanInscription`).innerHTML = talisman.inscriptionDesc(talisman.rarity)

  if (talisman.rarity >= 6) {
    DOMCacheGetOrSet(`${t}TalismanSignature`).innerHTML = talisman.signatureDesc(talisman.rarity)
  } else {
    DOMCacheGetOrSet(`${t}TalismanSignature`).innerHTML = i18next.t('runes.talismans.mobile.beforeMythical')
  }

  for (const rune of allRuneTypes) {
    const levels = getRuneBonusFromIndividualTalisman(t, rune)
    if (talismans[t].talismanBaseCoefficient[rune] > 0) {
      DOMCacheGetOrSet(`${t}${runes[rune].key}RuneBonus`).textContent = format(levels, 2, true)
    }
  }

  for (const item of talismanCraftItems) {
    const elm = DOMCacheGetOrSet(`mobile${t}Cost${item}Talisman`)
    elm.textContent = format(itemCosts[item], 0, false)
    if ((player[talismanResourceData[item].playerKey] as Decimal).gte(itemCosts[item])) {
      elm.style.color = 'var(--lightgreen-color)'
      elm.style.fontWeight = 'bold'
      elm.style.border = '2px solid var(--limegreen-color)'
    } else {
      elm.style.color = ''
      elm.style.fontWeight = ''
      elm.style.border = ''
    }
  }
}

export const updateTalismanDisplay = (t: TalismanKeys) => {
  if (isMobile) {
    updateMobileTalismanDisplay(t)
  } else {
    updateWebTalismanDisplay(t)
  }
}

const resetSingleTalisman = (t: TalismanKeys) => {
  talismans[t].level = 0
  player.talismans[t] = { ...noTalismanFragments }
  setTalismanRarity(t)
}

export const resetTalismanData = (tier: keyof typeof resetTiers) => {
  for (const t of talismanKeys) {
    if (resetTiers[tier] >= resetTiers[talismans[t].minimalResetTier]) {
      resetSingleTalisman(t)
    }

    // Hard reset
    if (tier === 'never') {
      talismans[t].rarity = 0
    }
  }

  player.talismanShards = new Decimal()
  player.stats.talismanShardsThisAscension = new Decimal()
  player.commonFragments = new Decimal()
  player.uncommonFragments = new Decimal()
  player.rareFragments = new Decimal()
  player.epicFragments = new Decimal()
  player.legendaryFragments = new Decimal()
  player.mythicalFragments = new Decimal()
}

export const sumOfTalismanRarities = (): number => {
  let sum = 0
  for (const t of talismanKeys) {
    sum += talismans[t].rarity
  }
  return sum
}

/**
 * Updates legacy talisman data (player.talismanLevels[i]) to the
 * new talismans object. Takes level and creates talisman.level and
 * talismans.fragmentsInvested. Should only be used in saves/Migrations.ts
 */
export const talismanInvestmentForLevel = (level: number, t: TalismanKeys) => {
  const invested = { ...noTalismanFragments }
  const cappedLevel = Math.min(level, getTalismanLevelCap(t))

  for (let n = 0; n < cappedLevel; n++) {
    const nextCost = getTalismanCost(t, n)
    for (const item in nextCost) {
      invested[item as TalismanCraftItems] = invested[item as TalismanCraftItems]
        .add(nextCost[item as TalismanCraftItems])
    }
  }

  return invested
}

export const updateAllTalismanHTML = () => {
  for (const t of talismanKeys) {
    updateTalismanDisplay(t)
  }
}

// This was purely transformed from HTML to JS. It's kinda shit.
export const generateWebLeftTalismanHTML = () => {
  const talismansDiv = DOMCacheGetOrSet('runeContainer2')
  const talismanShardSect = document.createElement('div')
  talismanShardSect.id = 'talismanShardSect'
  talismanShardSect.className = 'talismanShardSection'

  // Internal div
  const talismanShardContainers = document.createElement('div')
  talismanShardContainers.className = 'talismanShardContainers'

  // Header div
  const talismanShardHeader = document.createElement('div')
  talismanShardHeader.className = 'talismanShardHeader'

  const toggleautoBuyFragments = document.createElement('button')
  toggleautoBuyFragments.id = 'toggleautoBuyFragments'
  toggleautoBuyFragments.className = 'autoBuyFragments'
  toggleautoBuyFragments.style.border = '2px solid var(--white-color)'
  toggleautoBuyFragments.addEventListener('click', () => toggleAutoBuyFragment())

  const buyTalismanAll = document.createElement('button')
  buyTalismanAll.id = 'buyTalismanAll'
  buyTalismanAll.style.border = '2px solid var(--white-color)'
  buyTalismanAll.setAttribute('i18n', 'runes.talismans.buyAll')
  buyTalismanAll.textContent = i18next.t('runes.talismans.buyAll')

  buyTalismanAll.addEventListener('mouseover', () => {
    const obtainiumBudget = player.obtainium.mul(player.buyTalismanShardPercent / 100)
    const offeringBudget = player.offerings.mul(player.buyTalismanShardPercent / 100)
    updateTalismanCostDisplay(null, obtainiumBudget, offeringBudget)
  })
  buyTalismanAll.addEventListener('focus', () => {
    const obtainiumBudget = player.obtainium.mul(player.buyTalismanShardPercent / 100)
    const offeringBudget = player.offerings.mul(player.buyTalismanShardPercent / 100)
    updateTalismanCostDisplay(null, obtainiumBudget, offeringBudget)
  })
  buyTalismanAll.addEventListener('click', () => buyAllTalismanResources())

  talismanShardHeader.appendChild(toggleautoBuyFragments)
  talismanShardHeader.appendChild(buyTalismanAll)

  talismanShardContainers.appendChild(talismanShardHeader)

  // The rest of the divs
  let btnNum = 1
  for (const item of talismanCraftItems) {
    const data = talismanResourceData[item]

    const talismanShardContainer = document.createElement('div')
    talismanShardContainer.className = 'talismanShardContainer'
    talismanShardContainer.setAttribute('role', 'group')
    talismanShardContainer.setAttribute('i18n-aria-label', `general.resources.${data.i18n}`)

    const talismanShardIcon = document.createElement('img')
    talismanShardIcon.className = 'talismanShardIcon'
    talismanShardIcon.src = `Pictures/Default/${data.iconName}.png`
    talismanShardIcon.setAttribute('i18n', `general.resources.${data.i18n}`)
    talismanShardIcon.title = i18next.t(`general.resources.${data.i18n}`)
    talismanShardIcon.loading = 'lazy'

    const talismanShardAmount = document.createElement('span')
    talismanShardAmount.className = 'talismanShardAmount'
    talismanShardAmount.id = data.spanId
    talismanShardAmount.style.color = data.color
    talismanShardAmount.textContent = '0'

    const fragmentBtn = document.createElement('button')
    fragmentBtn.className = 'fragmentBtn disable-hover-color'
    fragmentBtn.id = `buyTalismanItem${btnNum}`
    fragmentBtn.style.border = `2px solid ${data.color}`
    fragmentBtn.setAttribute('i18n', 'runes.talismans.buy')
    fragmentBtn.textContent = i18next.t('runes.talismans.buy')

    fragmentBtn.addEventListener('mouseover', () => {
      const obtainiumBudget = player.obtainium.mul(player.buyTalismanShardPercent / 100)
      const offeringBudget = player.offerings.mul(player.buyTalismanShardPercent / 100)
      updateTalismanCostDisplay(item, obtainiumBudget, offeringBudget)
    })
    fragmentBtn.addEventListener('focus', () => {
      const obtainiumBudget = player.obtainium.mul(player.buyTalismanShardPercent / 100)
      const offeringBudget = player.offerings.mul(player.buyTalismanShardPercent / 100)
      updateTalismanCostDisplay(item, obtainiumBudget, offeringBudget)
    })
    fragmentBtn.addEventListener('click', () => {
      const obtainiumBudget = player.obtainium.mul(player.buyTalismanShardPercent / 100)
      const offeringBudget = player.offerings.mul(player.buyTalismanShardPercent / 100)
      buyTalismanResources(item, obtainiumBudget, offeringBudget)
    })

    talismanShardContainer.appendChild(talismanShardIcon)
    talismanShardContainer.appendChild(talismanShardAmount)
    talismanShardContainer.appendChild(fragmentBtn)

    talismanShardContainers.appendChild(talismanShardContainer)
    btnNum++
  }

  const talismanFragmentCost = document.createElement('p')
  talismanFragmentCost.id = 'talismanFragmentCost'
  talismanFragmentCost.setAttribute('aria-live', 'polite')

  talismanShardContainers.appendChild(talismanFragmentCost)

  talismanShardSect.appendChild(talismanShardContainers)
  talismansDiv.appendChild(talismanShardSect)
}

export const generateWebCenterTalismansHTML = () => {
  const talismansDiv = DOMCacheGetOrSet('runeContainer2')
  const talismansCenter = document.createElement('div')
  talismansCenter.id = 'talismansCenterDiv'
  talismansCenter.className = 'talismansCenter'

  const talismansContainer = document.createElement('div')
  talismansContainer.className = 'talismansContainer'

  for (const key of talismanKeys) {
    const talismansDivIndividual = document.createElement('div')
    talismansDivIndividual.className = 'talismanContainer'
    talismansDivIndividual.id = `${key}TalismanContainer`

    const talismanIconDivWrapper = document.createElement('div')
    talismanIconDivWrapper.id = `${key}TalismanIconWrapper`
    talismanIconDivWrapper.className = 'talismanIcon'

    const talismansIcon = document.createElement('img')
    talismansIcon.id = `${key}Talisman`
    talismansIcon.setAttribute('i18n', `runes.talismans.${key}.name`)
    talismansIcon.src = `Pictures/Talismans/${key.charAt(0).toUpperCase() + key.slice(1)}.png`
    talismansIcon.loading = 'lazy'

    talismansDivIndividual.setAttribute('role', 'group')
    talismansDivIndividual.setAttribute('aria-labelledby', talismansIcon.id)

    const showTalismanInfo = () => {
      talismanToStringHTML(key)
      talismanRarityInfo(key)
    }
    makeKeyboardClickable(talismansIcon)
    talismansIcon.addEventListener('mouseover', showTalismanInfo)
    talismansIcon.addEventListener('focus', showTalismanInfo)
    talismansIcon.addEventListener('click', showTalismanInfo)

    talismanIconDivWrapper.appendChild(talismansIcon)

    talismansDivIndividual.appendChild(talismanIconDivWrapper)

    const talismansLevel = document.createElement('span')
    talismansLevel.className = 'talismanLevel'
    talismansLevel.id = `${key}TalismanLevel`
    talismansLevel.textContent = 'Level 0/30'

    talismansDivIndividual.appendChild(talismansLevel)

    const talismansLevelUpButton = document.createElement('button')
    talismansLevelUpButton.className = 'talismanBtn'
    talismansLevelUpButton.id = `level${key}Once`
    talismansLevelUpButton.style.color = 'var(--silver-color)'
    talismansLevelUpButton.style.border = '2px solid var(--white-color)'
    talismansLevelUpButton.setAttribute('i18n', 'runes.talismans.fortify')
    talismansLevelUpButton.textContent = i18next.t('runes.talismans.fortify')

    talismansLevelUpButton.addEventListener(
      'click',
      () => buyTalismanLevel(key)
    )
    talismansLevelUpButton.addEventListener(
      'mouseover',
      () => updateTalismanCostHTML(key)
    )
    talismansLevelUpButton.addEventListener('focus', () => updateTalismanCostHTML(key))

    talismansDivIndividual.appendChild(talismansLevelUpButton)

    const talismansLevelUpButton2 = document.createElement('button')
    talismansLevelUpButton2.className = 'talismanBtn'
    talismansLevelUpButton2.id = `level${key}ToRarityIncrease`
    talismansLevelUpButton2.style.color = 'var(--gold-color)'
    talismansLevelUpButton2.style.border = '2px solid var(--orangered-color)'
    talismansLevelUpButton2.setAttribute('i18n', 'runes.talismans.enhance')
    talismansLevelUpButton2.textContent = i18next.t('runes.talismans.enhance')

    talismansLevelUpButton2.addEventListener(
      'click',
      () => buyTalismanLevelToRarityIncrease(key)
    )
    talismansLevelUpButton2.addEventListener(
      'mouseover',
      () => updateTalismanCostHTML(key)
    )
    talismansLevelUpButton2.addEventListener('focus', () => updateTalismanCostHTML(key))

    talismansDivIndividual.appendChild(talismansLevelUpButton2)

    const talismansLevelUpButton3 = document.createElement('button')
    talismansLevelUpButton3.className = 'talismanBtn'
    talismansLevelUpButton3.id = `level${key}ToMax`
    talismansLevelUpButton3.style.color = 'var(--plum-color)'
    talismansLevelUpButton3.style.border = '2px solid var(--white-color)'
    talismansLevelUpButton3.setAttribute('i18n', 'runes.talismans.respec')
    talismansLevelUpButton3.textContent = i18next.t('runes.talismans.respec')

    talismansLevelUpButton3.addEventListener(
      'click',
      () => buyTalismanLevelToMax(key)
    )
    talismansLevelUpButton3.addEventListener(
      'mouseover',
      () => updateTalismanCostHTML(key)
    )
    talismansLevelUpButton3.addEventListener('focus', () => updateTalismanCostHTML(key))

    talismansDivIndividual.appendChild(talismansLevelUpButton3)

    talismansContainer.appendChild(talismansDivIndividual)
  }

  talismansCenter.appendChild(talismansContainer)

  const talismansModify = document.createElement('div')
  talismansModify.className = 'talismansModify'

  const talismanEffect = document.createElement('div')
  talismanEffect.id = 'talismanEffect'
  talismanEffect.setAttribute('aria-live', 'polite')

  const talismanTitle = document.createElement('p')
  talismanTitle.id = 'talismanTitle'
  talismanEffect.appendChild(talismanTitle)

  const talismanDescription = document.createElement('p')
  talismanDescription.id = 'talismanDescription'
  talismanDescription.style.color = 'var(--silver-color)'
  talismanEffect.appendChild(talismanDescription)

  const talismanInscriptionBonus = document.createElement('p')
  talismanInscriptionBonus.id = 'talismanInscriptionBonus'
  talismanEffect.appendChild(talismanInscriptionBonus)

  const talismanSignatureBonus = document.createElement('p')
  talismanSignatureBonus.id = 'talismanSignatureBonus'
  talismanEffect.appendChild(talismanSignatureBonus)

  const talismanSpeedEffect = document.createElement('p')
  talismanSpeedEffect.id = 'talismanSpeedEffect'
  talismanSpeedEffect.style.color = 'var(--cyan-color)'
  talismanEffect.appendChild(talismanSpeedEffect)

  const talismanDuplicationEffect = document.createElement('p')
  talismanDuplicationEffect.id = 'talismanDuplicationEffect'
  talismanDuplicationEffect.style.color = 'var(--plum-color)'
  talismanEffect.appendChild(talismanDuplicationEffect)

  const talismanPrismEffect = document.createElement('p')
  talismanPrismEffect.id = 'talismanPrismEffect'
  talismanPrismEffect.style.color = 'var(--lightblue-color)'
  talismanEffect.appendChild(talismanPrismEffect)

  const talismanThriftEffect = document.createElement('p')
  talismanThriftEffect.id = 'talismanThriftEffect'
  talismanThriftEffect.style.color = 'var(--lightgreen-color)'
  talismanEffect.appendChild(talismanThriftEffect)

  const talismanSuperiorIntellectEffect = document.createElement('p')
  talismanSuperiorIntellectEffect.id = 'talismanSuperiorIntellectEffect'
  talismanSuperiorIntellectEffect.className = 'crimsonText'
  talismanEffect.appendChild(talismanSuperiorIntellectEffect)

  const talismanInfiniteAscentEffect = document.createElement('p')
  talismanInfiniteAscentEffect.id = 'talismanInfiniteAscentEffect'
  talismanInfiniteAscentEffect.style.color = 'var(--lightgoldenrodyellow-color)'
  talismanEffect.appendChild(talismanInfiniteAscentEffect)

  const talismanAntiquitiesEffect = document.createElement('p')
  talismanAntiquitiesEffect.id = 'talismanAntiquitiesEffect'
  talismanAntiquitiesEffect.style.color = 'var(--orchid-color)'
  talismanEffect.appendChild(talismanAntiquitiesEffect)

  const talismanHorseShoeEffect = document.createElement('p')
  talismanHorseShoeEffect.id = 'talismanHorseShoeEffect'
  talismanHorseShoeEffect.style.color = 'var(--burlywood-color)'
  talismanEffect.appendChild(talismanHorseShoeEffect)

  const talismanFiniteDescentEffect = document.createElement('p')
  talismanFiniteDescentEffect.id = 'talismanFiniteDescentEffect'
  talismanFiniteDescentEffect.style.color = 'var(--lightgray-color)'
  talismanEffect.appendChild(talismanFiniteDescentEffect)

  const talismanTopHatEffect = document.createElement('p')
  talismanTopHatEffect.id = 'talismanTopHatEffect'
  talismanTopHatEffect.style.color = 'var(--gainsboro-color)'
  talismanEffect.appendChild(talismanTopHatEffect)

  const talismanNoResetText = document.createElement('p')
  talismanNoResetText.id = 'talismanNoResetText'
  talismanNoResetText.style.color = 'var(--pink-color)'
  talismanEffect.appendChild(talismanNoResetText)

  talismansModify.appendChild(talismanEffect)

  const talismanLevelUpCost = document.createElement('div')
  talismanLevelUpCost.id = 'talismanLevelUpCost'
  talismanLevelUpCost.setAttribute('aria-live', 'polite')
  talismanLevelUpCost.style.tableLayout = 'fixed'
  talismanLevelUpCost.style.visibility = 'hidden'

  const talismanLevelUpSummary = document.createElement('p')
  talismanLevelUpSummary.id = 'talismanLevelUpSummary'
  talismanLevelUpSummary.style.color = 'var(--silver-color)'
  talismanLevelUpCost.appendChild(talismanLevelUpSummary)

  const table = document.createElement('table')
  const row1 = document.createElement('tr')

  const cell1 = document.createElement('td')
  const img1 = document.createElement('img')
  img1.src = 'Pictures/Default/TalismanShard.png'
  img1.setAttribute('i18n', 'general.resources.talismanShard')
  img1.loading = 'lazy'
  cell1.appendChild(img1)
  const cell2 = document.createElement('td')
  const talismanShardCost = document.createElement('p')
  talismanShardCost.id = 'talismanShardCost'
  talismanShardCost.style.color = 'var(--yellow-color)'
  cell2.appendChild(talismanShardCost)

  const cell3 = document.createElement('td')
  const img2 = document.createElement('img')
  img2.src = 'Pictures/Default/TalismanShardCommon.png'
  img2.setAttribute('i18n', 'general.resources.talismanShardCommon')
  img2.loading = 'lazy'
  cell3.appendChild(img2)
  const cell4 = document.createElement('td')
  const talismanCommonFragmentCost = document.createElement('p')
  talismanCommonFragmentCost.id = 'talismanCommonFragmentCost'
  talismanCommonFragmentCost.style.color = 'var(--white-color)'
  cell4.appendChild(talismanCommonFragmentCost)

  const cell5 = document.createElement('td')
  const img3 = document.createElement('img')
  img3.src = 'Pictures/Default/TalismanShardUncommon.png'
  img3.setAttribute('i18n', 'general.resources.talismanShardUncommon')
  img3.loading = 'lazy'
  cell5.appendChild(img3)
  const cell6 = document.createElement('td')
  const talismanUncommonFragmentCost = document.createElement('p')
  talismanUncommonFragmentCost.id = 'talismanUncommonFragmentCost'
  talismanUncommonFragmentCost.style.color = 'var(--limegreen-color)'
  cell6.appendChild(talismanUncommonFragmentCost)

  const cell7 = document.createElement('td')
  const img4 = document.createElement('img')
  img4.src = 'Pictures/Default/TalismanShardRare.png'
  img4.setAttribute('i18n', 'general.resources.talismanShardRare')
  img4.loading = 'lazy'
  cell7.appendChild(img4)
  const cell8 = document.createElement('td')
  const talismanRareFragmentCost = document.createElement('p')
  talismanRareFragmentCost.id = 'talismanRareFragmentCost'
  talismanRareFragmentCost.className = 'darkcyanText'
  cell8.appendChild(talismanRareFragmentCost)

  row1.appendChild(cell1)
  row1.appendChild(cell2)
  row1.appendChild(cell3)
  row1.appendChild(cell4)
  row1.appendChild(cell5)
  row1.appendChild(cell6)
  row1.appendChild(cell7)
  row1.appendChild(cell8)

  const row2 = document.createElement('tr')

  const cell9 = document.createElement('td')
  const img5 = document.createElement('img')
  img5.src = 'Pictures/Default/TalismanShardEpic.png'
  img5.setAttribute('i18n', 'general.resources.talismanShardEpic')
  img5.loading = 'lazy'
  cell9.appendChild(img5)
  const cell10 = document.createElement('td')
  const talismanEpicFragmentCost = document.createElement('p')
  talismanEpicFragmentCost.id = 'talismanEpicFragmentCost'
  talismanEpicFragmentCost.style.color = 'var(--plum-color)'
  cell10.appendChild(talismanEpicFragmentCost)

  const cell11 = document.createElement('td')
  const img6 = document.createElement('img')
  img6.src = 'Pictures/Default/TalismanShardLegendary.png'
  img6.setAttribute('i18n', 'general.resources.talismanShardLegendary')
  img6.loading = 'lazy'
  cell11.appendChild(img6)
  const cell12 = document.createElement('td')
  const talismanLegendaryFragmentCost = document.createElement('p')
  talismanLegendaryFragmentCost.id = 'talismanLegendaryFragmentCost'
  talismanLegendaryFragmentCost.style.color = 'var(--orange-color)'
  cell12.appendChild(talismanLegendaryFragmentCost)

  const cell13 = document.createElement('td')
  const img7 = document.createElement('img')
  img7.src = 'Pictures/Default/TalismanShardMythical.png'
  img7.setAttribute('i18n', 'general.resources.talismanShardMythic')
  img7.loading = 'lazy'
  cell13.appendChild(img7)
  const cell14 = document.createElement('td')
  const talismanMythicalFragmentCost = document.createElement('p')
  talismanMythicalFragmentCost.id = 'talismanMythicalFragmentCost'
  talismanMythicalFragmentCost.className = 'crimsonText'
  cell14.appendChild(talismanMythicalFragmentCost)

  row2.appendChild(cell9)
  row2.appendChild(cell10)
  row2.appendChild(cell11)
  row2.appendChild(cell12)
  row2.appendChild(cell13)
  row2.appendChild(cell14)

  table.appendChild(row1)
  table.appendChild(row2)

  talismanLevelUpCost.appendChild(table)

  talismansModify.appendChild(talismanLevelUpCost)
  talismansCenter.appendChild(talismansModify)

  talismansDiv.appendChild(talismansCenter)
}

export const generateWebRightTalismansHTML = () => {
  const talismansDiv = DOMCacheGetOrSet('runeContainer2')

  const talismanToggles = document.createElement('div')
  talismanToggles.id = 'talismanTogglesDiv'
  talismanToggles.className = 'talismanToggles'

  const talismanSettingsContainer = document.createElement('div')
  talismanSettingsContainer.className = 'talismanSettingsContainer'

  const buyTalismanLevelAmount = document.createElement('div')
  buyTalismanLevelAmount.id = 'buyTalismanLevelAmount'

  const table = document.createElement('table')
  table.style.fontSize = '0'
  table.title = 'Toggle percent resources used'
  const row = document.createElement('tr')
  const talismanBuyPercents = [10, 25, 50, 100]
  const talismanBuyPercentsOrd = ['Ten', 'TwentyFive', 'Fifty', 'Hundred']
  for (let i = 0; i < talismanBuyPercents.length; i++) {
    const cell = document.createElement('td')
    const img = document.createElement('img')
    img.id = `talisman${talismanBuyPercentsOrd[i]}`
    img.alt = `${talismanBuyPercents[i]} Percent`
    img.className = 'buyAmountBtn'
    img.src = `Pictures/Default/Talisman${talismanBuyPercentsOrd[i]}.png`
    img.loading = 'lazy'
    cell.appendChild(img)
    row.appendChild(cell)

    makeKeyboardClickable(img)
    img.addEventListener('click', () => toggleTalismanBuy(talismanBuyPercents[i]))
  }

  table.appendChild(row)
  buyTalismanLevelAmount.appendChild(table)
  talismanSettingsContainer.appendChild(buyTalismanLevelAmount)

  const toggleAutoFortify = document.createElement('button')
  toggleAutoFortify.id = 'toggleautofortify'
  toggleAutoFortify.addEventListener('click', () => toggleautofortify())
  talismanSettingsContainer.appendChild(toggleAutoFortify)

  const rarityInfoTexts = document.createElement('div')
  rarityInfoTexts.id = 'rarityInfoTexts'

  const rarityInfoMultiline = document.createElement('p')
  rarityInfoMultiline.id = 'rarityInfoMultiline'
  rarityInfoTexts.appendChild(rarityInfoMultiline)

  const rarityInfo = document.createElement('p')
  rarityInfo.id = 'rarityInfo'
  rarityInfo.setAttribute('i18n', 'runes.talismans.rarityInfo.infoText1')
  rarityInfo.innerHTML = i18next.t('runes.talismans.rarityInfo.infoText1')
  rarityInfoTexts.appendChild(rarityInfo)

  const rarityInfo2 = document.createElement('p')
  rarityInfo2.id = 'rarityInfo2'
  rarityInfo2.setAttribute('i18n', 'runes.talismans.rarityInfo.infoText2')
  rarityInfo2.innerHTML = i18next.t('runes.talismans.rarityInfo.infoText2')
  rarityInfoTexts.appendChild(rarityInfo2)

  talismanSettingsContainer.appendChild(rarityInfoTexts)
  talismanToggles.appendChild(talismanSettingsContainer)
  talismansDiv.appendChild(talismanToggles)
}

export const generateMobileTopTalismansHTML = () => {
  const talismansDiv = DOMCacheGetOrSet('runeContainer2')
  const mobileTalismanShardSect = document.createElement('div')
  mobileTalismanShardSect.id = 'mobileTalismanShardSect'
  mobileTalismanShardSect.className = 'mobileTalismanShardSection'

  // Top Row: Buy All, Auto Toggle, and Buy Percent
  const mobileTalismanShardHead = document.createElement('div')
  mobileTalismanShardHead.className = 'mobileTalismanShardHead'

  const toggleautoBuyFragments = document.createElement('button')
  toggleautoBuyFragments.id = 'toggleautoBuyFragments'
  toggleautoBuyFragments.className = 'autoBuyFragments'
  toggleautoBuyFragments.style.border = '2px solid var(--white-color)'
  toggleautoBuyFragments.addEventListener('click', () => toggleAutoBuyFragment())
  mobileTalismanShardHead.appendChild(toggleautoBuyFragments)

  const buyTalismanAll = document.createElement('button')
  buyTalismanAll.id = 'buyTalismanAll'
  buyTalismanAll.style.border = '2px solid var(--white-color)'
  buyTalismanAll.setAttribute('i18n', 'runes.talismans.buyAll')
  buyTalismanAll.textContent = i18next.t('runes.talismans.buyAll')
  buyTalismanAll.addEventListener('click', () => buyAllTalismanResources())
  mobileTalismanShardHead.appendChild(buyTalismanAll)

  const buyTalismanLevelAmount = document.createElement('div')
  buyTalismanLevelAmount.id = 'buyTalismanLevelAmount'

  const buyPercentageText = document.createElement('p')
  buyPercentageText.textContent = i18next.t('general.buyPercentage')
  buyTalismanLevelAmount.appendChild(buyPercentageText)

  const table = document.createElement('table')
  table.style.fontSize = '0'
  table.title = 'Toggle percent resources used'
  const row = document.createElement('tr')
  const talismanBuyPercents = [10, 25, 50, 100]
  const talismanBuyPercentsOrd = ['Ten', 'TwentyFive', 'Fifty', 'Hundred']
  for (let i = 0; i < talismanBuyPercents.length; i++) {
    const cell = document.createElement('td')
    const img = document.createElement('img')
    img.id = `talisman${talismanBuyPercentsOrd[i]}`
    img.alt = `${talismanBuyPercents[i]} Percent`
    img.className = 'buyAmountBtn'
    img.src = `Pictures/Default/Talisman${talismanBuyPercentsOrd[i]}.png`
    img.loading = 'lazy'
    cell.appendChild(img)
    row.appendChild(cell)

    makeKeyboardClickable(img)
    img.addEventListener('click', () => toggleTalismanBuy(talismanBuyPercents[i]))
  }

  table.appendChild(row)
  buyTalismanLevelAmount.appendChild(table)
  mobileTalismanShardHead.appendChild(buyTalismanLevelAmount)

  // Individual resource buy buttons
  // Unlike web version, we need to display cost and amount gained by each one.
  const mobileTalismanShardContainers = document.createElement('div')
  mobileTalismanShardContainers.className = 'mobileTalismanShardContainers'

  let btnNum = 1
  for (const item of talismanCraftItems) {
    const data = talismanResourceData[item]

    const container = document.createElement('div')
    container.className = 'mobileTalismanShardContainer'
    container.setAttribute('role', 'group')
    container.setAttribute('i18n-aria-label', `general.resources.${data.i18n}`)
    container.style.border = `2px solid ${data.color}`

    const iconAndQuantity = document.createElement('div')
    iconAndQuantity.className = 'mobileTalismanIconAndQuantity'

    const icon = document.createElement('img')
    icon.className = 'mobileTalismanShardIcon'
    icon.src = `Pictures/Default/${data.iconName}.png`
    icon.setAttribute('i18n', `general.resources.${data.i18n}`)
    icon.title = i18next.t(`general.resources.${data.i18n}`)
    icon.loading = 'lazy'
    iconAndQuantity.appendChild(icon)

    const amount = document.createElement('span')
    amount.className = 'mobileTalismanShardAmount'
    amount.id = data.spanId
    amount.style.color = data.color
    amount.textContent = '0'
    iconAndQuantity.appendChild(amount)

    container.appendChild(iconAndQuantity)

    const toBuyQuantity = document.createElement('p')
    toBuyQuantity.id = `mobileTalismanToBuyQuantity${item}`
    toBuyQuantity.textContent = '0'
    container.appendChild(toBuyQuantity)

    const toBuyCostOfferingContainer = document.createElement('div')
    toBuyCostOfferingContainer.className = 'mobileTalismanIconAndQuantity'

    const offeringIcon = document.createElement('img')
    offeringIcon.src = 'Pictures/Default/Offering.png'
    offeringIcon.setAttribute('i18n', 'general.resources.offering')
    offeringIcon.height = 16
    offeringIcon.width = 16
    toBuyCostOfferingContainer.appendChild(offeringIcon)

    const toBuyCostOffering = document.createElement('p')
    toBuyCostOffering.id = `mobileTalismanToBuyCostOffering${item}`
    toBuyCostOffering.textContent = '0'
    toBuyCostOffering.style.color = 'var(--orange-color)'
    toBuyCostOfferingContainer.appendChild(toBuyCostOffering)

    container.appendChild(toBuyCostOfferingContainer)

    const toBuyCostObtainiumContainer = document.createElement('div')
    toBuyCostObtainiumContainer.className = 'mobileTalismanIconAndQuantity'

    const obtainiumIcon = document.createElement('img')
    obtainiumIcon.src = 'Pictures/Default/Obtainium.png'
    obtainiumIcon.setAttribute('i18n', 'general.resources.obtainium')
    obtainiumIcon.height = 16
    obtainiumIcon.width = 16
    toBuyCostObtainiumContainer.appendChild(obtainiumIcon)

    const toBuyCostObtainium = document.createElement('p')
    toBuyCostObtainium.id = `mobileTalismanToBuyCostObtainium${item}`
    toBuyCostObtainium.textContent = '0'
    toBuyCostObtainium.style.color = 'var(--pink-color)'
    toBuyCostObtainiumContainer.appendChild(toBuyCostObtainium)

    container.appendChild(toBuyCostObtainiumContainer)

    const fragmentBtn = document.createElement('button')
    fragmentBtn.className = 'mobileFragmentBtn'
    fragmentBtn.id = `buyTalismanItem${btnNum}`
    fragmentBtn.style.border = `2px solid ${data.color}`
    fragmentBtn.setAttribute('i18n', 'runes.talismans.buy')
    fragmentBtn.textContent = i18next.t('runes.talismans.buy')

    fragmentBtn.addEventListener('click', () => {
      const obtainiumBudget = player.obtainium.mul(player.buyTalismanShardPercent / 100)
      const offeringBudget = player.offerings.mul(player.buyTalismanShardPercent / 100)
      buyTalismanResources(item, obtainiumBudget, offeringBudget)
    })

    container.appendChild(fragmentBtn)

    mobileTalismanShardContainers.appendChild(container)
    btnNum++
  }

  mobileTalismanShardSect.appendChild(mobileTalismanShardHead)
  mobileTalismanShardSect.appendChild(mobileTalismanShardContainers)
  talismansDiv.appendChild(mobileTalismanShardSect)
}

// There is no rarity display info on mobile (yet?)
export const generateMobileMainTalismansHTML = () => {
  const talismansDiv = DOMCacheGetOrSet('runeContainer2')
  const mobileMainTalismans = document.createElement('div')
  mobileMainTalismans.id = 'mobileMainTalismansDiv'
  mobileMainTalismans.className = 'mobileMainTalismans'

  // Create top with automation toggle.
  const mobileMainTalismansHead = document.createElement('div')
  mobileMainTalismansHead.className = 'mobileMainTalismansHead'
  const toggleAutoFortify = document.createElement('button')
  toggleAutoFortify.id = 'toggleautofortify'
  toggleAutoFortify.addEventListener('click', () => toggleautofortify())
  mobileMainTalismansHead.appendChild(toggleAutoFortify)

  mobileMainTalismans.appendChild(mobileMainTalismansHead)

  const mobileMainTalismansBody = document.createElement('div')
  mobileMainTalismansBody.id = 'mobileMainTalismansBody'

  // Talismans with info + buy buttons (3)
  for (const key of talismanKeys) {
    // Top Row, similar to how it's done on runes...
    const talisman = document.createElement('div')
    talisman.className = 'mobileTalismanContainer'
    talisman.id = `${key}TalismanContainer`
    talisman.setAttribute('role', 'group')
    talisman.setAttribute('aria-labelledby', `${key}Talisman`)
    talisman.style.border = '2px solid var(--white-color)'
    talisman.style.borderRadius = '8px'
    talisman.style.margin = '2px'

    const topRow = document.createElement('div')
    topRow.classList.add('runeIconAndName')

    const talismansIcon = document.createElement('img')
    talismansIcon.id = `${key}Talisman`
    talismansIcon.setAttribute('i18n', `runes.talismans.${key}.name`)
    talismansIcon.src = `Pictures/Talismans/${key.charAt(0).toUpperCase() + key.slice(1)}.png`
    talismansIcon.width = 32
    talismansIcon.height = 32
    talismansIcon.loading = 'lazy'
    topRow.appendChild(talismansIcon)

    const talismansName = document.createElement('span')
    talismansName.className = 'talismanName'
    talismansName.setAttribute('i18n', `runes.talismans.${key}.name`)
    talismansName.textContent = i18next.t(`runes.talismans.${key}.name`)
    topRow.appendChild(talismansName)

    talisman.appendChild(topRow)

    const talismanInfoSection = document.createElement('div')
    talismanInfoSection.className = 'mobileTalismanInfoSection'

    // Need to display level / maxlevel, rarity, runeBonuses...
    const talismanLevelText = document.createElement('p')
    talismanLevelText.id = `${key}TalismanLevel`
    talismanLevelText.textContent = 'Level 0/30'

    const talismanRarityText = document.createElement('p')
    talismanRarityText.id = `${key}TalismanRarity`
    talismanRarityText.textContent = 'Current Rarity: Common'

    const talismanUpgradeRarityText = document.createElement('p')
    talismanUpgradeRarityText.id = `${key}TalismanUpgradeRarity`
    talismanUpgradeRarityText.textContent = 'Next Rarity in 0 Levels'

    talismanInfoSection.appendChild(talismanLevelText)
    talismanInfoSection.appendChild(talismanRarityText)
    talismanInfoSection.appendChild(talismanUpgradeRarityText)

    const talismanInscriptionText = document.createElement('p')
    talismanInscriptionText.id = `${key}TalismanInscription`
    talismanInscriptionText.textContent = 'Inscription Bonus: None'

    const talismanSignatureText = document.createElement('p')
    talismanSignatureText.id = `${key}TalismanSignature`
    talismanSignatureText.textContent = 'Signature Bonus: None'

    talismanInfoSection.appendChild(talismanInscriptionText)
    talismanInfoSection.appendChild(talismanSignatureText)

    // Rune Bonuses, a bunch of runes + icon stuff
    const runeBonusesSection = document.createElement('div')
    runeBonusesSection.className = 'mobileTalismanRuneBonusesSection'
    runeBonusesSection.id = `${key}RuneBonuses`

    const runebonusTitleText = document.createElement('p')
    runebonusTitleText.textContent = i18next.t('runes.talismans.mobile.freeRuneLevels')
    runebonusTitleText.style.color = 'var(--orange-color)'
    runeBonusesSection.appendChild(runebonusTitleText)

    const runeBonusesContainer = document.createElement('div')
    runeBonusesContainer.className = 'mobileTalismanRuneBonusesContainer'

    for (const rune of allRuneTypes) {
      if (talismans[key].talismanBaseCoefficient[rune] > 0) {
        const runeKey = runes[rune].key
        const runeDiv = document.createElement('div')
        runeDiv.className = 'runeIconAndNameSmall'

        const runeIcon = document.createElement('img')
        runeIcon.src = `Pictures/Runes/${runeKey.charAt(0).toUpperCase() + runeKey.slice(1)}.png`
        runeIcon.alt = `${runeKey} Rune`
        runeIcon.width = 24
        runeIcon.height = 24
        runeIcon.loading = 'lazy'
        runeDiv.appendChild(runeIcon)

        const runeBonus = document.createElement('p')
        runeBonus.id = `${key}${runeKey}RuneBonus`
        runeBonus.textContent = `${talismans[key].talismanBaseCoefficient[rune]}`
        runeBonus.style.color = runes[rune].runeHTMLStyle.nameColor
        runeDiv.appendChild(runeBonus)

        runeBonusesContainer.appendChild(runeDiv)
      }
    }

    runeBonusesSection.appendChild(runeBonusesContainer)
    talismanInfoSection.appendChild(runeBonusesSection)
    talisman.appendChild(talismanInfoSection)

    // Cost section
    const costSection = document.createElement('div')
    costSection.className = 'mobileTalismanCostSection'

    const costTitleText = document.createElement('p')
    costTitleText.textContent = i18next.t('runes.talismans.mobile.nextLevelCost')
    costTitleText.style.color = 'var(--orchid-color)'
    costSection.appendChild(costTitleText)

    const costContainer = document.createElement('div')
    costContainer.className = 'mobileTalismanCostContainer'

    for (const item of talismanCraftItems) {
      const costDiv = document.createElement('div')
      costDiv.className = 'runeIconAndNameSmall'

      const icon = document.createElement('img')
      icon.className = 'mobileTalismanCostIcon'
      icon.src = `Pictures/Default/${talismanResourceData[item].iconName}.png`
      icon.setAttribute('i18n', `general.resources.${talismanResourceData[item].i18n}`)
      icon.title = i18next.t(`general.resources.${talismanResourceData[item].i18n}`)
      icon.loading = 'lazy'
      icon.width = 24
      icon.height = 24
      costDiv.appendChild(icon)

      const costText = document.createElement('p')
      costText.id = `mobile${key}Cost${item}Talisman`
      costText.textContent = '0'
      costDiv.appendChild(costText)

      costContainer.appendChild(costDiv)
    }

    costSection.appendChild(costContainer)
    talisman.appendChild(costSection)

    // Buy buttons
    const buyButtonsSection = document.createElement('div')
    buyButtonsSection.className = 'mobileTalismanBuyButtonsSection'

    const fortifyButton = document.createElement('button')
    fortifyButton.className = 'talismanBtn'
    fortifyButton.id = `level${key}Once`
    fortifyButton.style.color = 'var(--silver-color)'
    fortifyButton.style.border = '2px solid var(--white-color)'
    fortifyButton.setAttribute('i18n', 'runes.talismans.fortify')
    fortifyButton.textContent = i18next.t('runes.talismans.fortify')
    fortifyButton.addEventListener(
      'click',
      () => buyTalismanLevel(key)
    )

    buyButtonsSection.appendChild(fortifyButton)

    const enhanceButton = document.createElement('button')
    enhanceButton.className = 'talismanBtn'
    enhanceButton.id = `level${key}ToRarityIncrease`
    enhanceButton.style.color = 'var(--gold-color)'
    enhanceButton.style.border = '2px solid var(--orangered-color)'
    enhanceButton.setAttribute('i18n', 'runes.talismans.enhance')
    enhanceButton.textContent = i18next.t('runes.talismans.enhance')
    enhanceButton.addEventListener(
      'click',
      () => buyTalismanLevelToRarityIncrease(key)
    )
    buyButtonsSection.appendChild(enhanceButton)

    const respecButton = document.createElement('button')
    respecButton.className = 'talismanBtn'
    respecButton.id = `level${key}ToMax`
    respecButton.style.color = 'var(--plum-color)'
    respecButton.style.border = '2px solid var(--white-color)'
    respecButton.setAttribute('i18n', 'runes.talismans.respec')
    respecButton.textContent = i18next.t('runes.talismans.respec')
    respecButton.addEventListener(
      'click',
      () => buyTalismanLevelToMax(key)
    )
    buyButtonsSection.appendChild(respecButton)

    talisman.appendChild(buyButtonsSection)
    mobileMainTalismansBody.appendChild(talisman)
  }

  mobileMainTalismans.appendChild(mobileMainTalismansBody)
  talismansDiv.appendChild(mobileMainTalismans)
}

export const generateTalismansHTML = memoize(() => {
  if (isMobile) {
    generateMobileTopTalismansHTML()
    generateMobileMainTalismansHTML()
  } else {
    generateWebLeftTalismanHTML()
    generateWebCenterTalismansHTML()
    generateWebRightTalismansHTML()
  }
})

const getTalismanResourceInfo = (
  type: TalismanCraftItems,
  obtainiumBudget: Decimal,
  offeringBudget: Decimal
) => {
  const obtainiumCost = talismanResourceData[type].cost.obtainium
  const offeringCost = talismanResourceData[type].cost.offerings

  const maxBuyObtainium = Decimal.max(
    1,
    Decimal.floor(obtainiumBudget.div(obtainiumCost))
  )
  const maxBuyOffering = Decimal.max(
    1,
    Decimal.floor(offeringBudget.div(offeringCost))
  )

  const amountToBuy = Decimal.max(
    1,
    Decimal.floor(Decimal.min(maxBuyObtainium, maxBuyOffering))
  )
  const canBuy = player.obtainium.gte(obtainiumCost) && player.offerings.gte(offeringCost)
  return {
    canBuy, // Boolean, if false will not buy any fragments
    buyAmount: amountToBuy, // Integer, will buy as specified above.
    obtainiumCost: amountToBuy.times(obtainiumCost), // Integer, cost in obtainium to buy (buyAmount) resource
    offeringCost: amountToBuy.times(offeringCost) // Integer, cost in offerings to buy (buyAmount) resource
  }
}

export const updateTalismanCostDisplay = (
  type: TalismanCraftItems | null,
  obtainiumBudget: Decimal,
  offeringBudget: Decimal
) => {
  const el = DOMCacheGetOrSet('talismanFragmentCost')
  if (type) {
    const talismanCostInfo = getTalismanResourceInfo(type, obtainiumBudget, offeringBudget)
    const talismanShardName = i18next.t(`runes.talismans.shards.${type}`)

    el.textContent = i18next.t('runes.talismans.costToBuy', {
      name: talismanShardName,
      buyAmount: format(talismanCostInfo.buyAmount),
      obtainium: format(talismanCostInfo.obtainiumCost),
      offerings: format(talismanCostInfo.offeringCost)
    })
  } else {
    // Buy All
    el.textContent = i18next.t('runes.talismans.clickBuyEveryType')
  }
}

export const toggleTalismanBuy = (i = player.buyTalismanShardPercent) => {
  DOMCacheGetOrSet('talismanTen').style.backgroundColor = ''
  DOMCacheGetOrSet('talismanTen').setAttribute('aria-pressed', 'false')
  DOMCacheGetOrSet('talismanTwentyFive').style.backgroundColor = ''
  DOMCacheGetOrSet('talismanTwentyFive').setAttribute('aria-pressed', 'false')
  DOMCacheGetOrSet('talismanFifty').style.backgroundColor = ''
  DOMCacheGetOrSet('talismanFifty').setAttribute('aria-pressed', 'false')
  DOMCacheGetOrSet('talismanHundred').style.backgroundColor = ''
  DOMCacheGetOrSet('talismanHundred').setAttribute('aria-pressed', 'false')
  player.buyTalismanShardPercent = i
  let x = 'Ten'
  if (i === 25) {
    x = 'TwentyFive'
  }
  if (i === 50) {
    x = 'Fifty'
  }
  if (i === 100) {
    x = 'Hundred'
  }

  DOMCacheGetOrSet(`talisman${x}`).style.backgroundColor = 'var(--green-background-color)'
  DOMCacheGetOrSet(`talisman${x}`).setAttribute('aria-pressed', 'true')
}

export const updateTalismanInventory = () => {
  for (const item of talismanCraftItems) {
    const spanId = talismanResourceData[item].spanId
    const playerKey = talismanResourceData[item].playerKey
    const inventory = DOMCacheGetOrSet(spanId)
    const formattedValue = format(player[playerKey] as Decimal)
    if (inventory.textContent !== formattedValue) {
      inventory.textContent = formattedValue
    }
  }
}

export const updateMobileTalismanInventoryPurchaseInfo = (type: TalismanCraftItems) => {
  const talismanCostInfo = getTalismanResourceInfo(type, player.obtainium, player.offerings)
  DOMCacheGetOrSet(`mobileTalismanToBuyQuantity${type}`).textContent = i18next.t('general.buyCustom', {
    amount: format(talismanCostInfo.buyAmount, 0, false)
  })
  DOMCacheGetOrSet(`mobileTalismanToBuyCostOffering${type}`).textContent = format(
    talismanCostInfo.offeringCost,
    0,
    false
  )
  DOMCacheGetOrSet(`mobileTalismanToBuyCostObtainium${type}`).textContent = format(
    talismanCostInfo.obtainiumCost,
    0,
    false
  )
}

export const buyAllTalismanResources = () => {
  const numElms = talismanCraftItems.length
  // Get the budget for each of the resources in the talismanResourceCosts object
  const obtainiumBudget = player.obtainium.times(player.buyTalismanShardPercent / 100).div(numElms)
  const offeringBudget = player.offerings.times(player.buyTalismanShardPercent / 100).div(numElms)
  for (const item of talismanCraftItems) {
    buyTalismanResources(item, obtainiumBudget, offeringBudget, false)
  }

  if (G.currentTab === Tabs.Runes && getActiveSubTab() === 1) {
    updateTalismanInventory()
  }
}

export const buyTalismanResources = (
  type: TalismanCraftItems,
  obtainiumBudget: Decimal,
  offeringBudget: Decimal,
  refreshVisuals = true
) => {
  const talismanResourcesData = getTalismanResourceInfo(type, obtainiumBudget, offeringBudget)

  if (talismanResourcesData.canBuy) {
    if (type === 'shard') {
      player.talismanShards = player.talismanShards.add(talismanResourcesData.buyAmount)
      player.stats.talismanShardsThisAscension = player.stats.talismanShardsThisAscension.add(
        talismanResourcesData.buyAmount
      )
    } else {
      player[`${type}s` as const] = player[`${type}s` as const].add(talismanResourcesData.buyAmount)
    }
    if (type === 'mythicalFragment' && player.mythicalFragments.gte(G.d1e25)) {
      awardUngroupedAchievement(UngroupedAchievement.SeeingRed)
    }

    player.obtainium = player.obtainium.sub(talismanResourcesData.obtainiumCost)
    player.offerings = player.offerings.sub(talismanResourcesData.offeringCost)

    // When dealing with high values, calculations can be very slightly off due to floating point precision
    // and result in buying slightly (usually 1) more than the player can actually afford.
    // This results in negative obtainium or offerings with further calcs somehow resulting in NaN/undefined.
    // Instead of trying to work around floating point limits, just make sure nothing breaks as a result.
    // The calculation being done overall is similar to the following calculation:
    // 2.9992198253874083e47 - (Math.floor(2.9992198253874083e47 / 1e20) * 1e20)
    // which, for most values, returns 0, but values like this example will return a negative number instead.
    const zero = new Decimal()
    if (player.obtainium.lt(zero)) {
      player.obtainium = zero
    }
    if (player.offerings.lt(zero)) {
      player.offerings = new Decimal()
    }
  }
  if (refreshVisuals) {
    if (isMobile) {
      updateMobileTalismanInventoryPurchaseInfo(type)
    } else {
      updateTalismanCostDisplay(type, obtainiumBudget, offeringBudget)
    }
    updateTalismanInventory()
  }
}
