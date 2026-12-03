import Decimal, { type DecimalSource } from 'break_infinity.js'
import * as z from 'zod'
import type { ZodType } from 'zod'
import { maxCorruptionLoadoutSlots } from '../AutoAscension'
import { ambrosiaUpgradeNames } from '../BlueberryUpgrades'
import { convertLegacyTesseractBuildingsPaid } from '../Buy'
import { transcensionChallengeCap } from '../Challenges'
import { defaultAntMasteries } from '../Features/Ants/AntMasteries/player/default'
import type { PlayerAntMasteries } from '../Features/Ants/AntMasteries/structs/structs'
import { emptyAntProducer } from '../Features/Ants/AntProducers/player/default'
import type { PlayerAntProducers } from '../Features/Ants/AntProducers/structs/structs'
import { defaultAntUpgrades } from '../Features/Ants/AntUpgrades/player/default'
import { AntUpgrades, LAST_ANT_UPGRADE } from '../Features/Ants/AntUpgrades/structs/structs'
import { AntProducers, LAST_ANT_PRODUCER } from '../Features/Ants/structs/structs'
import {
  freeButtonPosition,
  HEADER_BUTTON_GROUP_CAPACITY,
  HEADER_GRID_COLUMNS,
  type HeaderModuleId,
  headerModuleSizes,
  headerRegionIds,
  isHeaderButton,
  isHeaderGridRegion,
  isHeaderModuleId,
  isHeaderSizeAllowed,
  loadoutPageModuleIds,
  rainbowAmbrosiaModuleIds,
  splitHeaderSlot
} from '../HeaderLayoutDefaults'
import { type OcteractUpgrades, octeractUpgrades } from '../Octeracts'
import { quarkSourceKeys, type QuarkSourceRecord } from '../Quark'
import { runes } from '../Runes'
import {
  getGQUpgradeCumulativeCost,
  goldenQuarkSourceKeys,
  type GoldenQuarkSourceRecord,
  type SingularityDataKeys
} from '../singularity'
import type { SingularityChallengeDataKeys } from '../SingularityChallenges'
import { blankSave, deepClone } from '../Synergism'
import { noTalismanFragments } from '../Talismans'
import type { HeaderLayout, OneToFive, Player } from '../types/Synergism'
import { padArray, sumContents } from '../Utility'

export const decimalSchema = z.custom<DecimalSource>((value: any) => {
  try {
    // eslint-disable-next-line no-new
    new Decimal(value)
    return true
  } catch {
    return false
  }
}).meta({ type: ['string', 'number'] }).transform((decimalSource) => new Decimal(decimalSource))

const decimalArraySchema = (blank: () => Decimal[]) =>
  decimalSchema.array()
    .transform((array) => blank().map((_, i) => array[i] ?? new Decimal()))
    .default(() => blank().map(() => new Decimal()))

export const arrayStartingWithNull = <T extends ZodType>(s: T) => z.tuple([z.null()]).rest(s)

const arrayExtend = <
  K extends keyof Player,
  Value extends Player[K] extends Array<infer V> ? V[] : never
>(array: Value, k: K) => {
  const b = blankSave[k] as Value
  if (array.length < b.length) {
    array.push(...b.slice(array.length))
  }
  return array
}

const arrayExtendGeneral = <T>(array: T[], blankArray: T[]): T[] => {
  if (array.length < blankArray.length) {
    array.push(...blankArray.slice(array.length))
  }
  return array
}

const buildingBuyAmount = z.union([z.literal('max'), z.number()])
  .transform((arg) => arg === 'max' || arg > 1 ? 'max' as const : 1 as const)
  .default(1)
  .catch(1)

const leaderboardEntrySchema = z.object({
  elo: z.number(),
  sacrificeId: z.number()
})

const antProducerSchema = z.object({
  purchased: z.number(),
  generated: decimalSchema
})

const antMasterySchema = z.object({
  mastery: z.number(),
  highestMastery: z.number()
})

const antsSchema = z.object({
  producers: z.record(z.string(), antProducerSchema).transform(
    (record) => {
      const result: Record<number, PlayerAntProducers> = {}

      for (const key of Object.keys(record)) {
        const value = record[key]
        const numKey: AntProducers = Number(key)
        if (numKey >= AntProducers.Workers && numKey <= LAST_ANT_PRODUCER) {
          result[numKey] = value
        }
      }

      for (let ant = AntProducers.Workers; ant <= LAST_ANT_PRODUCER; ant++) {
        result[ant] ??= emptyAntProducer()
      }

      return result
    }
  )
    .prefault(() => blankSave.ants.producers),
  masteries: z.record(z.string(), antMasterySchema).transform(
    (record) => {
      const result: Record<number, PlayerAntMasteries> = {}

      for (const key of Object.keys(record)) {
        const value = record[key]
        const numKey: AntProducers = Number(key)
        if (numKey >= AntProducers.Workers && numKey <= LAST_ANT_PRODUCER) {
          result[numKey] = value
        }
      }

      for (let ant = AntProducers.Workers; ant <= LAST_ANT_PRODUCER; ant++) {
        result[ant] ??= { ...defaultAntMasteries[ant] }
      }

      return result
    }
  )
    .prefault(() => blankSave.ants.masteries),
  upgrades: z.record(z.string(), z.number()).transform(
    (record) => {
      const result: Record<number, number> = {}

      for (const [key, value] of Object.entries(record)) {
        const numKey: AntUpgrades = Number(key)
        if (numKey >= AntUpgrades.AntSpeed && numKey <= LAST_ANT_UPGRADE) {
          result[numKey] = value
        }
      }

      for (let upgrade = AntUpgrades.AntSpeed; upgrade <= LAST_ANT_UPGRADE; upgrade++) {
        if (!(upgrade in result)) {
          result[upgrade] = defaultAntUpgrades[upgrade]
        }
      }

      return result
    }
  )
    .prefault(() => blankSave.ants.upgrades),
  crumbs: decimalSchema.prefault(() => blankSave.ants.crumbs),
  crumbsThisSacrifice: decimalSchema.prefault(() => blankSave.ants.crumbsThisSacrifice),
  crumbsEverMade: decimalSchema.prefault(() => blankSave.ants.crumbsEverMade),
  immortalELO: z.number().default(() => blankSave.ants.immortalELO),
  rebornELO: z.number().default(() => blankSave.ants.rebornELO),
  highestRebornELODaily: leaderboardEntrySchema.array().transform((array) =>
    arrayExtendGeneral(array, blankSave.ants.highestRebornELODaily)
  ),
  highestRebornELOEver: leaderboardEntrySchema.array().transform((array) =>
    arrayExtendGeneral(array, blankSave.ants.highestRebornELOEver)
  ),
  antSacrificeCount: z.number().default(() => blankSave.ants.antSacrificeCount),
  currentSacrificeId: z.number().default(() => blankSave.ants.currentSacrificeId),
  toggles: z.object({
    autobuyProducers: z.boolean().default(() => blankSave.ants.toggles.autobuyProducers),
    autobuyMasteries: z.boolean().default(() => blankSave.ants.toggles.autobuyMasteries),
    autobuyUpgrades: z.boolean().default(() => blankSave.ants.toggles.autobuyUpgrades),
    maxBuyProducers: z.boolean().default(() => blankSave.ants.toggles.maxBuyProducers),
    maxBuyUpgrades: z.boolean().default(() => blankSave.ants.toggles.maxBuyUpgrades),
    autoSacrificeEnabled: z.boolean().default(() => blankSave.ants.toggles.autoSacrificeEnabled),
    autoSacrificeThreshold: z.number().default(() => blankSave.ants.toggles.autoSacrificeThreshold),
    autoSacrificeMode: z.number().default(() => blankSave.ants.toggles.autoSacrificeMode),
    alwaysSacrificeMaxRebornELO: z.boolean().default(() => blankSave.ants.toggles.alwaysSacrificeMaxRebornELO),
    onlySacrificeMaxRebornELO: z.boolean().default(() => blankSave.ants.toggles.onlySacrificeMaxRebornELO)
  }).default(() => deepClone(blankSave.ants.toggles))
})

const ascendBuildingSchema = (index: OneToFive) =>
  z.object({
    paid: z.number().optional(),
    owned: z.number().optional(),
    generated: decimalSchema
  }).transform(({ paid, owned, generated }) => ({
    owned: owned ?? convertLegacyTesseractBuildingsPaid(index, paid ?? 0),
    generated
  }))

const autoChallengeTimerSchema = z.object({
  start: z.number(),
  exit: z.number(),
  enter: z.number()
})

const resetToggleModesSchema = z.object({
  prestige: z.number().default(() => blankSave.resetToggleModes.prestige),
  transcend: z.number().default(() => blankSave.resetToggleModes.transcend),
  reincarnation: z.number().default(() => blankSave.resetToggleModes.reincarnation),
  ascension: z.number().default(() => blankSave.resetToggleModes.ascension)
})

const quarkSourceRecordSchema = z.record(z.string(), z.number()).catch(() => ({})).transform((record) =>
  Object.fromEntries(quarkSourceKeys.map((key) => [key, record[key] ?? 0])) as QuarkSourceRecord
)

const goldenQuarkSourceRecordSchema = z.record(z.string(), z.number()).catch(() => ({})).transform((record) =>
  Object.fromEntries(goldenQuarkSourceKeys.map((key) => [key, record[key] ?? 0])) as GoldenQuarkSourceRecord
)

const toggleSchema = z.record(z.string(), z.boolean()).transform((record) => {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => /^\d+$/.test(key))
  )
}).transform((record) => {
  const entries = Object.entries(blankSave.toggles)

  for (const entry of entries) {
    if (!Object.hasOwn(record, entry[0])) {
      record[entry[0]] = entry[1]
    }
  }

  return record
})

const decimalStringSchema = z.string().regex(/^|-?\d+(\.\d{1,2})?$/)
const integerStringSchema = z.string().regex(/^\d+$/)

const newHepteractCraftSchema = z.object({
  BAL: z.number(),
  TIMES_CAP_EXTENDED: z.number(),
  AUTO: z.boolean()
})

const corruptionLevelSchema = z.number().int().min(0)

const talismanFragmentSchema = z.object({
  shard: decimalSchema.default(() => new Decimal()),
  commonFragment: decimalSchema.default(() => new Decimal()),
  uncommonFragment: decimalSchema.default(() => new Decimal()),
  rareFragment: decimalSchema.default(() => new Decimal()),
  epicFragment: decimalSchema.default(() => new Decimal()),
  legendaryFragment: decimalSchema.default(() => new Decimal()),
  mythicalFragment: decimalSchema.default(() => new Decimal())
})

const goldenQuarkUpgradeSchema = z.object({
  level: z.number().optional(),
  freeLevel: z.number().default(0),
  goldenQuarksInvested: z.number().default(0)
})

const octeractUpgradeSchema = z.object({
  level: z.number().optional(),
  freeLevel: z.number().default(0),
  octeractsInvested: z.number().default(0)
})

const ambrosiaUpgradeSchema = z.object({
  ambrosiaInvested: z.number().default(0),
  blueberriesInvested: z.number().default(0),
  purpleAmbrosiaInvested: z.number().default(0)
})

const purpleReactantPercentageSchema = z.number().int().min(0).max(100)

const purpleReactorSchema = z.object({
  purpleHoney: z.number().default(0),
  lifetimePurpleHoney: z.number().default(0),
  storedAmbrosiaBarPoints: z.number().default(0),
  storedRedAmbrosiaBarPoints: z.number().default(0),
  ambrosiaBarPointPercentage: purpleReactantPercentageSchema.default(0).catch(0),
  redAmbrosiaBarPointPercentage: purpleReactantPercentageSchema.default(0).catch(0)
})

const spentPurpleHoneySchema = z.object({
  upgrades: z.number().default(0),
  purpleAmbrosia: z.number().default(0)
})

const synthesisUpgradesSchema = z.object({
  redAmbrosiaReduction: z.object({
    purpleAmbrosia: z.number().default(0),
    redAmbrosia: z.number().default(0)
  }).default(() => deepClone(blankSave.synthesisUpgrades.redAmbrosiaReduction)),
  purpleHoneyReduction: z.object({
    purpleAmbrosia: z.number().default(0),
    purpleHoney: z.number().default(0)
  }).default(() => deepClone(blankSave.synthesisUpgrades.purpleHoneyReduction)),
  subatomicShavings: z.object({
    purpleAmbrosia: z.number().default(0),
    quarks: z.number().default(0)
  }).default(() => deepClone(blankSave.synthesisUpgrades.subatomicShavings)),
  exceptionalLieGroup: z.object({
    purpleAmbrosia: z.number().default(0),
    octeracts: z.number().default(0)
  }).default(() => deepClone(blankSave.synthesisUpgrades.exceptionalLieGroup))
})

const playerCorruptionSchema = z.object({
  used: corruptionLevelSchema.catch(() => blankSave.corruptions.used),
  next: corruptionLevelSchema.catch(() => blankSave.corruptions.next),
  ascensionLevel: z.number().int().min(0).optional().catch(undefined),
  tokenCompletions: z.number().int().min(0).catch(0).array().catch(() => [0]),
  ascensionStartTokens: z.number().catch(() => blankSave.corruptions.ascensionStartTokens),
  highestCleared: z.number().int().min(0).optional().catch(undefined),
  autoIncrease: z.boolean().catch(() => blankSave.corruptions.autoIncrease),
  cleanseToHighest: z.boolean().catch(() => blankSave.corruptions.cleanseToHighest),
  cleanseKeepsNext: z.boolean().catch(() => blankSave.corruptions.cleanseKeepsNext),
  showRealTime: z.boolean().catch(() => blankSave.corruptions.showRealTime),
  loadouts: corruptionLevelSchema.catch(0).array().catch(() => []).transform((levels) =>
    Array.from({ length: maxCorruptionLoadoutSlots }, (_, i) => levels[i] ?? 0)
  )
}).transform(({ highestCleared, ascensionLevel, ...corruptions }) => ({
  ...corruptions,
  ascensionLevel: Math.min(ascensionLevel ?? corruptions.used, corruptions.used),
  highestCleared: highestCleared
    ?? Math.max(corruptions.used, corruptions.tokenCompletions.findLastIndex((completions) => completions > 0))
})).catch(() => deepClone(blankSave.corruptions)).prefault(() => deepClone(blankSave.corruptions))

const headerRecordSchema = z.record(z.string(), z.unknown()).catch(() => ({}))
const headerModuleListSchema = z.unknown().array().catch(() => []).transform((ids) => ids.filter(isHeaderModuleId))
const headerModuleSizeSchema = z.enum(headerModuleSizes)
const headerLoadoutPageSchema = z.number().int().min(0)
const headerAmbrosiaIconSchema = z.lazy(() => z.enum(ambrosiaUpgradeNames))

const headerLayoutSchema = (layout: keyof Player['headerLayouts']) =>
  z.object({
    columns: z.number().catch(() => layout === 'desktop' ? 6 : 2),
    regions: z.record(z.string(), headerModuleListSchema.array().catch(() => [])).catch(() => ({})),
    sizes: headerRecordSchema,
    positions: headerRecordSchema,
    hidden: headerModuleListSchema,
    rainbowAmbrosia: z.enum(rainbowAmbrosiaModuleIds).catch(() => blankSave.headerLayouts[layout].rainbowAmbrosia),
    octeractPerSecond: z.boolean().catch(() => blankSave.headerLayouts[layout].octeractPerSecond),
    loadoutPages: headerRecordSchema,
    loadoutIcons: z.object({ ambrosiaLoadoutsHeader: headerRecordSchema }).catch(() => ({
      ambrosiaLoadoutsHeader: {}
    }))
  }).transform((saved): HeaderLayout => {
    const fallback = blankSave.headerLayouts[layout]

    const sizes: HeaderLayout['sizes'] = {}
    for (const [id, size] of Object.entries(saved.sizes)) {
      const parsed = headerModuleSizeSchema.safeParse(size)
      if (isHeaderModuleId(id) && parsed.success && isHeaderSizeAllowed(id, parsed.data, layout)) {
        sizes[id] = parsed.data
      }
    }

    const placed = new Set<HeaderModuleId>()
    const regions = {} as HeaderLayout['regions']
    for (const region of headerRegionIds) {
      const savedSlots = isHeaderGridRegion(region) && saved.columns !== HEADER_GRID_COLUMNS[layout]
        ? fallback.regions[region]
        : saved.regions[region] ?? []
      const slots = savedSlots.flatMap((slot) => {
        const members: HeaderModuleId[] = []
        for (const id of slot) {
          if (!placed.has(id)) {
            placed.add(id)
            members.push(id)
          }
        }

        const split = splitHeaderSlot(members, layout)
        for (const piece of split) {
          if (piece.length > 1 && !piece.some(isHeaderButton)) {
            for (const id of piece) {
              sizes[id] = 'S'
            }
          } else if (split.length > 1 && piece.length === 1 && sizes[piece[0]] === 'S') {
            delete sizes[piece[0]]
          }
        }
        return split
      })
      regions[region] = isHeaderGridRegion(region) ? slots : slots.filter((slot) => slot.length > 0)
    }

    const hidden = [...new Set(saved.hidden)]
    for (const region of headerRegionIds) {
      for (const id of fallback.regions[region].flat()) {
        if (!placed.has(id)) {
          placed.add(id)
          regions[region].push([id])
          if (fallback.sizes[id] !== undefined) {
            sizes[id] = fallback.sizes[id]
          }
          if (fallback.hidden.includes(id) && !hidden.includes(id)) {
            hidden.push(id)
          }
        }
      }
    }

    const positions: HeaderLayout['positions'] = {}
    for (const [id, position] of Object.entries(saved.positions)) {
      if (
        isHeaderModuleId(id) && isHeaderButton(id) && typeof position === 'number' && Number.isInteger(position)
        && position >= 0 && position < HEADER_BUTTON_GROUP_CAPACITY[layout]
      ) {
        positions[id] = position
      }
    }
    for (const slot of Object.values(regions).flat()) {
      const positioned: HeaderModuleId[] = []
      for (const id of slot.filter(isHeaderButton)) {
        const position = positions[id]
        if (position === undefined || positioned.some((other) => positions[other] === position)) {
          positions[id] = freeButtonPosition(positions, positioned)
        }
        positioned.push(id)
      }
    }

    const loadoutPages = { ...fallback.loadoutPages }
    for (const id of loadoutPageModuleIds) {
      const parsed = headerLoadoutPageSchema.safeParse(saved.loadoutPages[id])
      if (parsed.success) {
        loadoutPages[id] = parsed.data
      }
    }

    const ambrosiaLoadoutsHeader: HeaderLayout['loadoutIcons']['ambrosiaLoadoutsHeader'] = {}
    for (const [slot, icon] of Object.entries(saved.loadoutIcons.ambrosiaLoadoutsHeader)) {
      const parsed = headerAmbrosiaIconSchema.safeParse(icon)
      if (integerStringSchema.safeParse(slot).success && parsed.success) {
        ambrosiaLoadoutsHeader[Number(slot)] = parsed.data
      }
    }

    return {
      columns: HEADER_GRID_COLUMNS[layout],
      regions,
      sizes,
      positions,
      hidden,
      rainbowAmbrosia: saved.rainbowAmbrosia,
      octeractPerSecond: saved.octeractPerSecond,
      loadoutPages,
      loadoutIcons: { ambrosiaLoadoutsHeader }
    }
  }).catch(() => deepClone(blankSave.headerLayouts[layout]))

const clampTranscensionChallengeCompletions = <T extends number | null>(completions: T[]) =>
  completions.map((value, index) =>
    index >= 1 && index <= 5 && value !== null ? Math.min(value, transcensionChallengeCap) : value
  )

export const playerSchema = z.object({
  firstPlayed: z.iso.datetime().optional().default(() => new Date().toISOString()),
  worlds: z.number(),
  coins: decimalSchema,
  coinsThisPrestige: decimalSchema,
  coinsThisTranscension: decimalSchema,
  coinsThisReincarnation: decimalSchema,
  coinsThisAscension: decimalSchema.prefault(() => blankSave.coinsThisAscension),
  coinsThisSingularity: decimalSchema.prefault(() => blankSave.coinsThisSingularity),
  coinsTotal: decimalSchema,

  firstOwnedCoin: z.number().optional(),
  firstGeneratedCoin: decimalSchema,
  firstPaidCoin: decimalSchema.optional(),

  secondOwnedCoin: z.number().optional(),
  secondGeneratedCoin: decimalSchema,
  secondPaidCoin: decimalSchema.optional(),

  thirdOwnedCoin: z.number().optional(),
  thirdGeneratedCoin: decimalSchema,
  thirdPaidCoin: decimalSchema.optional(),

  fourthOwnedCoin: z.number().optional(),
  fourthGeneratedCoin: decimalSchema,
  fourthPaidCoin: decimalSchema.optional(),

  fifthOwnedCoin: z.number().optional(),
  fifthGeneratedCoin: decimalSchema,
  fifthPaidCoin: decimalSchema.optional(),

  firstOwnedDiamonds: z.number().optional(),
  firstGeneratedDiamonds: decimalSchema,
  firstPaidDiamonds: decimalSchema.optional(),

  secondOwnedDiamonds: z.number().optional(),
  secondGeneratedDiamonds: decimalSchema,
  secondPaidDiamonds: decimalSchema.optional(),

  thirdOwnedDiamonds: z.number().optional(),
  thirdGeneratedDiamonds: decimalSchema,
  thirdPaidDiamonds: decimalSchema.optional(),

  fourthOwnedDiamonds: z.number().optional(),
  fourthGeneratedDiamonds: decimalSchema,
  fourthPaidDiamonds: decimalSchema.optional(),

  fifthOwnedDiamonds: z.number().optional(),
  fifthGeneratedDiamonds: decimalSchema,
  fifthPaidDiamonds: decimalSchema.optional(),

  firstOwnedMythos: z.number().optional(),
  firstGeneratedMythos: decimalSchema,
  firstPaidMythos: decimalSchema.optional(),

  secondOwnedMythos: z.number().optional(),
  secondGeneratedMythos: decimalSchema,
  secondPaidMythos: decimalSchema.optional(),

  thirdOwnedMythos: z.number().optional(),
  thirdGeneratedMythos: decimalSchema,
  thirdPaidMythos: decimalSchema.optional(),

  fourthOwnedMythos: z.number().optional(),
  fourthGeneratedMythos: decimalSchema,
  fourthPaidMythos: decimalSchema.optional(),

  fifthOwnedMythos: z.number().optional(),
  fifthGeneratedMythos: decimalSchema,
  fifthPaidMythos: decimalSchema.optional(),

  firstOwnedParticles: z.number().optional(),
  firstGeneratedParticles: decimalSchema,
  firstPaidParticles: decimalSchema.optional(),

  secondOwnedParticles: z.number().optional(),
  secondGeneratedParticles: decimalSchema,
  secondPaidParticles: decimalSchema.optional(),

  thirdOwnedParticles: z.number().optional(),
  thirdGeneratedParticles: decimalSchema,
  thirdPaidParticles: decimalSchema.optional(),

  fourthOwnedParticles: z.number().optional(),
  fourthGeneratedParticles: decimalSchema,
  fourthPaidParticles: decimalSchema.optional(),

  fifthOwnedParticles: z.number().optional(),
  fifthGeneratedParticles: decimalSchema,
  fifthPaidParticles: decimalSchema.optional(),

  ants: antsSchema.default(() => deepClone(blankSave.ants)),

  ascendBuilding1: ascendBuildingSchema(1).default(() => deepClone(blankSave.ascendBuilding1)),
  ascendBuilding2: ascendBuildingSchema(2).default(() => deepClone(blankSave.ascendBuilding2)),
  ascendBuilding3: ascendBuildingSchema(3).default(() => deepClone(blankSave.ascendBuilding3)),
  ascendBuilding4: ascendBuildingSchema(4).default(() => deepClone(blankSave.ascendBuilding4)),
  ascendBuilding5: ascendBuildingSchema(5).default(() => deepClone(blankSave.ascendBuilding5)),

  multiplierPaid: decimalSchema.optional(),
  multiplierBought: z.number().optional(),

  acceleratorPaid: decimalSchema.optional(),
  acceleratorBought: z.number().optional(),

  acceleratorBoostBought: z.number().optional(),
  acceleratorBoostPaid: decimalSchema.optional(),

  coinBuildings: z.number().array().default(() => [...blankSave.coinBuildings]),
  diamondBuildings: z.number().array().default(() => [...blankSave.diamondBuildings]),
  mythosBuildings: z.number().array().default(() => [...blankSave.mythosBuildings]),
  particleBuildings: z.number().array().default(() => [...blankSave.particleBuildings]),
  accelerators: z.number().default(() => blankSave.accelerators),
  multipliers: z.number().default(() => blankSave.multipliers),
  acceleratorBoosts: z.number().default(() => blankSave.acceleratorBoosts),

  upgrades: z.number().array().transform((array) => {
    if (array.length < blankSave.upgrades.length) {
      array.push(...blankSave.upgrades.slice(0, blankSave.upgrades.length - array.length))
    }

    return array
  }),

  prestigeCount: z.number(),
  transcendCount: z.number(),
  reincarnationCount: z.number(),

  prestigePoints: decimalSchema,
  transcendPoints: decimalSchema,
  reincarnationPoints: decimalSchema,

  prestigeShards: decimalSchema,
  transcendShards: decimalSchema,
  reincarnationShards: decimalSchema,

  toggles: toggleSchema,

  challengecompletions: z.union([
    z.number().array(),
    z.record(z.string(), z.number()).transform((value) => {
      const challengeCompletions = Object.values(value)
      padArray(
        challengeCompletions,
        0,
        blankSave.challengecompletions.length
      )
      return challengeCompletions
    })
  ]).transform(clampTranscensionChallengeCompletions),
  highestchallengecompletions: z.union([
    z.union([z.number(), z.null()]).array(),
    z.record(z.string(), z.number()).transform((value) => {
      const highestChallengeCompletions = Object.values(value)
      padArray(
        highestChallengeCompletions,
        0,
        blankSave.highestchallengecompletions.length
      )
      return highestChallengeCompletions
    })
  ]).transform(clampTranscensionChallengeCompletions),
  challenge15Exponent: z.number().default(() => blankSave.challenge15Exponent),

  retrychallenges: z.boolean().default(() => blankSave.retrychallenges),
  currentChallenge: z.union([
    z.string().transform(() => ({ ...blankSave.currentChallenge })),
    z.object({
      transcension: z.number(),
      reincarnation: z.number(),
      ascension: z.number()
    }).default(() => ({ ...blankSave.currentChallenge }))
  ]),

  obtainium: decimalSchema.prefault(() => blankSave.obtainium),
  maxObtainium: decimalSchema.prefault(() => blankSave.maxObtainium),

  researches: z.number().array().transform((array) =>
    arrayExtend(array, 'researches').slice(0, blankSave.researches.length)
  ),

  unlocks: z.record(z.string(), z.boolean()).transform((object) => {
    return Object.fromEntries(
      Object.keys(blankSave.unlocks).map((key) => {
        const value = object[key] ?? blankSave.unlocks[key as keyof typeof blankSave['unlocks']]
        return value === null ? [key, false] : [key, value]
      })
    )
  }).default(() => ({ ...blankSave.unlocks })),
  achievements: z.number().array().transform((array) => arrayExtend(array, 'achievements')),
  progressiveAchievements: z.record(z.string(), z.number()).transform(
    (object) => {
      return Object.fromEntries(
        Object.keys(blankSave.progressiveAchievements).map((key) => {
          const value = object[key]
            ?? blankSave.progressiveAchievements[key as keyof typeof blankSave['progressiveAchievements']]
          return value === null ? [key, 0] : [key, value]
        })
      )
    }
  ).default(() => ({ ...blankSave.progressiveAchievements })),

  prestigenomultiplier: z.boolean(),
  prestigenoaccelerator: z.boolean(),
  transcendnomultiplier: z.boolean(),
  transcendnoaccelerator: z.boolean(),
  reincarnatenomultiplier: z.boolean(),
  reincarnatenoaccelerator: z.boolean(),
  prestigenocoinupgrades: z.boolean(),
  transcendnocoinupgrades: z.boolean(),
  transcendnocoinorprestigeupgrades: z.boolean(),
  reincarnatenocoinupgrades: z.boolean(),
  reincarnatenocoinorprestigeupgrades: z.boolean(),
  reincarnatenocoinprestigeortranscendupgrades: z.boolean(),
  reincarnatenocoinprestigetranscendorgeneratorupgrades: z.boolean(),

  crystalUpgrades: z.number().array(),
  crystalUpgradesCost: z.number().array().default(() => [...blankSave.crystalUpgradesCost]),

  runeEXP: decimalArraySchema(() => blankSave.runeEXP),
  runeLevels: z.number().array().default(() => [...blankSave.runeLevels]),

  blessingEXP: decimalArraySchema(() => blankSave.blessingEXP),
  blessingLevels: z.number().array().default(() => [...blankSave.blessingLevels]),

  spiritEXP: decimalArraySchema(() => blankSave.spiritEXP),
  spiritLevels: z.number().array().default(() => [...blankSave.spiritLevels]),

  offerings: decimalSchema.prefault(() => blankSave.offerings),
  maxOfferings: decimalSchema.prefault(() => blankSave.maxOfferings),

  prestigecounter: z.number(),
  transcendcounter: z.number(),
  reincarnationcounter: z.number(),
  offlinetick: z.number(),

  prestigeamount: z.union([z.number(), decimalStringSchema.transform(Number)]),
  transcendamount: z.union([z.number(), decimalStringSchema.transform(Number)]).default(() =>
    blankSave.transcendamount
  ),
  reincarnationamount: z.union([z.number(), decimalStringSchema.transform(Number)]),

  fastestprestige: z.number(),
  fastesttranscend: z.number(),
  fastestreincarnate: z.number(),

  resetToggleModes: resetToggleModesSchema.default(() => deepClone(blankSave.resetToggleModes)),

  tesseractAutoBuyerToggle: z.union([z.number(), z.boolean()]).transform((value) => {
    // Migrate old number values: 0 or 2 = OFF (false), 1 = ON (true)
    if (typeof value === 'number') {
      return value === 1
    }
    return value
  }).default(() => blankSave.tesseractAutoBuyerToggle),
  tesseractAutoBuyerAmount: z.number().default(() => blankSave.tesseractAutoBuyerAmount),

  coinbuyamount: buildingBuyAmount,
  crystalbuyamount: buildingBuyAmount,
  mythosbuyamount: buildingBuyAmount,
  particlebuyamount: buildingBuyAmount,
  offeringbuyamount: buildingBuyAmount,
  tesseractbuyamount: buildingBuyAmount,

  shoptoggles: z.record(z.string(), z.boolean()),
  tabnumber: z.any().optional(),
  subtabNumber: z.any().optional(),

  codes: z.union([
    z.number().array(),
    z.tuple([z.number(), z.boolean()]).array().transform((codes) =>
      codes.filter(([, used]) => used).map(([code]) => code)
    )
  ]).default(() => [...blankSave.codes]),

  shopUpgrades: z.record(z.string(), z.union([z.number(), z.null(), z.boolean()]))
    .transform((object) => {
      return Object.fromEntries(
        Object.keys(blankSave.shopUpgrades).map((key) => {
          const value = object[key] ?? blankSave.shopUpgrades[key as keyof typeof blankSave['shopUpgrades']]
          return value === null ? [key, 0] : [key, Number(value)]
        })
      )
    })
    .default(() => ({ ...blankSave.shopUpgrades })),

  shopPotionsConsumed: z.object({
    offering: z.number(),
    obtainium: z.number()
  }).default(() => ({ ...blankSave.shopPotionsConsumed })),

  shopBuyMaxToggle: z.union([z.boolean(), z.string()]).default(() => blankSave.shopBuyMaxToggle),
  shopHideToggle: z.boolean().default(() => blankSave.shopHideToggle),
  shopConfirmationToggle: z.boolean().default(() => blankSave.shopConfirmationToggle),
  autoPotionTimer: z.number().default(() => blankSave.autoPotionTimer),
  autoPotionTimerObtainium: z.number().default(() => blankSave.autoPotionTimerObtainium),

  autoBuyFragment: z.boolean().default(() => blankSave.autoBuyFragment),
  autoFortifyToggle: z.boolean().default(() => blankSave.autoFortifyToggle),
  autoResearchToggle: z.boolean().default(() => blankSave.autoResearchToggle),
  researchBuyMaxToggle: z.boolean().default(() => blankSave.researchBuyMaxToggle),
  autoResearchMode: z.string().default(() => blankSave.autoResearchMode),
  autoResearch: z.number().default(() => blankSave.autoResearch),
  autoSacrificeRune: z.number().nullable()
    .transform((rune) => rune !== null && rune in runes ? rune : null)
    .default(() => blankSave.autoSacrificeRune),
  autoRuneOfferingPercentage: z.number().default(() => blankSave.autoRuneOfferingPercentage),
  autoRuneOfferingPool: decimalSchema.prefault(() => blankSave.autoRuneOfferingPool),
  autoRuneTargets: z.boolean().array()
    .transform((array) => arrayExtendGeneral(array, blankSave.autoRuneTargets))
    .default(() => [...blankSave.autoRuneTargets]),
  autoBlessingTargets: z.boolean().array()
    .transform((array) => arrayExtendGeneral(array, blankSave.autoBlessingTargets))
    .default(() => [...blankSave.autoBlessingTargets]),
  autoSpiritTargets: z.boolean().array()
    .transform((array) => arrayExtendGeneral(array, blankSave.autoSpiritTargets))
    .default(() => [...blankSave.autoSpiritTargets]),
  autoRuneUseOfferingBalance: z.boolean().default(() => blankSave.autoRuneUseOfferingBalance),
  sacrificeTimer: z.number().default(() => blankSave.sacrificeTimer),

  antSacrificeTimer: z.number().default(() => blankSave.antSacrificeTimer),
  antSacrificeTimerReal: z.number().default(() => blankSave.antSacrificeTimerReal),

  talismans: z.record(z.string(), talismanFragmentSchema)
    .transform((object) => {
      return Object.fromEntries(
        Object.keys(blankSave.talismans).map((key) => {
          const value = object[key] ?? noTalismanFragments
          return value === null ? [key, noTalismanFragments] : [key, value]
        })
      )
    })
    .prefault(() => ({ ...blankSave.talismans })),

  talismanShards: decimalSchema.prefault(() => blankSave.talismanShards),
  commonFragments: decimalSchema.prefault(() => blankSave.commonFragments),
  uncommonFragments: decimalSchema.prefault(() => blankSave.uncommonFragments),
  rareFragments: decimalSchema.prefault(() => blankSave.rareFragments),
  epicFragments: decimalSchema.prefault(() => blankSave.epicFragments),
  legendaryFragments: decimalSchema.prefault(() => blankSave.legendaryFragments),
  mythicalFragments: decimalSchema.prefault(() => blankSave.mythicalFragments),

  buyTalismanShardPercent: z.number().default(() => blankSave.buyTalismanShardPercent),

  ascensionCount: z.number().default(() => blankSave.ascensionCount),
  ascensionCounter: z.number().default(() => blankSave.ascensionCounter),
  ascensionCounterReal: z.number().default(() => blankSave.ascensionCounterReal),
  ascensionCounterRealReal: z.number().default(() => blankSave.ascensionCounterRealReal),
  ascensionAttemptCounter: z.number().default(() => blankSave.ascensionAttemptCounter),
  cubeUpgrades: arrayStartingWithNull(z.number())
    .transform((array) => arrayExtend(array, 'cubeUpgrades'))
    .default((): [null, ...number[]] => [...blankSave.cubeUpgrades]),
  cubeUpgradesBuyMaxToggle: z.boolean().default(() => blankSave.cubeUpgradesBuyMaxToggle),
  autoCubeUpgradesToggle: z.boolean().default(() => blankSave.autoCubeUpgradesToggle),
  autoPlatonicUpgradesToggle: z.boolean().default(() => blankSave.autoPlatonicUpgradesToggle),
  platonicUpgrades: z.number().array().transform((array) => arrayExtend(array, 'platonicUpgrades')).default(
    () => [...blankSave.platonicUpgrades]
  ),
  wowCubes: z.number().default(() => blankSave.wowCubes),
  wowTesseracts: z.number().default(() => blankSave.wowTesseracts),
  wowHypercubes: z.number().default(() => blankSave.wowHypercubes),
  wowPlatonicCubes: z.number().default(() => blankSave.wowPlatonicCubes),
  maxPlatToggle: z.boolean().default(() => blankSave.maxPlatToggle),
  wowAbyssals: z.number().default(() => blankSave.wowAbyssals),
  wowOcteracts: z.number().default(() => blankSave.wowOcteracts),
  totalWowOcteracts: z.number().default(() => blankSave.totalWowOcteracts),
  cubeBlessings: z.record(z.string(), z.number()).transform((obj) => {
    const sum = sumContents(Object.values(obj))
    if (!isFinite(sum) || sum > 1e300) {
      return {
        accelerator: 2e299,
        multiplier: 2e299,
        offering: 1e299,
        runeExp: 1e299,
        obtainium: 1e299,
        antSpeed: 1e299,
        antSacrifice: 5e298,
        antELO: 5e298,
        talismanBonus: 5e298,
        globalSpeed: 5e298
      } satisfies typeof blankSave.cubeBlessings
    }
    return obj
  }).default(() => ({ ...blankSave.cubeBlessings })),
  tesseractBlessings: z.record(z.string(), z.number()).default(() => ({ ...blankSave.tesseractBlessings })),
  hypercubeBlessings: z.record(z.string(), z.number()).default(() => ({ ...blankSave.hypercubeBlessings })),
  platonicBlessings: z.record(z.string(), z.number()).default(() => ({ ...blankSave.platonicBlessings })),

  hepteracts: z.object({
    chronos: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.chronos),
    hyperrealism: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.hyperrealism),
    quark: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.quark),
    challenge: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.challenge),
    abyss: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.abyss),
    accelerator: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.accelerator),
    acceleratorBoost: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.acceleratorBoost),
    multiplier: newHepteractCraftSchema.prefault(() => blankSave.hepteracts.multiplier)
  }).prefault(() => {
    return { ...blankSave.hepteracts }
  }),

  ascendShards: decimalSchema.default(() => deepClone(blankSave.ascendShards)),
  autoAscend: z.boolean().default(() => blankSave.autoAscend),
  autoAscendRules: z.string().default(() => blankSave.autoAscendRules).catch(() => ''),
  autoOpenCubes: z.boolean().default(() => blankSave.autoOpenCubes),
  openCubes: z.number().default(() => blankSave.openCubes),
  autoOpenTesseracts: z.boolean().default(() => blankSave.autoOpenTesseracts),
  openTesseracts: z.number().default(() => blankSave.openTesseracts),
  autoOpenHypercubes: z.boolean().default(() => blankSave.autoOpenHypercubes),
  openHypercubes: z.number().default(() => blankSave.openHypercubes),
  autoOpenPlatonicsCubes: z.boolean().default(() => blankSave.autoOpenPlatonicsCubes),
  openPlatonicsCubes: z.number().default(() => blankSave.openPlatonicsCubes),
  roombaResearchIndex: z.number().default(() => blankSave.roombaResearchIndex),
  ascStatToggles: z.record(integerStringSchema, z.boolean()).default(() => ({ ...blankSave.ascStatToggles })),

  corruptions: playerCorruptionSchema,

  constantUpgrades: arrayStartingWithNull(z.number()).default((): [
    null,
    ...number[]
  ] => [...blankSave.constantUpgrades]),
  // TODO: real types
  history: z.object({
    ants: z.any().array(),
    ascend: z.any().array().default(() => [...blankSave.history.ascend]),
    reset: z.any().array().default(() => [...blankSave.history.reset]),
    singularity: z.any().array().default(() => [...blankSave.history.singularity])
  }).default(() => deepClone(blankSave.history)),
  historyShowPerSecond: z.boolean().default(() => blankSave.historyShowPerSecond),

  autoChallengeRunning: z.boolean().default(() => blankSave.autoChallengeRunning),
  autoChallengeToggles: z.boolean().array().default(() => [...blankSave.autoChallengeToggles]),
  autoChallengeTimer: autoChallengeTimerSchema.transform((times) => {
    // Enforce minimum of 0.1s on old savefiles
    return {
      start: Math.max(0.1, times.start),
      exit: Math.max(0.1, times.exit),
      enter: Math.max(0.1, times.enter)
    }
  }).default(() => ({ ...blankSave.autoChallengeTimer })),

  runeBlessingBuyAmount: buildingBuyAmount,
  runeSpiritBuyAmount: buildingBuyAmount,

  autoTesseracts: z.boolean().array().default(() => [...blankSave.autoTesseracts]),

  saveString: z.string().default(() => blankSave.saveString),
  exporttest: z.union([z.string(), z.boolean()]).transform((value) => {
    if (typeof value === 'string') {
      return value === 'YES!'
    }

    return value
  }),

  dayCheck: z.iso.datetime().nullable().default(() => blankSave.dayCheck),
  cubeOpenedDaily: z.number().default(() => blankSave.cubeOpenedDaily),
  tesseractOpenedDaily: z.number().default(() => blankSave.tesseractOpenedDaily),
  hypercubeOpenedDaily: z.number().default(() => blankSave.hypercubeOpenedDaily),
  platonicCubeOpenedDaily: z.number().default(() => blankSave.platonicCubeOpenedDaily),
  quarkLedger: z.object({
    base: quarkSourceRecordSchema,
    awarded: quarkSourceRecordSchema,
    credited: z.object({ primary: z.number(), miscellaneous: z.number() })
      .default(() => ({ ...blankSave.quarkLedger.credited })),
    challengeCompletions: z.array(z.number()).default(() => [...blankSave.quarkLedger.challengeCompletions])
  }).prefault(() => deepClone(blankSave.quarkLedger)),
  overfluxOrbs: z.number().default(() => blankSave.overfluxOrbs),
  overfluxOrbsAutoBuy: z.boolean().default(() => blankSave.overfluxOrbsAutoBuy),
  overfluxPowder: z.number().default(() => blankSave.overfluxPowder),
  dailyWarpActive: z.boolean().default(() => blankSave.dailyWarpActive),
  autoWarpCheck: z.boolean().default(() => blankSave.autoWarpCheck),
  version: z.string().default(() => blankSave.version),
  rngCode: z.number().default(() => blankSave.rngCode),
  singularityCount: z.number().default(() => blankSave.singularityCount),
  highestSingularityCount: z.number().default(() => blankSave.highestSingularityCount),
  singularityCounter: z.number().default(() => blankSave.singularityCounter),
  singularityElevatorTarget: z.number().default(() => blankSave.singularityElevatorTarget),
  singularityElevatorSlowClimb: z.boolean().default(() => blankSave.singularityElevatorSlowClimb),
  singularityElevatorLocked: z.boolean().default(() => blankSave.singularityElevatorLocked),
  goldenQuarks: z.number().default(() => blankSave.goldenQuarks),
  goldenQuarkLedger: z.object({ base: goldenQuarkSourceRecordSchema, awarded: goldenQuarkSourceRecordSchema })
    .prefault(() => deepClone(blankSave.goldenQuarkLedger)),
  quarksThisSingularity: z.number().nullable().default(() => blankSave.quarksThisSingularity),
  totalQuarksEver: z.number().default(() => blankSave.totalQuarksEver),
  hotkeys: z.record(integerStringSchema, z.string().array()).prefault(() => blankSave.hotkeys),
  iconSet: z.number().default(() => blankSave.iconSet),
  notation: z.string().default(() => blankSave.notation),
  headerLayouts: z.object({
    desktop: headerLayoutSchema('desktop'),
    mobile: headerLayoutSchema('mobile')
  }).catch(() => deepClone(blankSave.headerLayouts)),

  goldenQuarkUpgrades: z.record(z.string(), goldenQuarkUpgradeSchema).transform((object) => {
    return Object.fromEntries(
      Object.keys(blankSave.goldenQuarkUpgrades).map((key) => {
        const upgrade = object[key]
        return [key, {
          freeLevel: upgrade?.freeLevel ?? 0,
          goldenQuarksInvested: upgrade?.level === undefined
            ? upgrade?.goldenQuarksInvested ?? 0
            : getGQUpgradeCumulativeCost(key as SingularityDataKeys, upgrade.level)
        }]
      })
    )
  })
    .prefault(() => ({ ...blankSave.goldenQuarkUpgrades })),

  octUpgrades: z.record(z.string(), octeractUpgradeSchema).transform((object) => {
    // We use the same goldenQuarkUpgradeSchema for multiple things. maybe it should be called
    // something different. Oh well... this can be changed later. -Plat
    return Object.fromEntries(
      Object.keys(blankSave.octUpgrades).map((key) => {
        const upgrade = object[key]
        return [key, {
          freeLevel: upgrade?.freeLevel ?? 0,
          octeractsInvested: upgrade?.level === undefined
            ? upgrade?.octeractsInvested ?? 0
            : octeractUpgrades[key as OcteractUpgrades].costFormula(upgrade.level)
        }]
      })
    )
  })
    .prefault(() => ({ ...blankSave.octUpgrades })),

  ambrosiaUpgrades: z.record(z.string(), ambrosiaUpgradeSchema).transform((object) => {
    return Object.fromEntries(
      Object.keys(blankSave.ambrosiaUpgrades).map((key) => {
        const value = object[key] ?? { ambrosiaInvested: 0, blueberriesInvested: 0 }
        return value === null ? [key, { ambrosiaInvested: 0, blueberriesInvested: 0 }] : [key, value]
      })
    )
  })
    .prefault(() => ({ ...blankSave.ambrosiaUpgrades })),

  dailyCodeUsed: z.boolean().default(() => blankSave.dailyCodeUsed),
  dailyExportClaimed: z.boolean().default(() => blankSave.dailyExportClaimed),
  dailyTimeCodeUsed: z.boolean().default(() => blankSave.dailyTimeCodeUsed),
  dailyExportAddCodeMult: z.number().default(() => blankSave.dailyExportAddCodeMult),
  hepteractAutoCraftPercentage: z.number().default(() => blankSave.hepteractAutoCraftPercentage),
  octeractTimer: z.number().default(() => blankSave.octeractTimer),
  insideSingularityChallenge: z.boolean().default(() => blankSave.insideSingularityChallenge),

  singularityChallenges: z.record(
    z.string(),
    z.object({
      completions: z.number(),
      highestSingularityCompleted: z.number(),
      enabled: z.boolean()
    })
  )
    .transform((upgrades) =>
      Object.fromEntries(
        Object.keys(blankSave.singularityChallenges).map((key) => {
          const k = key as SingularityChallengeDataKeys
          const { completions, highestSingularityCompleted, enabled } = upgrades[k]
            ?? blankSave.singularityChallenges[k]

          return [k, { completions, highestSingularityCompleted, enabled }]
        })
      )
    )
    .prefault(() => JSON.parse(JSON.stringify(blankSave.singularityChallenges))),

  ambrosia: z.number().default(() => blankSave.ambrosia),
  lifetimeAmbrosia: z.number().default(() => blankSave.lifetimeAmbrosia),
  purpleAmbrosia: z.number().default(() => blankSave.purpleAmbrosia),
  lifetimePurpleAmbrosia: z.number().default(() => blankSave.lifetimePurpleAmbrosia),
  blueberryTime: z.number().default(() => blankSave.blueberryTime),
  spentBlueberries: z.number().default(() => blankSave.spentBlueberries),
  // TODO: what type?
  blueberryLoadouts: z.record(integerStringSchema, z.any()).prefault(() => blankSave.blueberryLoadouts),
  blueberryLoadoutMode: z.string().default(() => blankSave.blueberryLoadoutMode),

  redAmbrosia: z.number().default(() => blankSave.redAmbrosia),
  lifetimeRedAmbrosia: z.number().default(() => blankSave.lifetimeRedAmbrosia),
  redAmbrosiaTime: z.number().default(() => blankSave.redAmbrosiaTime),
  redAmbrosiaUpgrades: z.record(z.string(), z.number()).transform(
    (object) => {
      return Object.fromEntries(
        Object.keys(blankSave.redAmbrosiaUpgrades).map((key) => {
          const value = object[key]
            ?? blankSave.redAmbrosiaUpgrades[key as keyof typeof blankSave['redAmbrosiaUpgrades']]
          return value === null ? [key, 0] : [key, value]
        })
      )
    }
  ).default(() => ({ ...blankSave.redAmbrosiaUpgrades })),

  purpleAmbrosiaUpgrades: z.record(z.string(), z.number()).transform(
    (object) => {
      return Object.fromEntries(
        Object.keys(blankSave.purpleAmbrosiaUpgrades).map((key) => {
          const value = object[key]
            ?? blankSave.purpleAmbrosiaUpgrades[key as keyof typeof blankSave['purpleAmbrosiaUpgrades']]
          return value === null ? [key, 0] : [key, value]
        })
      )
    }
  ).default(() => ({ ...blankSave.purpleAmbrosiaUpgrades })),

  purpleHoneyProgress: z.number().default(0),
  encabulatorOvercapToggle: z.boolean().default(false),
  purpleReactor: purpleReactorSchema.default(() => deepClone(blankSave.purpleReactor)),
  spentPurpleHoney: spentPurpleHoneySchema.default(() => deepClone(blankSave.spentPurpleHoney)),

  purpleReactorUpgrades: z.record(z.string(), z.number()).transform(
    (object) => {
      return Object.fromEntries(
        Object.keys(blankSave.purpleReactorUpgrades).map((key) => {
          const value = object[key]
            ?? blankSave.purpleReactorUpgrades[key as keyof typeof blankSave['purpleReactorUpgrades']]
          return value === null ? [key, 0] : [key, value]
        })
      )
    }
  ).default(() => ({ ...blankSave.purpleReactorUpgrades })),

  synthesisUpgrades: synthesisUpgradesSchema.default(() => deepClone(blankSave.synthesisUpgrades)),
  synthesisAutomationUnlocked: z.boolean().default(() => blankSave.synthesisAutomationUnlocked),
  synthesisAutomationEnabled: z.boolean().default(() => blankSave.synthesisAutomationEnabled),

  singChallengeTimer: z.number().default(() => blankSave.singChallengeTimer),

  lastExportedSave: z.number().default(() => blankSave.lastExportedSave),

  seed: z.number().array().prefault(() => blankSave.seed)
    .transform((value) => arrayExtend(value, 'seed'))
    .refine((value) => value.every((seed) => seed > Date.parse('2020-01-01T00:00:00Z') && seed < Date.now() + 1000)),

  stats: z.object({
    totalAddCodesUsed: z.number(),
    highestPurpleHoney: z.number().default(0),
    talismanShardsThisAscension: decimalSchema.prefault(() => blankSave.stats.talismanShardsThisAscension)
  }).default(() => deepClone(blankSave.stats)),

  purpleUpdateQuarkRefundAwarded: z.boolean().default(() => false)
})
