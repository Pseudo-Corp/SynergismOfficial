import Decimal from 'break_infinity.js'
import { AchievementGroup, awardAchievementGroup } from './Achievements'
import {
  buildingConstructionSoftcap,
  calculateAccelMultConstructionEffect,
  calculateBuildingConstruction
} from './Calculate'
import { cubes } from './CubeExperimental'
import { getRuneBlessingEffect } from './RuneBlessings'
import { getRuneEffects, RuneType } from './Runes'
import { getShopUpgradeEffects } from './Shop'
import { player } from './Synergism'
import type { BuildingBuyAmount, OneToFive, Player, ZeroToFour } from './types/Synergism'
import { crystalupgradedescriptions, upgradeRequirements, upgradeupdate } from './Upgrades'
import { smallestInc } from './Utility'
import { Globals as G, Upgrade } from './Variables'

export enum CoinBuilding {
  Workers = 0,
  Investments = 1,
  Printers = 2,
  CoinMints = 3,
  Alchemies = 4
}

export enum DiamondBuilding {
  Refineries = 0,
  CoalPlants = 1,
  CoalRigs = 2,
  Pickaxes = 3,
  PandorasBoxes = 4
}

export enum MythosBuilding {
  Augments = 0,
  Enchantments = 1,
  Wizards = 2,
  Oracles = 3,
  Grandmasters = 4
}

export enum ParticleBuilding {
  Protons = 0,
  Elements = 1,
  Pulsars = 2,
  Quasars = 3,
  GalacticNuclei = 4
}

const producerData = {
  coin: {
    name: 'Coin',
    currency: 'coins',
    production: 'coin',
    costs: [100, 1000, 2e4, 4e5, 8e6],
    growth: [1, 2, 3, 4, 5]
  },
  diamond: {
    name: 'Diamonds',
    currency: 'prestigePoints',
    production: 'crystal',
    costs: [100, 1e5, 1e15, 1e40, 1e100],
    growth: [1, 3, 6, 10, 15]
  },
  mythos: {
    name: 'Mythos',
    currency: 'transcendPoints',
    production: 'mythos',
    costs: [1, 1e2, 1e4, 1e8, 1e16],
    growth: [1, 3, 6, 10, 15]
  },
  particle: {
    name: 'Particles',
    currency: 'reincarnationPoints',
    production: 'particle',
    costs: [1, 1e2, 1e4, 1e8, 1e16],
    growth: [1, 1, 1, 1, 1]
  }
} as const

const accelMultData = {
  accelerator: {
    cost: 500,
    growth: 4,
    threshold: 125,
    c4effect: 5,
    challenge4Threshold: 25,
    cubicThreshold: 10000,
    cubicDelay: 1.32e6
  },
  multiplier: {
    cost: 10000,
    growth: 10,
    threshold: 75,
    c4effect: 2,
    challenge4Threshold: 15,
    cubicThreshold: 10000,
    cubicDelay: 2.2e6
  }
} as const

const softcap = 1e15

const linSum = (n: number) => n * (n + 1) / 2

export type BuildingType = keyof typeof producerData | keyof typeof accelMultData | 'acceleratorBoost'
export type ScalingBuildingType = keyof typeof producerData

const challenge8GrowthPower = 2
const challenge8AccelMultThreshold = 1
const acceleratorBoostCost = 1000
const acceleratorBoostLinearExponent = 9.5
const acceleratorBoostThreshold = 1000
const affordabilityTolerance = 1 + 1e-9

interface CostCurve {
  growth: number
  log10Growth: number
  scale: Decimal
  exponentBetween: (from: number, to: number) => number
  countForExponent: (exponent: number) => number
}

const isScalingBuilding = (type: BuildingType): type is ScalingBuildingType =>
  type === 'coin' || type === 'diamond' || type === 'mythos' || type === 'particle'

interface QuadraticCurveConstants {
  growth: number
  log10Growth: number
  scale: Decimal
}

class QuadraticCostCurve implements CostCurve {
  readonly growth: number
  readonly log10Growth: number
  readonly scale: Decimal
  readonly threshold: number

  constructor ({ growth, log10Growth, scale }: QuadraticCurveConstants, threshold: number) {
    this.growth = growth
    this.log10Growth = log10Growth
    this.scale = scale
    this.threshold = threshold
  }

  exponentBetween (from: number, to: number) {
    const threshold = this.threshold
    const start = Math.max(from, threshold)
    return to - from + (start < to ? (Math.pow(to - threshold, 2) - Math.pow(start - threshold, 2)) / threshold : 0)
  }

  countForExponent (exponent: number) {
    const threshold = this.threshold
    return exponent <= threshold
      ? exponent
      : (threshold + Math.sqrt(4 * threshold * exponent - 3 * Math.pow(threshold, 2))) / 2
  }
}

const softcapExponentBetween = (slope: number, cap: number, from: number, to: number) =>
  slope * cap / 8 * Math.pow(from / cap, 8) * Math.expm1(8 * Math.log1p((to - from) / from))

const softcapCountForExponent = (slope: number, cap: number, capExponent: number, exponent: number) =>
  cap * Math.pow(1 + 8 * (exponent - capExponent) / (slope * cap), 1 / 8)

interface CubicScaling {
  threshold: number
  delay: number
}

const cubicExponentBetween = (cubic: CubicScaling, from: number, to: number) => {
  const start = Math.max(from - cubic.threshold, 0)
  const end = Math.max(to - cubic.threshold, 0)
  return (end - start) * (end * end + end * start + start * start) / (3 * cubic.delay)
}

const cubicSlope = (cubic: CubicScaling, count: number) =>
  Math.pow(Math.max(count - cubic.threshold, 0), 2) / cubic.delay

const cubicCountUpperBound = (cubic: CubicScaling, exponent: number, thresholdExponent: number) =>
  cubic.threshold + Math.cbrt(3 * cubic.delay * (exponent - thresholdExponent))

const refineCountForExponent = (
  upperBound: number,
  exponent: number,
  exponentAt: (count: number) => number,
  slopeAt: (count: number) => number
) => {
  let count = upperBound
  for (let i = 0; i < 64; i++) {
    const step = (exponentAt(count) - exponent) / slopeAt(count)
    if (step <= count * Number.EPSILON) {
      break
    }
    count -= step
  }
  return count
}

const createAccelMultCostCurve = (
  cost: number,
  growth: number,
  threshold: number,
  cubic: CubicScaling
): CostCurve => {
  const cap = Math.max(softcap, threshold)
  const uncappedExponentBetween = (from: number, to: number) => {
    let exponent = cubicExponentBetween(cubic, from, to)
    let start = from
    if (start < threshold) {
      const end = Math.min(to, threshold)
      exponent += end - start
      start = end
    }
    if (start < to) {
      exponent += (to - start) * (1 + (to + start - 2 * threshold) / threshold)
    }
    return exponent
  }
  const uncappedExponent = (count: number) => uncappedExponentBetween(0, count)
  const uncappedSlope = (count: number) =>
    (count < threshold ? 1 : 1 + 2 * (count - threshold) / threshold) + cubicSlope(cubic, count)
  const capExponent = uncappedExponent(cap)
  const capSlope = uncappedSlope(cap)

  return {
    growth,
    log10Growth: Math.log10(growth),
    scale: Decimal.fromNumber(cost / (growth - 1)),
    exponentBetween: (from, to) => {
      const end = Math.min(to, cap)
      let exponent = from < end ? uncappedExponentBetween(from, end) : 0
      const start = Math.max(from, cap)
      if (start < to) {
        exponent += softcapExponentBetween(capSlope, cap, start, to)
      }
      return exponent
    },
    countForExponent: (exponent) => {
      if (exponent > capExponent) {
        return softcapCountForExponent(capSlope, cap, capExponent, exponent)
      }
      const count = exponent <= threshold
        ? exponent
        : (threshold + Math.sqrt(4 * threshold * exponent - 3 * Math.pow(threshold, 2))) / 2
      if (count <= cubic.threshold) {
        return count
      }
      return refineCountForExponent(
        Math.min(count, cubicCountUpperBound(cubic, exponent, uncappedExponent(cubic.threshold))),
        exponent,
        uncappedExponent,
        uncappedSlope
      )
    }
  }
}

const createAcceleratorBoostCostCurve = (delay: number): CostCurve => {
  const cubic = { threshold: acceleratorBoostThreshold * delay, delay }
  const quadraticExponentBetween = (from: number, to: number) =>
    (to - from) * (acceleratorBoostLinearExponent + (to + from) / 2)
  const uncappedExponentBetween = (from: number, to: number) =>
    quadraticExponentBetween(from, to) + cubicExponentBetween(cubic, from, to)
  const uncappedExponent = (count: number) => uncappedExponentBetween(0, count)
  const uncappedSlope = (count: number) => acceleratorBoostLinearExponent + count + cubicSlope(cubic, count)
  const capExponent = uncappedExponent(softcap)
  const capSlope = uncappedSlope(softcap)

  return {
    growth: 10,
    log10Growth: 1,
    scale: Decimal.fromNumber(acceleratorBoostCost / (Math.pow(10, uncappedExponent(1)) - 1)),
    exponentBetween: (from, to) => {
      const end = Math.min(to, softcap)
      let exponent = from < end ? uncappedExponentBetween(from, end) : 0
      const start = Math.max(from, softcap)
      if (start < to) {
        exponent += softcapExponentBetween(capSlope, softcap, start, to)
      }
      return exponent
    },
    countForExponent: (exponent) => {
      if (exponent > capExponent) {
        return softcapCountForExponent(capSlope, softcap, capExponent, exponent)
      }
      const count = Math.sqrt(Math.pow(acceleratorBoostLinearExponent, 2) + 2 * exponent)
        - acceleratorBoostLinearExponent
      if (count <= cubic.threshold) {
        return count
      }
      return refineCountForExponent(
        Math.min(count, cubicCountUpperBound(cubic, exponent, quadraticExponentBetween(0, cubic.threshold))),
        exponent,
        uncappedExponent,
        uncappedSlope
      )
    }
  }
}

const getBuildingScalingThreshold = (type: ScalingBuildingType) =>
  calculateBuildingConstruction(type) * buildingConstructionSoftcap[type]

const getAccelMultScaling = (type: keyof typeof accelMultData) => {
  const data = accelMultData[type]
  const construction = calculateAccelMultConstructionEffect(type)
  const delay = 1 + data.c4effect * player.challengecompletions[4] / data.threshold
  if (player.currentChallenge.reincarnation === 8) {
    return { threshold: challenge8AccelMultThreshold * construction, delay: 1 }
  }
  if (player.currentChallenge.transcension === 4) {
    return { threshold: data.challenge4Threshold * construction, delay: 1 }
  }
  return { threshold: data.threshold * delay * construction, delay }
}

const getAcceleratorBoostDelay = () =>
  getRuneBlessingEffect(RuneType.Thrift).accelBoostCostDelay
  * calculateAccelMultConstructionEffect('acceleratorBoost')

export const getAccelMultScalingThreshold = (type: keyof typeof accelMultData | 'acceleratorBoost') =>
  type === 'acceleratorBoost'
    ? acceleratorBoostThreshold * getAcceleratorBoostDelay()
    : getAccelMultScaling(type).threshold

const createQuadraticCurveConstants = (type: ScalingBuildingType, growthPower: number) =>
  producerData[type].costs.map((cost, index) => {
    const growth = Math.pow(1.25, producerData[type].growth[index] * growthPower)
    return { growth, log10Growth: Math.log10(growth), scale: Decimal.fromNumber(cost / (growth - 1)) }
  })

const quadraticCurveConstants = {
  coin: createQuadraticCurveConstants('coin', 1),
  diamond: createQuadraticCurveConstants('diamond', 1),
  mythos: createQuadraticCurveConstants('mythos', 1),
  particle: createQuadraticCurveConstants('particle', 1)
}

const challenge8QuadraticCurveConstants = {
  coin: createQuadraticCurveConstants('coin', challenge8GrowthPower),
  diamond: createQuadraticCurveConstants('diamond', challenge8GrowthPower),
  mythos: createQuadraticCurveConstants('mythos', challenge8GrowthPower),
  particle: quadraticCurveConstants.particle
}

const getBuildingCostCurve = (type: ScalingBuildingType, index: ZeroToFour): CostCurve => {
  const constants = player.currentChallenge.reincarnation === 8
    ? challenge8QuadraticCurveConstants
    : quadraticCurveConstants
  return new QuadraticCostCurve(constants[type][index], getBuildingScalingThreshold(type))
}

const getAccelMultCostCurve = (type: keyof typeof accelMultData): CostCurve => {
  const data = accelMultData[type]
  const { threshold, delay } = getAccelMultScaling(type)
  const growthPower = player.currentChallenge.reincarnation === 8 ? challenge8GrowthPower : 1
  return createAccelMultCostCurve(data.cost, Math.pow(data.growth, growthPower), threshold, {
    threshold: data.cubicThreshold * delay,
    delay: data.cubicDelay * delay
  })
}

const getCostCurve = (type: BuildingType, index: ZeroToFour): CostCurve => {
  switch (type) {
    case 'accelerator':
    case 'multiplier':
      return getAccelMultCostCurve(type)
    case 'acceleratorBoost':
      return createAcceleratorBoostCostCurve(getAcceleratorBoostDelay())
  }
  return getBuildingCostCurve(type, index)
}

const costBetween = (curve: CostCurve, from: number, to: number): Decimal => {
  if (to <= from) {
    return new Decimal()
  }
  const exponent = curve.exponentBetween(from, to)
  const increase = curve.log10Growth * exponent < 300
    ? Decimal.fromNumber(Math.expm1(curve.log10Growth * exponent * Math.LN10))
    : Decimal.pow(curve.growth, exponent)
  if (from === 0) {
    return curve.scale.times(increase)
  }
  return curve.scale.times(Decimal.pow(curve.growth, curve.exponentBetween(0, from))).times(increase)
}

const maxAffordable = (curve: CostCurve, budget: Decimal) => {
  const limit = budget.times(affordabilityTolerance)
  const ratio = budget.div(curve.scale)
  const exponent = ratio.lt(G.d1e300)
    ? Math.log1p(ratio.toNumber()) / Math.log(curve.growth)
    : ratio.add(1).log10() / curve.log10Growth
  let count = Math.min(Number.MAX_VALUE, Math.max(0, Math.floor(curve.countForExponent(exponent))))
  while (count > 0 && costBetween(curve, 0, count).gt(limit)) {
    count -= smallestInc(count)
  }
  while (
    count + smallestInc(count) <= Number.MAX_SAFE_INTEGER
    && costBetween(curve, 0, count + smallestInc(count)).lte(limit)
  ) {
    count += smallestInc(count)
  }
  return count
}

const curveBuildings: readonly { type: BuildingType; index: ZeroToFour }[] = [
  ...(['coin', 'diamond', 'mythos', 'particle'] as const).flatMap((type) =>
    ([0, 1, 2, 3, 4] as const).map((index) => ({ type, index }))
  ),
  { type: 'accelerator', index: 0 },
  { type: 'multiplier', index: 0 },
  { type: 'acceleratorBoost', index: 0 }
]

const scalingBuildingGeneratedKeys = {
  coin: [
    'firstGeneratedCoin',
    'secondGeneratedCoin',
    'thirdGeneratedCoin',
    'fourthGeneratedCoin',
    'fifthGeneratedCoin'
  ],
  diamond: [
    'firstGeneratedDiamonds',
    'secondGeneratedDiamonds',
    'thirdGeneratedDiamonds',
    'fourthGeneratedDiamonds',
    'fifthGeneratedDiamonds'
  ],
  mythos: [
    'firstGeneratedMythos',
    'secondGeneratedMythos',
    'thirdGeneratedMythos',
    'fourthGeneratedMythos',
    'fifthGeneratedMythos'
  ],
  particle: [
    'firstGeneratedParticles',
    'secondGeneratedParticles',
    'thirdGeneratedParticles',
    'fourthGeneratedParticles',
    'fifthGeneratedParticles'
  ]
} as const

const getBuildingOwned = (type: BuildingType, index: ZeroToFour) =>
  isScalingBuilding(type) ? player[`${type}Buildings` as const][index] : player[`${type}s` as const]

const setBuildingOwned = (type: BuildingType, index: ZeroToFour, owned: number) => {
  if (isScalingBuilding(type)) {
    player[`${type}Buildings` as const][index] = owned
  } else {
    player[`${type}s` as const] = owned
  }
}

export const getBuildingGeneratedKey = (type: ScalingBuildingType, index: ZeroToFour) =>
  scalingBuildingGeneratedKeys[type][index]

export const getBuildingCost = (type: BuildingType, index: ZeroToFour = 0) => {
  const owned = getBuildingOwned(type, index)
  return costBetween(getCostCurve(type, index), owned, owned + smallestInc(owned)).div(affordabilityTolerance)
}

export const grantBuildings = (type: BuildingType, index: ZeroToFour, count: number) => {
  setBuildingOwned(type, index, Math.max(getBuildingOwned(type, index), count))
}

const getLegacyBuildingKeys = (type: BuildingType, index: ZeroToFour) =>
  isScalingBuilding(type)
    ? {
      owned: `${G.ordinals[index]}Owned${producerData[type].name}` as const,
      paid: `${G.ordinals[index]}Paid${producerData[type].name}` as const
    }
    : { owned: `${type}Bought` as const, paid: `${type}Paid` as const }

type LegacyBuildingKeys = ReturnType<typeof getLegacyBuildingKeys>

type LegacyBuildingData =
  & { [K in LegacyBuildingKeys['paid']]?: Decimal }
  & { [K in LegacyBuildingKeys['owned']]?: number }

export const convertLegacyBuildings = () => {
  const legacy = player as Player & LegacyBuildingData
  for (const { type, index } of curveBuildings) {
    const keys = getLegacyBuildingKeys(type, index)
    const paid = legacy[keys.paid]
    const owned = legacy[keys.owned]
    if (paid !== undefined) {
      setBuildingOwned(type, index, maxAffordable(getCostCurve(type, index), paid))
    } else if (owned !== undefined) {
      setBuildingOwned(type, index, owned)
    }
    Reflect.deleteProperty(player, keys.paid)
    Reflect.deleteProperty(player, keys.owned)
  }
}

const getCurveBuildingKeys = (type: BuildingType) => {
  if (isScalingBuilding(type)) {
    const { currency, production } = producerData[type]
    return { currency, amount: player[`${production}buyamount` as const] }
  }
  return {
    currency: type === 'acceleratorBoost' ? 'prestigePoints' as const : 'coins' as const,
    amount: player.coinbuyamount
  }
}

const buyCurveBuilding = (type: BuildingType, amount: BuildingBuyAmount | undefined, index: ZeroToFour) => {
  const keys = getCurveBuildingKeys(type)
  const curve = getCostCurve(type, index)
  const owned = getBuildingOwned(type, index)
  const buyAmount = amount ?? keys.amount
  const ownedCost = costBetween(curve, 0, owned)

  let buyTo = maxAffordable(curve, ownedCost.add(player[keys.currency]))
  if (buyAmount !== 'max') {
    buyTo = Math.min(buyTo, owned + buyAmount)
  }
  if (buyTo <= owned) {
    return false
  }

  if (!getShopUpgradeEffects('shopMindPalace', 'freeBuildings')) {
    player[keys.currency] = player[keys.currency].sub(costBetween(curve, 0, buyTo).sub(ownedCost).max(0)).max(0)
  }
  setBuildingOwned(type, index, buyTo)
  return true
}

export const buyBuilding = (
  type: BuildingType,
  amount?: BuildingBuyAmount,
  index: ZeroToFour = 0
) => {
  if (!buyCurveBuilding(type, amount, index)) {
    return
  }

  if (type === 'accelerator' || type === 'multiplier') {
    player[`prestigeno${type}` as const] = false
    player[`transcendno${type}` as const] = false
    player[`reincarnateno${type}` as const] = false
    awardAchievementGroup(type === 'accelerator' ? AchievementGroup.Accelerators : AchievementGroup.Multipliers)
  } else if (type === 'acceleratorBoost') {
    player.transcendnoaccelerator = false
    player.reincarnatenoaccelerator = false
    awardAchievementGroup(AchievementGroup.AcceleratorBoosts)
  }
}

export const buyUpgrades = (type: Upgrade, pos: number, state?: boolean) => {
  if (!upgradeRequirements[pos]()) {
    return
  }

  const currency = type
  let sub: Decimal
  if (player.upgrades[pos] === 0 && player[currency].gte(sub = Decimal.pow(10, G.upgradeCosts[pos]))) {
    player[currency] = player[currency].sub(sub)
    player.upgrades[pos] = 1
    upgradeupdate(pos, state)
  }

  if (type === Upgrade.transcend) {
    player.reincarnatenocoinprestigeortranscendupgrades = false
    player.reincarnatenocoinprestigetranscendorgeneratorupgrades = false
  }
  if (type === Upgrade.prestige) {
    player.transcendnocoinorprestigeupgrades = false
    player.reincarnatenocoinorprestigeupgrades = false
    player.reincarnatenocoinprestigeortranscendupgrades = false
    player.reincarnatenocoinprestigetranscendorgeneratorupgrades = false
  }
  if (type === Upgrade.coin) {
    player.prestigenocoinupgrades = false
    player.transcendnocoinupgrades = false
    player.transcendnocoinorprestigeupgrades = false
    player.reincarnatenocoinupgrades = false
    player.reincarnatenocoinorprestigeupgrades = false
    player.reincarnatenocoinprestigeortranscendupgrades = false
    player.reincarnatenocoinprestigetranscendorgeneratorupgrades = false
  }
}

const calculateCrystalBuy = (i: number) => {
  const u = i - 1
  const exponent = Decimal.log(player.prestigeShards.add(1), 10)
  const exponentCostReduction = getRuneEffects(RuneType.Prism, 'costDivisorLog10')
  const toBuy = Math.floor(
    Math.pow(
      Math.max(
        0,
        2 * (exponent + exponentCostReduction - G.crystalUpgradesCost[u]) / G.crystalUpgradeCostIncrement[u] + 1 / 4
      ),
      1 / 2
    )
      + 1 / 2
  )
  return toBuy
}

export const buyCrystalUpgrades = (i: number, auto = false) => {
  const u = i - 1

  let c = 0
  if (player.upgrades[73] > 0.5 && player.currentChallenge.reincarnation !== 0) {
    c += 10
  }

  const costReduction = getRuneEffects(RuneType.Prism, 'costDivisorLog10')

  const toBuy = calculateCrystalBuy(i)

  if (toBuy + c > player.crystalUpgrades[u]) {
    player.crystalUpgrades[u] = 100 / 100 * (toBuy + c)
    /* Automation no longer spends Crystals. Late game players experience weird 'zeroing' of Crystals
       When they can afford Crystal Upgrades, due to precision issues. It is easier to just
       Not spend crystals before this becomes a significant issue. */
    if (toBuy > 0 && !auto) {
      player.prestigeShards = player.prestigeShards.sub(
        Decimal.pow(
          10,
          G.crystalUpgradesCost[u] - costReduction
            + G.crystalUpgradeCostIncrement[u] * (1 / 2 * Math.pow(toBuy - 1 / 2, 2) - 1 / 8)
        )
      )

      crystalupgradedescriptions(i)
      // This can sometimes just happen... yeah pretty bad!
      player.prestigeShards = player.prestigeShards.max(0)
    }
  }
}

export const boostAccelerator = (amount: BuildingBuyAmount = player.coinbuyamount) => {
  buyBuilding('acceleratorBoost', amount)
}

const tesseractBuildingCosts = [1, 10, 100, 1000, 10000] as const

// The nth tesseract building of tier i costs
//   tesseractBuildingCosts[i-1] * n^3.
// so the first n tesseract buildings of tier i costs
//   cost(n) = tesseractBuildingCosts[i-1] * (n * (n+1) / 2)^2
// in total. Use cost(owned+buyAmount) - cost(owned) to figure the cost of
// buying multiple buildings.

const getTesseractBuildingsCumulativeCost = (index: OneToFive, owned: number) =>
  tesseractBuildingCosts[index - 1] * Math.pow(linSum(owned), 2)

export const convertLegacyTesseractBuildingsPaid = (index: OneToFive, paid: number) => {
  let owned = Math.floor(
    -1 / 2 + 1 / 2 * Math.pow(1 + 8 * Math.pow(paid / tesseractBuildingCosts[index - 1], 1 / 2), 1 / 2)
  )
  if (getTesseractBuildingsCumulativeCost(index, owned + 1) <= paid) {
    owned++
  } else if (owned > 0 && getTesseractBuildingsCumulativeCost(index, owned) > paid) {
    owned--
  }
  return owned
}

export const getTesseractBuildingCost = (index: OneToFive) =>
  getShopUpgradeEffects('shopMindPalace', 'freeBuildings')
    ? getTesseractBuildingsCumulativeCost(index, player[`ascendBuilding${index}` as const].owned + 1)
    : tesseractBuildingCosts[index - 1] * Math.pow(player[`ascendBuilding${index}` as const].owned + 1, 3)

export type TesseractBuildings = [number | null, number | null, number | null, number | null, number | null]

const buyTessBuildingsToCheapestPrice = (
  ownedBuildings: TesseractBuildings,
  cheapestPrice: number
): [number, TesseractBuildings] => {
  const buyToBuildings = []
  let price = 0

  for (let i = 0; i < ownedBuildings.length; i++) {
    const currentlyOwned = ownedBuildings[i]
    if (currentlyOwned === null) {
      buyToBuildings.push(null)
      continue
    }
    // thisPrice >= cheapestPrice = tesseractBuildingCosts[i] * (buyTo+1)^3
    // buyTo = cuberoot(cheapestPrice / tesseractBuildingCosts[i]) - 1
    // If buyTo has a fractional part, we want to round UP so that this
    // price costs more than the cheapest price.
    // If buyTo doesn't have a fractional part, thisPrice = cheapestPrice.
    // It could be possible that cheapestPrice is less than the CURRENT
    // price of this building, so take the max of the number of buildings
    // we currently have.
    const buyTo = Math.max(
      currentlyOwned,
      Math.ceil(Math.pow(cheapestPrice / tesseractBuildingCosts[i], 1 / 3) - 1)
    )
    buyToBuildings.push(buyTo)
    price += tesseractBuildingCosts[i] * (Math.pow(linSum(buyTo), 2) - Math.pow(linSum(currentlyOwned), 2))
  }

  return [price, buyToBuildings as TesseractBuildings]
}

/**
 * Calculate the result of repeatedly buying the cheapest tesseract building,
 * given an initial list of owned buildings and a budget.
 *
 * This function is pure and does not rely on any global state other than
 * constants for ease of testing.
 *
 * For tests:
 * calculateInBudget([0, 0, 0, 0, 0], 100) = [3, 1, 0, 0, 0]
 * calculateInBudget([null, 0, 0, 0, 0], 100) = [null, 2, 0, 0, 0]
 * calculateInBudget([3, 1, 0, 0, 0], 64+80-1) = [4, 1, 0, 0, 0]
 * calculateInBudget([3, 1, 0, 0, 0], 64+80) = [4, 2, 0, 0, 0]
 * calculateInBudget([9, 100, 100, 0, 100], 1000) = [9, 100, 100, 1, 100]
 * calculateInBudget([9, 100, 100, 0, 100], 2000) = [10, 100, 100, 1, 100]
 *
 * and calculateInBudget([0, 0, 0, 0, 0], 1e46) should run in less than a
 * second.
 *
 * @param ownedBuildings The amount of buildings owned, or null if the building
 * should not be bought.
 * @param budget The number of tesseracts to spend.
 * @returns The amount of buildings owned after repeatedly buying the cheapest
 * building with the budget.
 */
export const calculateTessBuildingsInBudget = (
  ownedBuildings: TesseractBuildings,
  budget: number
): TesseractBuildings => {
  // Nothing is affordable.
  // Also catches the case when budget <= 0, and all values are null.
  let minCurrentPrice: number | null = null
  for (let i = 0; i < ownedBuildings.length; i++) {
    const owned = ownedBuildings[i]
    if (owned === null) {
      continue
    }
    const price = tesseractBuildingCosts[i] * Math.pow(owned + 1, 3)
    if (minCurrentPrice === null || price < minCurrentPrice) {
      minCurrentPrice = price
    }
  }

  if (minCurrentPrice === null || minCurrentPrice > budget) {
    return ownedBuildings
  }

  // Every time the cheapest building is bought, the cheapest price either
  // stays constant (if there are two or more cheapest buildings), or
  // increases.
  //
  // Additionally, given the price of a building, calculating
  // - the amount of buildings needed to hit that price and
  // - the cumulative cost to buy to that amount of buildings
  // can be done with a constant number of floating point operations.
  //
  // Therefore, by binary searching over "cheapest price when finished", we
  // are able to efficiently (O(log budget)) determine the number of buildings
  // owned after repeatedly buying the cheapest building. Calculating the
  // cheapest building and buying one at a time would take O(budget^(1/4))
  // time - and as the budget could get very large (this is Synergism after
  // all), this is probably too slow.
  //
  // That is, we have a function f(cheapestPrice) which returns the cost of
  // buying buildings until all prices to buy are cheapestPrice or higher, and
  // we want to find the maximum value of cheapestPrice such that
  // f(cheapestPrice) <= budget.
  // In this case, f(x) = buyTessBuildingsToCheapestPrice(ownedBuildings, x)[0].

  // f(minCurrentPrice) = 0 < budget. We also know that we can definitely buy
  // at least one thing.
  let lo = minCurrentPrice
  // Do an exponential search to find the upper bound.
  let hi = lo * 2
  while (buyTessBuildingsToCheapestPrice(ownedBuildings, hi)[0] <= budget) {
    lo = hi
    hi *= 2
  }
  // Invariant:
  // f(lo) <= budget < f(hi).
  while (hi - lo > 0.5) {
    const mid = lo + (hi - lo) / 2
    // It's possible to get into an infinite loop if mid here is equal to
    // the boundaries, even if hi !== lo (due to floating point inaccuracy).
    if (mid === lo || mid === hi) {
      break
    }
    if (buyTessBuildingsToCheapestPrice(ownedBuildings, mid)[0] <= budget) {
      lo = mid
    } else {
      hi = mid
    }
  }

  // Binary search is done (with lo being the best candidate).
  const [cost, buildings] = buyTessBuildingsToCheapestPrice(ownedBuildings, lo)

  // Note that this has a slight edge case when 2 <= N <= 5 buildings are the
  // same price, and it is optimal to buy only M < N of them at that price.
  // The result of this edge case is that we can finish the binary search with
  // a set of buildings which are affordable, but more buildings can still be
  // bought. To fix this, we greedily buy the cheapest building one at a time,
  // which should take 4 or less iterations to run out of budget.
  let remainingBudget = budget - cost
  const currentPrices = buildings.map((num, index) => {
    if (num === null) {
      return null
    }
    return tesseractBuildingCosts[index] * Math.pow(num + 1, 3)
  })

  for (let iteration = 1; iteration <= 5; iteration++) {
    let minimum: { price: number; index: number } | null = null
    for (let index = 0; index < currentPrices.length; index++) {
      const price = currentPrices[index]
      if (price === null) {
        continue
      }
      // <= is used instead of < to prioritise the higher tier buildings
      // over the lower tier ones if they have the same price.
      if (minimum === null || price <= minimum.price) {
        minimum = { price, index }
      }
    }
    if (minimum !== null && minimum.price <= remainingBudget) {
      remainingBudget -= minimum.price
      // buildings[minimum.index] should always be a number.
      // In extreme situations (when buildings[minimum.index] is bigger
      // than Number.MAX_SAFE_INTEGER), this below increment won't work.
      // However, that requires 1e47 tesseracts to get to, which shouldn't
      // ever happen.
      buildings[minimum.index]!++
      currentPrices[minimum.index] = tesseractBuildingCosts[minimum.index] * Math.pow(buildings[minimum.index]! + 1, 3)
    } else {
      // Can't afford cheapest any more - break.
      break
    }
  }

  return buildings
}

/**
 * @param index Which tesseract building to get the cost of.
 * @param amount The amount to buy. Defaults to tesseract buy amount.
 * @param checkCanAfford Whether to limit the purchase amount to the number of buildings the player can afford.
 * @returns A pair of [number of buildings after purchase, cost of purchase].
 */
const getTesseractCost = (
  index: OneToFive,
  amount: number,
  checkCanAfford = true
): [number, number] => {
  const buyFrom = player[`ascendBuilding${index}` as const].owned
  const intCost = tesseractBuildingCosts[index - 1]
  const subCost = getTesseractBuildingsCumulativeCost(index, buyFrom)

  let actualBuy: number
  if (checkCanAfford) {
    const buyTo = Math.floor(
      -1 / 2 + 1 / 2 * Math.pow(1 + 8 * Math.pow((player.wowTesseracts + subCost) / intCost, 1 / 2), 1 / 2)
    )
    actualBuy = Math.min(buyTo, buyFrom + amount)
  } else {
    actualBuy = buyFrom + amount
  }
  const actualCost = getTesseractBuildingsCumulativeCost(index, actualBuy) - subCost
  return [actualBuy, actualCost]
}

export const buyTesseractBuilding = (
  index: OneToFive,
  amount = player.tesseractbuyamount === 'max' ? Number.POSITIVE_INFINITY : 1
) => {
  if (getShopUpgradeEffects('shopMindPalace', 'freeBuildings')) {
    player[`ascendBuilding${index}` as const].owned = Math.max(
      player[`ascendBuilding${index}` as const].owned,
      convertLegacyTesseractBuildingsPaid(index, player.wowTesseracts)
    )
    return
  }
  // Destructuring FTW!
  const [buyTo, actualCost] = getTesseractCost(index, amount)

  player[`ascendBuilding${index}` as const].owned = buyTo
  cubes.wowTesseracts.sub(actualCost)
}

export const maximizeMindPalaceTesseractBuildings = () => {
  if (getShopUpgradeEffects('shopMindPalace', 'freeBuildings')) {
    for (let i = 1; i <= 5; i++) {
      buyTesseractBuilding(i as OneToFive)
    }
  }
}

export const autoBuyTesseractBuildings = (budget: number) => {
  if (getShopUpgradeEffects('shopMindPalace', 'freeBuildings')) {
    return
  }

  const ownedBuildings: TesseractBuildings = [null, null, null, null, null]
  for (let i = 1; i <= 5; i++) {
    if (player.autoTesseracts[i]) {
      ownedBuildings[i - 1] = player[`ascendBuilding${i as OneToFive}` as const].owned
    }
  }
  const buyToBuildings = calculateTessBuildingsInBudget(ownedBuildings, budget)
  // Prioritise buying buildings from highest tier to lowest,
  // in case there are any off-by-ones or floating point errors.
  for (let i = 5; i >= 1; i--) {
    const buyFrom = ownedBuildings[i - 1]
    const buyTo = buyToBuildings[i - 1]
    if (buyFrom !== null && buyTo !== null && buyTo !== buyFrom) {
      buyTesseractBuilding(i as OneToFive, buyTo - buyFrom)
    }
  }
}

export type SingularityUpgradePurchaseQuote = { levels: number; cost: number }

export type SingularityUpgradePurchaseOptions = {
  getMaxLevels: () => number
  getBalance: () => number
  /** Total cost of buying this many additional levels from the current level. */
  getCost: (levels: number) => number
}

export type SingularityUpgradePurchaseInput = 'levels' | 'cost'

/** Quote a Singularity-tier upgrade purchase without changing player state. All limits are read afresh. */
export const calculateSingularityUpgradePurchase = (
  options: SingularityUpgradePurchaseOptions,
  amount: number,
  input: SingularityUpgradePurchaseInput
): SingularityUpgradePurchaseQuote | null => {
  if (
    !Number.isFinite(amount)
    || (amount < 0 && amount !== -1)
    || (input === 'levels' && !Number.isInteger(amount))
  ) {
    return null
  }

  const remaining = options.getMaxLevels()
  const balance = options.getBalance()
  if (Number.isNaN(remaining) || Number.isNaN(balance)) {
    return null
  }

  const maxLevels = Math.max(0, Math.floor(remaining))
  const budget = Math.max(0, input === 'cost' && amount !== -1 ? Math.min(amount, balance) : balance)
  const target = input === 'levels' && amount !== -1 ? Math.min(amount, maxLevels) : maxLevels
  const isAffordable = (levels: number) => {
    const cost = options.getCost(levels)
    return Number.isFinite(cost) && cost >= 0 && cost <= budget
  }

  let low = 0
  let high = 1
  while (high <= target && isAffordable(high)) {
    low = high
    high *= 2
  }
  if (high > target) {
    if (target > low && isAffordable(target)) {
      low = target
    }
    high = target
  }

  while (true) {
    const middle = Math.floor(low + (high - low) / 2)
    if (middle <= low || middle >= high) {
      break
    }
    if (isAffordable(middle)) {
      low = middle
    } else {
      high = middle
    }
  }

  return { levels: low, cost: low === 0 ? 0 : options.getCost(low) }
}
