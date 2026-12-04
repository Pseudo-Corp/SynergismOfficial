import { getAchievementReward } from './Achievements'
import { autoLoadBlueberryLoadout, MAX_BLUEBERRY_LOADOUT_COUNT } from './BlueberryUpgrades'
import { CalcCorruptionStuff, calculateCubeBank } from './Calculate'
import { getMaxChallenges } from './Challenges'
import { canChangeCorruptions, isCorruptionUnlocked, maxCorruptionLevel, normalizeCorruptionLevel } from './Corruptions'
import { activeHappyHourBells } from './Event'
import { calculateAvailableRebornELO } from './Features/Ants/AntSacrifice/Rewards/ELO/RebornELO/lib/calculate'
import { toggleAutoAntSacrificeEnabled } from './Features/Ants/toggles/auto-sacrifice'
import { hepteractKeys, toggleAutomaticHepteracts } from './Hepteracts'
import { PCoinUpgradeEffects } from './PseudoCoinUpgrades'
import { reset } from './Reset'
import { RuneType } from './Runes'
import type { SingularityChallengeDataKeys } from './SingularityChallenges'
import { gameStages, synergismStageNumber } from './Statistics'
import { player, resetCheck } from './Synergism'
import {
  autoCubeUpgradesToggle,
  autoPlatonicUpgradesToggle,
  toggleautobuytesseract,
  toggleAutoChallengeRun,
  toggleautoopensCubes,
  toggleChallenges
} from './Toggles'
import { challengeExit } from './UpdateHTML'
import { nullPrototype, PerformanceNow } from './Utility'

const comparators = {
  '>=': (a: number, b: number) => a >= b,
  '>': (a: number, b: number) => a > b,
  '<=': (a: number, b: number) => a <= b,
  '<': (a: number, b: number) => a < b,
  '=': (a: number, b: number) => a === b,
  '!=': (a: number, b: number) => a !== b
}

export type Comparator = keyof typeof comparators

export const comparatorKeys = Object.keys(comparators) as Comparator[]

const numberRules = nullPrototype(
  {
    at: () => player.ascensionAttemptCounter,
    rt: () => player.ascensionCounterRealReal,
    sg: () => player.singularityCount,
    aag: () => player.runeLevels[RuneType.Antiquities],
    gs: () => synergismStageNumber(),
    cl: () => player.corruptions.used,
    hcl: () => player.corruptions.highestCleared,
    cb: () => calculateCubeBank(),
    hb: () => activeHappyHourBells()
  } satisfies Record<string, () => number>
)

const legacyTimerRules: Record<string, { rule: 'at' | 'rt'; requiresC10: boolean }> = {
  t: { rule: 'at', requiresC10: true },
  srt: { rule: 'rt', requiresC10: false }
}

export const completionChallenges = Array.from({ length: 15 }, (_, i) => i + 1)

const completionIds: Record<string, number> = Object.fromEntries(
  completionChallenges.map((challenge) => [`c${challenge}`, challenge])
)

export const maxedChallenges = Array.from({ length: 14 }, (_, i) => i + 1)

const maxedIds: Record<string, number> = Object.fromEntries(
  maxedChallenges.map((challenge) => [`m${challenge}`, challenge])
)

const cubeStallIds = {
  sc: 'wowCubes',
  st: 'wowTesseracts',
  sh: 'wowHypercubes',
  sp: 'wowPlatonicCubes',
  shp: 'wowHepteracts'
} as const

export type CubeRateKey = typeof cubeStallIds[keyof typeof cubeStallIds]

export const cubeRateKeys = Object.values(cubeStallIds)

const cubeStallShortIds = Object.fromEntries(
  Object.entries(cubeStallIds).map(([short, key]) => [key, short])
) as Record<CubeRateKey, keyof typeof cubeStallIds>

const cubeRateSampleInterval = 1

type StallCondition = Extract<AutoAscendCondition, { rule: 'stall' }>

const cubeRateTrackers = new Map<string, { rate: number; at: number }>()

let lastCubeRateSample = Number.NEGATIVE_INFINITY

const cubeRateTrackerKey = ({ cube, tolerance }: StallCondition) => `${cube}@${tolerance}`

export const resetCubeRateTracking = () => {
  cubeRateTrackers.clear()
  lastCubeRateSample = Number.NEGATIVE_INFINITY
}

const stallConditions = (expr: AutoAscendExpr | null): StallCondition[] => {
  if (expr === null) {
    return []
  }
  if (expr.type === 'rule') {
    return expr.condition.rule === 'stall' ? [expr.condition] : []
  }
  return expr.children.flatMap(stallConditions)
}

const sampleCubeRates = () => {
  const now = player.ascensionCounterRealReal
  if (now - lastCubeRateSample < cubeRateSampleInterval) {
    return
  }
  lastCubeRateSample = now
  const gains = CalcCorruptionStuff()
  const time = player.ascensionCounter === 0 ? 1 : player.ascensionCounter
  for (const rule of autoAscendRules.list) {
    for (const condition of [...stallConditions(rule.condition), ...stallConditions(rule.exception)]) {
      const key = cubeRateTrackerKey(condition)
      const tracker = cubeRateTrackers.get(key) ?? { rate: 0, at: 0 }
      cubeRateTrackers.set(key, tracker)
      const rate = gains[condition.cube] / time
      if (rate > tracker.rate * (1 + condition.tolerance / 100)) {
        tracker.rate = rate
        tracker.at = now
      }
    }
  }
}

const cubeRateStallSeconds = (condition: StallCondition) => {
  const tracker = cubeRateTrackers.get(cubeRateTrackerKey(condition))
  return tracker === undefined ? 0 : player.ascensionCounterRealReal - tracker.at
}

const challengeCompletionValue = (challenge: number) =>
  challenge === 15 ? player.challenge15Exponent : player.challengecompletions[challenge]

const isGameStage = (value: number) => Number.isInteger(value) && value >= 0 && value < gameStages().length

const challengeRules = nullPrototype(
  {
    tc: { current: () => player.currentChallenge.transcension, challenges: [1, 2, 3, 4, 5] },
    rc: { current: () => player.currentChallenge.reincarnation, challenges: [6, 7, 8, 9, 10] },
    ac: { current: () => player.currentChallenge.ascension, challenges: [11, 12, 13, 14, 15] }
  } satisfies Record<string, { current: () => number; challenges: number[] }>
)

export type EqualityComparator = '=' | '!='

export const equalityComparatorKeys: EqualityComparator[] = ['=', '!=']

const booleanRules = nullPrototype(
  {
    ch: () =>
      player.currentChallenge.transcension !== 0
      || player.currentChallenge.reincarnation !== 0
      || player.currentChallenge.ascension !== 0,
    tch: () => player.currentChallenge.transcension !== 0,
    rch: () => player.currentChallenge.reincarnation !== 0,
    ach: () => player.currentChallenge.ascension !== 0,
    elo: () => calculateAvailableRebornELO() < 0.001,
    x: () => player.insideSingularityChallenge
  } satisfies Record<string, () => boolean>
)

const exaltIds = {
  nsu: 'noSingularityUpgrades',
  occ: 'oneChallengeCap',
  noc: 'noOcteracts',
  la: 'limitedAscensions',
  nau: 'noAmbrosiaUpgrades',
  nqu: 'noQuarkUpgrades',
  lt: 'limitedTime',
  sp: 'sadisticPrequel',
  tls: 'taxmanLastStand',
  bd: 'barDependence'
} satisfies Record<string, SingularityChallengeDataKeys>

const exaltShortIds = Object.fromEntries(
  Object.entries(exaltIds).map(([short, key]) => [key, short])
) as Record<SingularityChallengeDataKeys, keyof typeof exaltIds>

export type NumberRuleKey = keyof typeof numberRules
export type BooleanRuleKey = keyof typeof booleanRules
export type ChallengeRuleKey = keyof typeof challengeRules

export const numberRuleKeys = Object.keys(numberRules) as NumberRuleKey[]
export const booleanRuleKeys = Object.keys(booleanRules) as BooleanRuleKey[]
export const challengeRuleKeys = Object.keys(challengeRules) as ChallengeRuleKey[]
export const challengeRuleChallenges = (key: ChallengeRuleKey): readonly number[] => challengeRules[key].challenges
export const exaltKeys: SingularityChallengeDataKeys[] = Object.values(exaltIds)

export type AutoAscendCondition =
  | { rule: NumberRuleKey; op: Comparator; value: number }
  | { rule: 'cc'; challenge: number; op: Comparator; value: number }
  | { rule: 'mc'; challenge: number; value: boolean }
  | { rule: 'stall'; cube: CubeRateKey; tolerance: number; op: Comparator; value: number }
  | { rule: ChallengeRuleKey; op: EqualityComparator; value: number }
  | { rule: BooleanRuleKey; value: boolean }
  | { rule: 'exalt'; value: SingularityChallengeDataKeys }

export const ruleVariableKeys: AutoAscendCondition['rule'][] = [
  'cc',
  'mc',
  'stall',
  ...numberRuleKeys,
  ...challengeRuleKeys,
  ...booleanRuleKeys,
  'exalt'
]

export type AutoAscendExpr =
  | { type: 'rule'; condition: AutoAscendCondition }
  | { type: 'and'; children: AutoAscendExpr[] }
  | { type: 'or'; children: AutoAscendExpr[] }

export const ascensionChallenges = [11, 12, 13, 14, 15] as const

export type AscensionChallenge = typeof ascensionChallenges[number]

export type AutoAscendProtocol =
  | { type: 'ascend' }
  | { type: 'ascensionChallenge'; challenge: AscensionChallenge }
  | { type: 'nextAscensionChallenge' }
  | { type: 'corruption'; level: number }
  | { type: 'corruptionLoadout'; slot: number }
  | { type: 'corruptionUnlocked' }
  | { type: 'corruptionCleared' }
  | { type: 'corruptionClimb'; amount: number }
  | { type: 'corruptionDowngrade'; amount: number }
  | { type: 'corruptionCleanse' }
  | { type: 'corruptionBest'; cube: CubeRateKey; runs: number }

type CorruptionProtocol = Exclude<
  AutoAscendProtocol,
  { type: 'ascend' | 'ascensionChallenge' | 'nextAscensionChallenge' }
>

const protocolModifierIds = {
  as: 'antSacrifice',
  cs: 'challengeSweep',
  co: 'cubeOpens',
  tb: 'tesseractBuildings',
  cu: 'cubeUpgrades',
  pu: 'platonicUpgrades',
  ha: 'hepteracts'
} as const

export type ProtocolModifierKey = typeof protocolModifierIds[keyof typeof protocolModifierIds]
export type ProtocolModifiers = Partial<Record<ProtocolModifierKey, boolean>>

export const protocolModifierKeys = Object.values(protocolModifierIds)

const protocolModifierShortIds = Object.fromEntries(
  Object.entries(protocolModifierIds).map(([short, key]) => [key, short])
) as Record<ProtocolModifierKey, keyof typeof protocolModifierIds>

const protocolModifierUnlocks: Record<ProtocolModifierKey, () => boolean> = {
  antSacrifice: () => getAchievementReward('autoAntSacrifice'),
  challengeSweep: () => player.researches[150] > 0,
  cubeOpens: () => player.highestSingularityCount >= 10,
  tesseractBuildings: () => player.researches[190] > 0,
  cubeUpgrades: () => player.highestSingularityCount >= 50,
  platonicUpgrades: () => player.highestSingularityCount >= 50,
  hepteracts: () => player.highestSingularityCount >= 1
}

export const isProtocolModifierUnlocked = (key: ProtocolModifierKey) => protocolModifierUnlocks[key]()

const autoOpenCubeKeys = [
  'autoOpenCubes',
  'autoOpenTesseracts',
  'autoOpenHypercubes',
  'autoOpenPlatonicsCubes'
] as const

const protocolModifierSetters: Record<ProtocolModifierKey, (enabled: boolean) => void> = {
  antSacrifice: (enabled) => {
    if (player.ants.toggles.autoSacrificeEnabled !== enabled) {
      toggleAutoAntSacrificeEnabled()
    }
  },
  challengeSweep: (enabled) => {
    if (player.autoChallengeRunning !== enabled) {
      toggleAutoChallengeRun()
    }
  },
  cubeOpens: (enabled) => {
    autoOpenCubeKeys.forEach((key, index) => {
      if (player[key] !== enabled) {
        toggleautoopensCubes(index + 1)
      }
    })
  },
  tesseractBuildings: (enabled) => {
    if (player.tesseractAutoBuyerToggle !== enabled) {
      toggleautobuytesseract()
    }
  },
  cubeUpgrades: (enabled) => {
    player.autoCubeUpgradesToggle = enabled
    autoCubeUpgradesToggle(false)
  },
  platonicUpgrades: (enabled) => {
    player.autoPlatonicUpgradesToggle = enabled
    autoPlatonicUpgradesToggle(false)
  },
  hepteracts: (enabled) => {
    for (const hept of hepteractKeys) {
      toggleAutomaticHepteracts(hept, enabled)
    }
  }
}

export const isAutoAscendUnlocked = () => player.highestSingularityCount > 0 || player.cubeUpgrades[10] > 0

export const isCorruptionLoadoutUnlocked = () => isAutoAscendUnlocked() && isCorruptionUnlocked()

export const isAutoAscendRunning = () => player.autoAscend && player.unlocks.ascensions && isAutoAscendUnlocked()

export const isAmbrosiaLoadoutUnlocked = () => player.singularityChallenges.noSingularityUpgrades.completions > 0

export const baseCorruptionLoadoutSlots = 8
export const maxCorruptionLoadoutSlots = 16

export const corruptionLoadoutSlots = Array.from({ length: maxCorruptionLoadoutSlots }, (_, i) => i + 1)

export const getCorruptionLoadoutSlotCount = () =>
  Math.min(maxCorruptionLoadoutSlots, baseCorruptionLoadoutSlots + PCoinUpgradeEffects.CORRUPTION_LOADOUT_SLOT_QOL)

const loadoutOpMinimums = { '=': 0, '+': 1, '-': 1 } as const

export type LoadoutOp = keyof typeof loadoutOpMinimums

export const loadoutOps = Object.keys(loadoutOpMinimums) as LoadoutOp[]

export const loadoutOpMinimum = (op: LoadoutOp) => loadoutOpMinimums[op]

export type LoadoutWrite = { slot: number; op: LoadoutOp; value: number }

export const ruleWriteActions = ['enable', 'disable', 'cooldown', 'clearCooldown'] as const

export type RuleWriteAction = typeof ruleWriteActions[number]

export type RuleWrite =
  | { slot: number; action: Exclude<RuleWriteAction, 'cooldown'> }
  | { slot: number; action: 'cooldown'; seconds: number }

export type AutoAscendRule = {
  name: string
  condition: AutoAscendExpr
  exception: AutoAscendExpr | null
  protocol: AutoAscendProtocol
  modifiers: ProtocolModifiers
  loadouts: LoadoutWrite[]
  ruleWrites: RuleWrite[]
  ambrosiaLoadout: number | null
  cooldown: number
  disabled: boolean
}

export const isChallengeCondition = (
  c: AutoAscendCondition
): c is Extract<AutoAscendCondition, { rule: ChallengeRuleKey }> => Object.hasOwn(challengeRules, c.rule)

const nonCorruptionProtocolTypes = new Set<AutoAscendProtocol['type']>([
  'ascend',
  'ascensionChallenge',
  'nextAscensionChallenge'
])

export const isCorruptionProtocolType = (type: AutoAscendProtocol['type']) => !nonCorruptionProtocolTypes.has(type)

export const affectsCorruptions = (rule: AutoAscendRule) =>
  isCorruptionProtocolType(rule.protocol.type) || rule.loadouts.length > 0

export type AutoAscendRuleStatus = 'off' | 'locked' | 'waiting' | 'excepted' | 'cooldown' | 'needsC10' | 'ready'

const ruleCooldowns = new WeakMap<AutoAscendRule, { endsAt: number; forced: boolean }>()

export const autoAscendRuleCooldownRemaining = (rule: AutoAscendRule) => {
  const cooldown = ruleCooldowns.get(rule)
  return cooldown === undefined ? 0 : Math.max(0, (cooldown.endsAt - PerformanceNow()) / 1000)
}

export const isAutoAscendRuleCooldownForced = (rule: AutoAscendRule) => ruleCooldowns.get(rule)?.forced === true

export const autoAscendRuleStatus = (rule: AutoAscendRule): AutoAscendRuleStatus => {
  if (rule.disabled) {
    return 'off'
  }
  if (affectsCorruptions(rule) && !canChangeCorruptions()) {
    return 'locked'
  }
  if (!evaluateExpr(rule.condition)) {
    return 'waiting'
  }
  if (rule.exception !== null && evaluateExpr(rule.exception)) {
    return 'excepted'
  }
  if (autoAscendRuleCooldownRemaining(rule) > 0) {
    return 'cooldown'
  }
  if (
    rule.protocol.type !== 'ascend'
    && rule.protocol.type !== 'ascensionChallenge'
    && rule.protocol.type !== 'nextAscensionChallenge'
    && player.challengecompletions[10] === 0
    && player.currentChallenge.ascension === 0
    && normalizeCorruptionLevel(corruptionProtocolLevel(rule.protocol)) > player.corruptions.used
  ) {
    return 'needsC10'
  }
  return 'ready'
}

const isRuleActive = (rule: AutoAscendRule) => autoAscendRuleStatus(rule) === 'ready'

export const evaluateCondition = (c: AutoAscendCondition): boolean => {
  if (c.rule === 'exalt') {
    return player.singularityChallenges[c.value].enabled
  }
  if (isChallengeCondition(c)) {
    return comparators[c.op](challengeRules[c.rule].current(), c.value)
  }
  if (c.rule === 'cc') {
    return comparators[c.op](challengeCompletionValue(c.challenge), c.value)
  }
  if (c.rule === 'mc') {
    return (player.challengecompletions[c.challenge] >= getMaxChallenges(c.challenge)) === c.value
  }
  if (c.rule === 'stall') {
    return comparators[c.op](cubeRateStallSeconds(c), c.value)
  }
  if ('op' in c) {
    return comparators[c.op](numberRules[c.rule](), c.value)
  }
  return booleanRules[c.rule]() === c.value
}

const evaluateExpr = (expr: AutoAscendExpr): boolean => {
  switch (expr.type) {
    case 'rule':
      return evaluateCondition(expr.condition)
    case 'and':
      return expr.children.every(evaluateExpr)
    case 'or':
      return expr.children.some(evaluateExpr)
    default: {
      const unreachable: never = expr
      return unreachable
    }
  }
}

export const maxComparisonsPerExpr = 16
export const maxRuleNameLength = 20
export const invalidRuleNameCharacter = /[^\x20-\x7e]/
const maxRuleLength = 1024

const countComparisons = (expr: AutoAscendExpr): number =>
  expr.type === 'rule' ? 1 : expr.children.reduce((sum, child) => sum + countComparisons(child), 0)

export const normalizeExpr = (expr: AutoAscendExpr): AutoAscendExpr | null => {
  if (expr.type === 'rule') {
    return expr
  }
  const children = expr.children
    .map(normalizeExpr)
    .filter((child) => child !== null)
    .flatMap((child) => child.type === expr.type ? child.children : [child])
  if (children.length === 0) {
    return null
  }
  if (children.length === 1) {
    return children[0]
  }
  return { type: expr.type, children }
}

type RuleParseErrorCode =
  | 'unexpectedToken'
  | 'unknownRule'
  | 'unknownExalt'
  | 'expectedComparator'
  | 'expectedNumber'
  | 'expectedEquality'
  | 'invalidChallenge'
  | 'invalidStage'
  | 'invalidTolerance'
  | 'unclosedParen'
  | 'expectedProtocol'
  | 'unknownProtocol'
  | 'invalidProtocolValue'
  | 'unknownModifier'
  | 'invalidModifierValue'
  | 'duplicateModifier'
  | 'invalidLoadout'
  | 'duplicateLoadout'
  | 'invalidRuleWrite'
  | 'duplicateRuleWrite'
  | 'invalidAmbrosiaLoadout'
  | 'invalidCooldown'
  | 'tooManyComparisons'
  | 'invalidName'
  | 'nameTooLong'
  | 'nameNotAscii'
  | 'ruleTooLong'

export class RuleParseError extends Error {
  constructor (readonly code: RuleParseErrorCode, readonly column: number, readonly line = 0) {
    super(code)
  }
}

const identifierPattern = /^[a-z]/
const tokenPattern =
  /\s*("(?:[^"\\\r\n]|\\.)*"|\d+(?:\.\d+)?(?:e[+-]?\d+)?|[a-z][a-z0-9]*|>=|<=|!=|[<>=&|!():~+,#@-])\s*/iy

const tokenize = (text: string) => {
  const tokens: { text: string; column: number }[] = []
  tokenPattern.lastIndex = 0
  while (tokenPattern.lastIndex < text.length) {
    const start = tokenPattern.lastIndex
    const match = tokenPattern.exec(text)
    if (match === null) {
      throw new RuleParseError('unexpectedToken', start + text.slice(start).search(/\S/))
    }
    const token = match[1]
    tokens.push({
      text: token.startsWith('"') ? token : token.toLowerCase(),
      column: match.index + match[0].indexOf(token)
    })
  }
  return tokens
}

const isNumberRule = (id: string): id is NumberRuleKey => Object.hasOwn(numberRules, id)
const isChallengeRule = (id: string): id is ChallengeRuleKey => Object.hasOwn(challengeRules, id)
const isBooleanRule = (id: string): id is BooleanRuleKey => Object.hasOwn(booleanRules, id)
const isComparator = (id: string): id is Comparator => Object.hasOwn(comparators, id)
const isModifierId = (id: string): id is keyof typeof protocolModifierIds => Object.hasOwn(protocolModifierIds, id)
const isLoadoutOp = (id: string): id is LoadoutOp => Object.hasOwn(loadoutOpMinimums, id)
const isCubeStallId = (id: string): id is keyof typeof cubeStallIds => Object.hasOwn(cubeStallIds, id)
const isExaltId = (id: string): id is keyof typeof exaltIds => Object.hasOwn(exaltIds, id)
const isAscensionChallenge = (n: number): n is AscensionChallenge =>
  (ascensionChallenges as readonly number[]).includes(n)

const slotIdPattern = /^([sr])(\d+)$/

const parseSlot = (prefix: 's' | 'r', id: string, slotCount: number) => {
  const match = slotIdPattern.exec(id)
  if (match === null || match[1] !== prefix) {
    return null
  }
  const slot = Number(match[2])
  return slot >= 1 && slot <= slotCount ? slot : Number.NaN
}

const corruptionKeywordProtocols = {
  max: 'corruptionUnlocked',
  clr: 'corruptionCleared',
  cln: 'corruptionCleanse'
} as const

const parseRuleName = (token: string, column: number) => {
  let name: unknown
  try {
    name = JSON.parse(token)
  } catch {
    throw new RuleParseError('invalidName', column)
  }
  if (typeof name !== 'string') {
    throw new RuleParseError('invalidName', column)
  }
  const trimmed = name.trim()
  if (trimmed.length > maxRuleNameLength) {
    throw new RuleParseError('nameTooLong', column)
  }
  return trimmed
}

export const parseRule = (text: string, loadoutSlotCount = getCorruptionLoadoutSlotCount()): AutoAscendRule => {
  if (text.length > maxRuleLength) {
    throw new RuleParseError('ruleTooLong', maxRuleLength)
  }

  const tokens = tokenize(text)
  let i = 0

  const peek = () => tokens[i]?.text ?? ''
  const fail = (code: RuleParseErrorCode): never => {
    throw new RuleParseError(code, tokens[i]?.column ?? text.length)
  }

  const parseGroup = (
    symbol: '&' | '|',
    type: 'and' | 'or',
    parseChild: () => AutoAscendExpr
  ): AutoAscendExpr => {
    const children = [parseChild()]
    while (peek() === symbol) {
      i++
      children.push(parseChild())
    }
    if (children.length === 1) {
      return children[0]
    }
    return { type, children: children.flatMap((child) => child.type === type ? child.children : [child]) }
  }

  const parseComparison = (isValid: (value: number) => boolean, code: RuleParseErrorCode) => {
    const op = peek()
    if (!isComparator(op)) {
      return fail('expectedComparator')
    }
    i++
    const value = Number(peek())
    if (peek() === '' || !isValid(value)) {
      return fail(code)
    }
    i++
    return { op, value }
  }

  const parseCondition = (): AutoAscendCondition => {
    const negated = peek() === '!'
    if (negated) {
      i++
    }
    const id = peek()

    if (id === 'x' && !negated && tokens[i + 1]?.text === '=') {
      i += 2
      const exalt = peek()
      if (!isExaltId(exalt)) {
        return fail('unknownExalt')
      }
      i++
      return { rule: 'exalt', value: exaltIds[exalt] }
    }

    if (isBooleanRule(id)) {
      i++
      return { rule: id, value: !negated }
    }

    if (Object.hasOwn(maxedIds, id)) {
      i++
      return { rule: 'mc', challenge: maxedIds[id], value: !negated }
    }

    if (!negated && isChallengeRule(id)) {
      i++
      const op = peek()
      if (op !== '=' && op !== '!=') {
        return fail('expectedEquality')
      }
      i++
      const value = Number(peek())
      if (peek() === '' || !challengeRules[id].challenges.includes(value)) {
        return fail('invalidChallenge')
      }
      i++
      return { rule: id, op, value }
    }

    if (!negated && Object.hasOwn(completionIds, id)) {
      i++
      return { rule: 'cc', challenge: completionIds[id], ...parseComparison(Number.isFinite, 'expectedNumber') }
    }

    if (!negated && isCubeStallId(id)) {
      i++
      const comparison = parseComparison(Number.isFinite, 'expectedNumber')
      let tolerance = 0
      if (peek() === '@') {
        i++
        tolerance = Number(peek())
        if (peek() === '' || !Number.isFinite(tolerance) || tolerance < 0) {
          return fail('invalidTolerance')
        }
        i++
      }
      return { rule: 'stall', cube: cubeStallIds[id], tolerance, ...comparison }
    }

    if (!negated && isNumberRule(id)) {
      i++
      const comparison = id === 'gs'
        ? parseComparison(isGameStage, 'invalidStage')
        : parseComparison(Number.isFinite, 'expectedNumber')
      return { rule: id, ...comparison }
    }

    return fail(identifierPattern.test(id) ? 'unknownRule' : 'unexpectedToken')
  }

  const parseFactor = (): AutoAscendExpr => {
    if (peek() === '(') {
      i++
      const expr = parseOr()
      if (peek() !== ')') {
        return fail('unclosedParen')
      }
      i++
      return expr
    }
    if (Object.hasOwn(legacyTimerRules, peek())) {
      const { rule, requiresC10 } = legacyTimerRules[peek()]
      i++
      const timer: AutoAscendExpr = {
        type: 'rule',
        condition: { rule, ...parseComparison(Number.isFinite, 'expectedNumber') }
      }
      return requiresC10
        ? {
          type: 'and',
          children: [timer, { type: 'rule', condition: { rule: 'cc', challenge: 10, op: '>=', value: 1 } }]
        }
        : timer
    }
    return { type: 'rule', condition: parseCondition() }
  }

  const parseAnd = () => parseGroup('&', 'and', parseFactor)
  const parseOr = (): AutoAscendExpr => parseGroup('|', 'or', parseAnd)

  const parseProtocol = (): AutoAscendProtocol => {
    const id = peek()
    if (id === 'asc') {
      i++
      return { type: 'ascend' }
    }
    if (id !== 'c' && id !== 'l') {
      return fail(id === '' ? 'expectedProtocol' : 'unknownProtocol')
    }
    i++

    if (id === 'l' && (peek() === '+' || peek() === '-')) {
      const type = peek() === '+' ? 'corruptionClimb' : 'corruptionDowngrade'
      i++
      const amount = Number(peek())
      if (peek() === '' || !Number.isInteger(amount) || amount < 1) {
        return fail('invalidProtocolValue')
      }
      i++
      return { type, amount }
    }

    if (peek() !== '=') {
      return fail('unexpectedToken')
    }
    i++
    const value = peek()

    if (id === 'c') {
      if (value === 'next') {
        i++
        return { type: 'nextAscensionChallenge' }
      }
      const challenge = Number(value)
      if (value === '' || !isAscensionChallenge(challenge)) {
        return fail('invalidProtocolValue')
      }
      i++
      return { type: 'ascensionChallenge', challenge }
    }

    if (value === 'best') {
      i++
      if (peek() !== '(') {
        return fail('unexpectedToken')
      }
      i++
      const cube = peek()
      if (!isCubeStallId(cube)) {
        return fail('invalidProtocolValue')
      }
      i++
      if (peek() !== ',') {
        return fail('unexpectedToken')
      }
      i++
      const runs = Number(peek())
      if (peek() === '' || !Number.isInteger(runs) || runs < 1) {
        return fail('invalidProtocolValue')
      }
      i++
      if (peek() !== ')') {
        return fail('unclosedParen')
      }
      i++
      return { type: 'corruptionBest', cube: cubeStallIds[cube], runs }
    }

    if (value === 'max' || value === 'clr' || value === 'cln') {
      i++
      return { type: corruptionKeywordProtocols[value] }
    }

    const slot = parseSlot('s', value, loadoutSlotCount)
    if (slot !== null) {
      if (Number.isNaN(slot)) {
        return fail('invalidLoadout')
      }
      i++
      return { type: 'corruptionLoadout', slot }
    }

    const level = Number(value)
    if (value === '' || !Number.isInteger(level) || level < 0) {
      return fail('invalidProtocolValue')
    }
    i++
    return { type: 'corruption', level }
  }

  const parseLimitedExpr = () => {
    const column = tokens[i]?.column ?? text.length
    const expr = parseOr()
    if (countComparisons(expr) > maxComparisonsPerExpr) {
      throw new RuleParseError('tooManyComparisons', column)
    }
    return expr
  }

  const disabled = peek() === '#'
  if (disabled) {
    i++
  }

  let name = ''
  if (peek().startsWith('"')) {
    name = parseRuleName(peek(), tokens[i].column)
    i++
  }

  const condition = parseLimitedExpr()
  let exception: AutoAscendExpr | null = null
  if (peek() === '~') {
    i++
    exception = parseLimitedExpr()
  }
  if (peek() !== ':') {
    fail(i < tokens.length ? 'unexpectedToken' : 'expectedProtocol')
  }
  i++
  const protocol = parseProtocol()
  const modifiers: ProtocolModifiers = {}
  const loadouts: LoadoutWrite[] = []
  const ruleWrites: RuleWrite[] = []
  let ambrosiaLoadout: number | null = null
  let cooldown: number | null = null
  while (peek() === ',') {
    i++
    const id = peek()
    if (id === 'cd') {
      if (cooldown !== null) {
        fail('duplicateModifier')
      }
      i++
      if (peek() !== '=') {
        fail('unexpectedToken')
      }
      i++
      const seconds = Number(peek())
      if (peek() === '' || !Number.isFinite(seconds) || seconds < 0) {
        fail('invalidCooldown')
      }
      i++
      cooldown = seconds
      continue
    }
    if (id === 'al') {
      if (ambrosiaLoadout !== null) {
        fail('duplicateModifier')
      }
      i++
      if (peek() !== '=') {
        fail('unexpectedToken')
      }
      i++
      const slot = Number(peek())
      if (peek() === '' || !Number.isInteger(slot) || slot < 1 || slot > MAX_BLUEBERRY_LOADOUT_COUNT) {
        fail('invalidAmbrosiaLoadout')
      }
      i++
      ambrosiaLoadout = slot
      continue
    }
    const ruleSlot = parseSlot('r', id, loadoutSlotCount)
    if (ruleSlot !== null) {
      if (Number.isNaN(ruleSlot)) {
        fail('invalidRuleWrite')
      }
      if (ruleWrites.some((write) => write.slot === ruleSlot)) {
        fail('duplicateRuleWrite')
      }
      i++
      if (peek() !== '=') {
        fail('unexpectedToken')
      }
      i++
      const value = peek()
      if (value === '1' || value === '0') {
        i++
        ruleWrites.push({ slot: ruleSlot, action: value === '1' ? 'enable' : 'disable' })
        continue
      }
      if (value !== 'cd') {
        fail('invalidRuleWrite')
      }
      i++
      if (peek() !== '(') {
        ruleWrites.push({ slot: ruleSlot, action: 'clearCooldown' })
        continue
      }
      i++
      const seconds = Number(peek())
      if (peek() === '' || !Number.isFinite(seconds) || seconds < 0) {
        fail('invalidRuleWrite')
      }
      i++
      if (peek() !== ')') {
        fail('unclosedParen')
      }
      i++
      ruleWrites.push({ slot: ruleSlot, action: 'cooldown', seconds })
      continue
    }
    const slot = parseSlot('s', id, loadoutSlotCount)
    if (slot !== null) {
      if (Number.isNaN(slot)) {
        fail('invalidLoadout')
      }
      if (loadouts.some((write) => write.slot === slot)) {
        fail('duplicateLoadout')
      }
      i++
      const op = peek()
      if (!isLoadoutOp(op)) {
        return fail('unexpectedToken')
      }
      i++
      const value = Number(peek())
      if (peek() === '' || !Number.isInteger(value) || value < loadoutOpMinimums[op]) {
        fail('invalidLoadout')
      }
      i++
      loadouts.push({ slot, op, value })
      continue
    }
    if (!isModifierId(id)) {
      fail('unknownModifier')
    }
    const key = protocolModifierIds[id as keyof typeof protocolModifierIds]
    if (modifiers[key] !== undefined) {
      fail('duplicateModifier')
    }
    i++
    if (peek() !== '=') {
      fail('unexpectedToken')
    }
    i++
    if (peek() !== '1' && peek() !== '0') {
      fail('invalidModifierValue')
    }
    modifiers[key] = peek() === '1'
    i++
  }
  if (i < tokens.length) {
    fail('unexpectedToken')
  }
  return {
    name,
    condition,
    exception,
    protocol,
    modifiers,
    loadouts,
    ruleWrites,
    ambrosiaLoadout,
    cooldown: cooldown ?? 0,
    disabled
  }
}

export const parseRules = (text: string): AutoAscendRule[] => {
  const lines = text.split(/\r?\n/)
    .map((line, index) => ({ line: line.trim(), index }))
    .filter(({ line }) => line !== '')

  return lines.map(({ line, index }) => {
    try {
      const rule = parseRule(line)
      if (invalidRuleNameCharacter.test(rule.name)) {
        throw new RuleParseError('nameNotAscii', line.indexOf('"'))
      }
      return rule
    } catch (error) {
      if (error instanceof RuleParseError) {
        throw new RuleParseError(error.code, error.column, index + 1)
      }
      throw error
    }
  })
}

const parseSavedRules = (text: string): AutoAscendRule[] =>
  text.split('\n').flatMap((line) => {
    try {
      return line === '' ? [] : [parseRule(line, maxCorruptionLoadoutSlots)]
    } catch {
      return []
    }
  }).slice(0, maxCorruptionLoadoutSlots)

export const defaultAutoAscendRuleText = [
  '"Challenge 10" c10>=1:asc',
  '#"In-game Seconds" c10>=1&at>=15:asc',
  '#"Real Seconds" c10>=1&rt>=15:asc',
  '#"Climb Corruption" c10>=1:l+1',
  '#"Declimb Corruption" c10=0&rt>=15:l-1'
].join('\n')

export const defaultAutoAscendRules = () => parseRules(defaultAutoAscendRuleText)

const printCondition = (condition: AutoAscendCondition): string => {
  if (condition.rule === 'exalt') {
    return `x=${exaltShortIds[condition.value]}`
  }
  if (condition.rule === 'cc') {
    return `c${condition.challenge}${condition.op}${condition.value}`
  }
  if (condition.rule === 'mc') {
    return `${condition.value ? '' : '!'}m${condition.challenge}`
  }
  if (condition.rule === 'stall') {
    const tolerance = condition.tolerance === 0 ? '' : `@${condition.tolerance}`
    return `${cubeStallShortIds[condition.cube]}${condition.op}${condition.value}${tolerance}`
  }
  if ('op' in condition) {
    return `${condition.rule}${condition.op}${condition.value}`
  }
  return condition.value ? condition.rule : `!${condition.rule}`
}

const printExpr = (expr: AutoAscendExpr, parent?: 'and' | 'or'): string => {
  switch (expr.type) {
    case 'rule':
      return printCondition(expr.condition)
    case 'and':
      return expr.children.map((child) => printExpr(child, 'and')).join('&')
    case 'or': {
      const text = expr.children.map((child) => printExpr(child, 'or')).join('|')
      return parent === 'and' ? `(${text})` : text
    }
    default: {
      const unreachable: never = expr
      return unreachable
    }
  }
}

const printProtocol = (protocol: AutoAscendProtocol): string => {
  switch (protocol.type) {
    case 'ascend':
      return 'asc'
    case 'ascensionChallenge':
      return `c=${protocol.challenge}`
    case 'nextAscensionChallenge':
      return 'c=next'
    case 'corruption':
      return `l=${protocol.level}`
    case 'corruptionLoadout':
      return `l=s${protocol.slot}`
    case 'corruptionUnlocked':
      return 'l=max'
    case 'corruptionCleared':
      return 'l=clr'
    case 'corruptionClimb':
      return `l+${protocol.amount}`
    case 'corruptionDowngrade':
      return `l-${protocol.amount}`
    case 'corruptionCleanse':
      return 'l=cln'
    case 'corruptionBest':
      return `l=best(${cubeStallShortIds[protocol.cube]},${protocol.runs})`
    default: {
      const unreachable: never = protocol
      return unreachable
    }
  }
}

const printRuleWrite = (write: RuleWrite) => {
  switch (write.action) {
    case 'enable':
      return `,r${write.slot}=1`
    case 'disable':
      return `,r${write.slot}=0`
    case 'cooldown':
      return `,r${write.slot}=cd(${write.seconds})`
    case 'clearCooldown':
      return `,r${write.slot}=cd`
    default: {
      const unreachable: never = write
      return unreachable
    }
  }
}

export const printRule = (rule: AutoAscendRule) => {
  const disabled = rule.disabled ? '#' : ''
  const name = rule.name === '' ? '' : `${JSON.stringify(rule.name)} `
  const exception = rule.exception === null ? '' : `~${printExpr(rule.exception)}`
  const modifiers = protocolModifierKeys
    .filter((key) => rule.modifiers[key] !== undefined)
    .map((key) => `,${protocolModifierShortIds[key]}=${rule.modifiers[key] ? 1 : 0}`)
    .join('')
  const loadouts = rule.loadouts.map(({ slot, op, value }) => `,s${slot}${op}${value}`).join('')
  const ruleWrites = rule.ruleWrites.map(printRuleWrite).join('')
  const ambrosiaLoadout = rule.ambrosiaLoadout === null ? '' : `,al=${rule.ambrosiaLoadout}`
  const cooldown = rule.cooldown === 0 ? '' : `,cd=${rule.cooldown}`
  return `${disabled}${name}${printExpr(rule.condition)}${exception}:${
    printProtocol(rule.protocol)
  }${loadouts}${ruleWrites}${modifiers}${ambrosiaLoadout}${cooldown}`
}

export const printRules = (rules: AutoAscendRule[]) => rules.map(printRule).join('\n')

const remapRuleWrites = (rules: AutoAscendRule[], newIndex: (index: number) => number | null) => {
  for (const rule of rules) {
    rule.ruleWrites = rule.ruleWrites.reduce<RuleWrite[]>((writes, write) => {
      const index = newIndex(write.slot - 1)
      if (index !== null) {
        writes.push({ ...write, slot: index + 1 })
      }
      return writes
    }, [])
  }
}

export const autoAscendRules = {
  list: new Array<AutoAscendRule>(),

  load () {
    autoAscendRules.set(parseSavedRules(player.autoAscendRules))
  },

  set (rules: AutoAscendRule[]) {
    autoAscendRules.list = rules
    player.autoAscendRules = printRules(autoAscendRules.list)
  },

  add (rule: AutoAscendRule) {
    autoAscendRules.list.push(rule)
    player.autoAscendRules = printRules(autoAscendRules.list)
  },

  replace (index: number, rule: AutoAscendRule) {
    autoAscendRules.list[index] = rule
    player.autoAscendRules = printRules(autoAscendRules.list)
  },

  move (index: number, target: number) {
    autoAscendRules.list.splice(target, 0, ...autoAscendRules.list.splice(index, 1))
    remapRuleWrites(autoAscendRules.list, (i) => {
      if (i === index) {
        return target
      }
      if (index < i && i <= target) {
        return i - 1
      }
      if (target <= i && i < index) {
        return i + 1
      }
      return i
    })
    player.autoAscendRules = printRules(autoAscendRules.list)
  },

  setDisabled (index: number, disabled: boolean) {
    autoAscendRules.list[index].disabled = disabled
    player.autoAscendRules = printRules(autoAscendRules.list)
  },

  remove (index: number) {
    autoAscendRules.list.splice(index, 1)
    remapRuleWrites(autoAscendRules.list, (i) => i === index ? null : i > index ? i - 1 : i)
    player.autoAscendRules = printRules(autoAscendRules.list)
  }
}

let pendingCorruptionProtocol: CorruptionProtocol | null = null

const bestRecentCorruptionLevel = ({ cube, runs }: Extract<CorruptionProtocol, { type: 'corruptionBest' }>) => {
  let level = player.corruptions.next
  let bestRate = Number.NEGATIVE_INFINITY
  let counted = 0
  for (let i = player.history.ascend.length - 1; i >= 0 && counted < runs; i--) {
    const entry = player.history.ascend[i]
    if (
      entry.kind !== 'ascend'
      || entry.currentChallenge !== undefined
      || typeof entry.usedCorruptions !== 'number'
      || entry.realSeconds === undefined
      || entry.realSeconds <= 0
    ) {
      continue
    }
    counted++
    const rate = entry[cube] / entry.realSeconds
    if (rate > bestRate) {
      bestRate = rate
      level = entry.usedCorruptions
    }
  }
  return level
}

const corruptionProtocolLevel = (protocol: CorruptionProtocol) => {
  switch (protocol.type) {
    case 'corruption':
      return protocol.level
    case 'corruptionLoadout':
      return player.corruptions.loadouts[protocol.slot - 1]
    case 'corruptionUnlocked':
      return maxCorruptionLevel()
    case 'corruptionCleared':
      return player.corruptions.highestCleared
    case 'corruptionClimb':
      return player.corruptions.used + protocol.amount
    case 'corruptionDowngrade':
      return Math.max(0, player.corruptions.used - protocol.amount)
    case 'corruptionCleanse':
      return 0
    case 'corruptionBest':
      return bestRecentCorruptionLevel(protocol)
    default: {
      const unreachable: never = protocol
      return unreachable
    }
  }
}

export const applyPendingAutoAscendProtocol = (canClimb: boolean) => {
  if (pendingCorruptionProtocol === null) {
    return
  }
  const level = corruptionProtocolLevel(pendingCorruptionProtocol)
  player.corruptions.next = normalizeCorruptionLevel(canClimb ? level : Math.min(level, player.corruptions.used))
  pendingCorruptionProtocol = null
}

const ascend = () => {
  const challenge = player.currentChallenge.ascension
  if (challenge !== 0) {
    void resetCheck('ascensionChallenge', false, true, false)
    challengeExit('ascension')
    reset('ascensionChallenge', false, 'autoAscend', challenge)
  } else {
    reset('ascension', false, 'autoAscend')
  }
}

const isAscensionChallengeUnlocked = (challenge: AscensionChallenge) =>
  challenge === 11 ? player.unlocks.ascensions : player.highestchallengecompletions[challenge - 1] > 0

const isAscensionChallengeCompleted = (challenge: AscensionChallenge) =>
  challenge !== 15 && player.highestchallengecompletions[challenge] >= getMaxChallenges(challenge)

const nextUnlockedAscensionChallenge = () => {
  const start = (ascensionChallenges as readonly number[]).indexOf(player.currentChallenge.ascension)
  for (let step = 1; step <= ascensionChallenges.length; step++) {
    const challenge = ascensionChallenges[(start + step) % ascensionChallenges.length]
    if (isAscensionChallengeUnlocked(challenge) && !isAscensionChallengeCompleted(challenge)) {
      return challenge
    }
  }
  return null
}

const enterAscensionChallenge = (challenge: AscensionChallenge | null) => {
  if (challenge === null || !isAscensionChallengeUnlocked(challenge)) {
    ascend()
    return
  }

  const leftChallenge = player.currentChallenge.ascension
  if (leftChallenge !== 0) {
    void resetCheck('ascensionChallenge', false, true, false)
  }
  challengeExit('transcension')
  challengeExit('reincarnation')
  challengeExit('ascension')
  toggleChallenges(challenge, true, leftChallenge)
}

const runAutoAscendProtocol = (protocol: AutoAscendProtocol) => {
  if (protocol.type === 'ascend') {
    ascend()
    return
  }
  if (protocol.type === 'ascensionChallenge') {
    enterAscensionChallenge(protocol.challenge)
    return
  }
  if (protocol.type === 'nextAscensionChallenge') {
    enterAscensionChallenge(nextUnlockedAscensionChallenge())
    return
  }

  pendingCorruptionProtocol = protocol
  ascend()
  pendingCorruptionProtocol = null
}

const loadoutWriteLevel = (current: number, { op, value }: LoadoutWrite) => {
  switch (op) {
    case '=':
      return value
    case '+':
      return Math.max(current, Math.min(current + value, maxCorruptionLevel()))
    case '-':
      return Math.max(0, current - value)
    default: {
      const unreachable: never = op
      return unreachable
    }
  }
}

const applyLoadoutWrites = (loadouts: LoadoutWrite[]) => {
  for (const write of loadouts) {
    player.corruptions.loadouts[write.slot - 1] = loadoutWriteLevel(player.corruptions.loadouts[write.slot - 1], write)
  }
}

const applyProtocolModifiers = (modifiers: ProtocolModifiers) => {
  for (const key of protocolModifierKeys) {
    const enabled = modifiers[key]
    if (enabled !== undefined && isProtocolModifierUnlocked(key)) {
      protocolModifierSetters[key](enabled)
    }
  }
}

const applyRuleWrites = (writes: RuleWrite[]) => {
  for (const write of writes) {
    const index = write.slot - 1
    const rule = autoAscendRules.list[index]
    if (rule === undefined) {
      continue
    }
    switch (write.action) {
      case 'enable':
        autoAscendRules.setDisabled(index, false)
        break
      case 'disable':
        autoAscendRules.setDisabled(index, true)
        break
      case 'cooldown':
        ruleCooldowns.set(rule, { endsAt: PerformanceNow() + write.seconds * 1000, forced: true })
        break
      case 'clearCooldown':
        ruleCooldowns.delete(rule)
        break
    }
  }
}

export const runAutoAscendRules = () => {
  sampleCubeRates()
  const index = autoAscendRules.list.findIndex(isRuleActive)
  if (index === -1) {
    return index
  }
  const firedRule = autoAscendRules.list[index]
  ruleCooldowns.set(firedRule, { endsAt: PerformanceNow() + firedRule.cooldown * 1000, forced: false })
  runAutoAscendProtocol(firedRule.protocol)
  applyLoadoutWrites(firedRule.loadouts)
  applyRuleWrites(firedRule.ruleWrites)
  applyProtocolModifiers(firedRule.modifiers)
  if (firedRule.ambrosiaLoadout !== null && isAmbrosiaLoadoutUnlocked()) {
    autoLoadBlueberryLoadout(firedRule.ambrosiaLoadout)
  }
  return index
}
