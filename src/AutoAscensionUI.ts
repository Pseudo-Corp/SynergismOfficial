import i18next from 'i18next'
import { closeDialog, makeKeyboardClickable, openDialog } from './Accessibility'
import {
  affectsCorruptions,
  ascensionChallenges,
  type AutoAscendCondition,
  type AutoAscendExpr,
  type AutoAscendProtocol,
  type AutoAscendRule,
  autoAscendRuleCooldownRemaining,
  autoAscendRules,
  type AutoAscendRuleStatus,
  autoAscendRuleStatus,
  type BooleanRuleKey,
  booleanRuleKeys,
  challengeRuleChallenges,
  type ChallengeRuleKey,
  challengeRuleKeys,
  type Comparator,
  comparatorKeys,
  completionChallenges,
  corruptionLoadoutSlots,
  type CubeRateKey,
  cubeRateKeys,
  defaultAutoAscendRules,
  equalityComparatorKeys,
  evaluateCondition,
  exaltKeys,
  getCorruptionLoadoutSlotCount,
  invalidRuleNameCharacter,
  isAmbrosiaLoadoutUnlocked,
  isAutoAscendRuleCooldownForced,
  isAutoAscendRunning,
  isChallengeCondition,
  isCorruptionProtocolType,
  isProtocolModifierUnlocked,
  type LoadoutOp,
  loadoutOpMinimum,
  loadoutOps,
  type LoadoutWrite,
  maxComparisonsPerExpr,
  maxedChallenges,
  maxRuleNameLength,
  normalizeExpr,
  type NumberRuleKey,
  numberRuleKeys,
  parseRule,
  parseRules,
  printRule,
  type ProtocolModifierKey,
  protocolModifierKeys,
  type ProtocolModifiers,
  RuleParseError,
  ruleVariableKeys,
  type RuleWrite,
  type RuleWriteAction,
  ruleWriteActions
} from './AutoAscension'
import { getUnlockedBlueberryLoadoutCount } from './BlueberryUpgrades'
import { DOMCacheGetOrSet } from './Cache/DOM'
import { isCorruptionUnlocked } from './Corruptions'
import { readFileAsText } from './ImportExport'
import type { SingularityChallengeDataKeys } from './SingularityChallenges'
import { gameStages } from './Statistics'
import { format, formatTimeShort, player } from './Synergism'
import { Alert, CloseModal, Confirm, MEDIUM_MODAL_UPDATE_TICK, Modal, Notification } from './UpdateHTML'
import { checkMark, isMobile } from './Utility'

type VariableKey = AutoAscendCondition['rule']
type ProtocolType = AutoAscendProtocol['type']
type GroupOp = 'and' | 'or'

type DraftComparison = { kind: 'comparison'; condition: AutoAscendCondition }
type DraftGroup = { kind: 'group'; op: GroupOp; children: DraftNode[] }
type DraftNode = DraftComparison | DraftGroup

type RuleStart = 'template' | 'custom'

type ExtraKey = 'loadout' | 'rule' | 'ambrosiaLoadout' | ProtocolModifierKey

type RuleDraft = {
  index: number | null
  name: string
  condition: DraftGroup
  exception: DraftGroup
  protocol: AutoAscendProtocol | null
  modifiers: ProtocolModifiers
  loadouts: LoadoutWrite[]
  ruleWrites: RuleWrite[]
  ambrosiaLoadout: number | null
  cooldown: number
  disabled: boolean
  exceptionOpen: boolean
  start: RuleStart | null
}

const modifierStates = ['enable', 'disable'] as const

type ModifierState = typeof modifierStates[number]

const uiKey = 'corruptions.autoAscend.rules.ui'
const errorKey = 'corruptions.autoAscend.rules.errors'
const paletteFileName = 'Synergism-AutoAscension-Rules.txt'

const integerNumberRules = new Set<VariableKey>(['sg', 'aag', 'cl', 'hcl', 'cb', 'hb'])
const groupOps: GroupOp[] = ['and', 'or']
const protocolTypes: ProtocolType[] = [
  'ascend',
  'ascensionChallenge',
  'nextAscensionChallenge',
  'corruption',
  'corruptionLoadout',
  'corruptionUnlocked',
  'corruptionCleared',
  'corruptionBest',
  'corruptionClimb',
  'corruptionDowngrade',
  'corruptionCleanse'
]

const cubeNameKeys: Record<CubeRateKey, string> = {
  wowCubes: 'cubes',
  wowTesseracts: 'tesseracts',
  wowHypercubes: 'hypercubes',
  wowPlatonicCubes: 'platonics',
  wowHepteracts: 'hepteracts'
}

const loadoutOpKeys: Record<LoadoutOp, string> = {
  '=': 'set',
  '+': 'increase',
  '-': 'decrease'
}

const comparatorSymbols: Record<Comparator, string> = {
  '>=': '≥',
  '>': '>',
  '<=': '≤',
  '<': '<',
  '=': '=',
  '!=': '≠'
}

const htmlEscapes: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\'': '&#39;'
}

const escapeHTML = (text: string) => text.replace(/[&<>"']/g, (character) => htmlEscapes[character])

const selectMenuMargin = 8
const selectMenuSteps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 }

let draft: RuleDraft | null = null
let openSelect: HTMLButtonElement | null = null

let lastFiredRule: AutoAscendRule | null = null

const isNumberRuleKey = (key: VariableKey): key is NumberRuleKey => (numberRuleKeys as string[]).includes(key)
const isChallengeRuleKey = (key: VariableKey): key is ChallengeRuleKey => (challengeRuleKeys as string[]).includes(key)
const isBooleanRuleKey = (key: VariableKey): key is BooleanRuleKey => (booleanRuleKeys as string[]).includes(key)

const variableName = (key: VariableKey) => i18next.t(`${uiKey}.variables.${key}`)
const exaltName = (key: SingularityChallengeDataKeys) => i18next.t(`singularityChallenge.data.${key}.name`)
const challengeName = (challenge: number) => i18next.t(`challenges.${challenge}.progressName`)
const protocolName = (type: ProtocolType) => i18next.t(`${uiKey}.protocols.${type}`)
const modifierName = (key: ProtocolModifierKey) => i18next.t(`${uiKey}.modifiers.${key}`)
const modifierStateName = (state: ModifierState) => i18next.t(`${uiKey}.modifierStates.${state}`)
const loadoutName = (slot: number) => i18next.t(`${uiKey}.loadoutSlot`, { slot })
const unlockedLoadoutSlots = () => corruptionLoadoutSlots.slice(0, getCorruptionLoadoutSlotCount())
const loadoutSlotOptions = (slots: number[]) => slots.map((slot) => ({ value: slot, label: loadoutName(slot) }))
const defaultRuleWrite = (slot: number, action: RuleWriteAction): RuleWrite =>
  action === 'cooldown' ? { slot, action, seconds: 60 } : { slot, action }
const ambrosiaLoadoutName = (slot: number) => i18next.t(`${uiKey}.ambrosiaLoadoutSlot`, { slot })
const completionName = (challenge: number) =>
  `${challengeName(challenge)} ${i18next.t(`${uiKey}.${challenge === 15 ? 'challengeScore' : 'challengeCompletions'}`)}`
const numberedChallengeName = (challenge: number) => `(${challenge}) ${challengeName(challenge)}`
const maxedName = (challenge: number) => `${challengeName(challenge)} ${i18next.t(`${uiKey}.challengeMaxed`)}`
const cubeName = (cube: CubeRateKey) => i18next.t(`corruptions.tiers.cubes.${cubeNameKeys[cube]}`)
const cubeStallName = (cube: CubeRateKey) => i18next.t(`${uiKey}.cubeStall.${cube}`)
const gameStageName = (stage: number) => `${stage}: ${gameStages()[stage]?.name ?? ''}`

const modifierState = (enabled: boolean): ModifierState => enabled ? 'enable' : 'disable'

const createElement = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => {
  const element = document.createElement(tag)
  if (className !== '') {
    element.className = className
  }
  if (text !== '') {
    element.textContent = text
  }
  return element
}

const createButton = (text: string, onClick: () => void, className = 'autoAscendButton') => {
  const button = createElement('button', className, text)
  button.type = 'button'
  button.addEventListener('click', onClick)
  return button
}

const closeSelectMenu = (restoreFocus = false) => {
  if (openSelect === null) {
    return
  }
  const trigger = openSelect
  openSelect = null
  trigger.setAttribute('aria-expanded', 'false')
  const menu = DOMCacheGetOrSet('autoAscendSelectMenu')
  menu.hidden = true
  menu.replaceChildren()
  if (restoreFocus) {
    trigger.focus()
  }
}

const positionSelectMenu = (trigger: HTMLElement, menu: HTMLElement) => {
  const rect = trigger.getBoundingClientRect()
  const below = window.innerHeight - rect.bottom - selectMenuMargin
  const above = rect.top - selectMenuMargin
  const placeAbove = menu.scrollHeight > below && above > below
  menu.style.minWidth = `${rect.width}px`
  menu.style.maxHeight = `${placeAbove ? above : below}px`
  menu.style.left = `${
    Math.max(selectMenuMargin, Math.min(rect.left, window.innerWidth - menu.offsetWidth - selectMenuMargin))
  }px`
  menu.style.top = `${placeAbove ? rect.top - menu.offsetHeight : rect.bottom}px`
}

const openSelectMenu = <T extends string | number>(
  trigger: HTMLButtonElement,
  options: readonly { value: T; label: string }[],
  selected: T | null,
  onPick: (value: T) => void
) => {
  closeSelectMenu()
  const menu = DOMCacheGetOrSet('autoAscendSelectMenu')
  const items = options.map((entry) => {
    const item = createButton(entry.label, () => {
      closeSelectMenu(true)
      onPick(entry.value)
    }, 'autoAscendSelectOption')
    item.tabIndex = -1
    item.setAttribute('role', 'option')
    item.setAttribute('aria-selected', String(entry.value === selected))
    return item
  })
  menu.replaceChildren(...items)
  menu.hidden = false
  openSelect = trigger
  trigger.setAttribute('aria-expanded', 'true')
  positionSelectMenu(trigger, menu)

  const active = items.find((item) => item.getAttribute('aria-selected') === 'true') ?? items[0]
  if (active !== undefined) {
    menu.scrollTop = active.offsetTop - (menu.clientHeight - active.offsetHeight) / 2
    active.focus({ preventScroll: true })
  }
}

const createSelect = <T extends string | number>(
  options: readonly { value: T; label: string }[],
  selected: T | null,
  onChange: (value: T) => void,
  placeholder = ''
) => {
  let current = selected
  const labelOf = (value: T | null) => options.find((entry) => entry.value === value)?.label ?? placeholder
  const open = () =>
    openSelectMenu(trigger, options, current, (value) => {
      current = value
      trigger.textContent = labelOf(value)
      onChange(value)
    })
  const trigger = createButton(labelOf(current), () => {
    if (openSelect === trigger) {
      closeSelectMenu()
    } else {
      open()
    }
  }, 'autoAscendSelect')
  trigger.setAttribute('aria-haspopup', 'listbox')
  trigger.setAttribute('aria-expanded', 'false')
  trigger.addEventListener('keydown', (event) => {
    if (selectMenuSteps[event.key] !== undefined) {
      event.preventDefault()
      open()
    }
  })
  return trigger
}

const createNumberInput = (value: number, integer: boolean, onValid: (value: number) => void, min = 0) => {
  const input = createElement('input', 'autoAscendNumber')
  input.type = 'number'
  input.min = String(min)
  input.step = integer ? '1' : 'any'
  input.value = String(value)
  input.addEventListener('input', () => {
    const parsed = Number(input.value)
    const valid = input.value.trim() !== '' && Number.isFinite(parsed) && parsed >= min
      && (!integer || Number.isInteger(parsed))
    input.classList.toggle('autoAscendInvalid', !valid)
    if (valid) {
      onValid(parsed)
      updatePreview()
    }
  })
  return input
}

const defaultCondition = (key: VariableKey): AutoAscendCondition => {
  if (key === 'cc') {
    return { rule: key, challenge: 10, op: '>=', value: 0 }
  }
  if (key === 'mc') {
    return { rule: key, challenge: 10, value: true }
  }
  if (key === 'stall') {
    return { rule: key, cube: cubeRateKeys[0], tolerance: 0, op: '>=', value: 30 }
  }
  if (isNumberRuleKey(key)) {
    return { rule: key, op: '>=', value: 0 }
  }
  if (isChallengeRuleKey(key)) {
    return { rule: key, op: '=', value: challengeRuleChallenges(key)[0] }
  }
  if (isBooleanRuleKey(key)) {
    return { rule: key, value: true }
  }
  return { rule: 'exalt', value: exaltKeys[0] }
}

const defaultProtocol = (type: ProtocolType): AutoAscendProtocol => {
  switch (type) {
    case 'ascensionChallenge':
      return { type, challenge: 11 }
    case 'corruption':
      return { type, level: 0 }
    case 'corruptionLoadout':
      return { type, slot: 1 }
    case 'corruptionClimb':
    case 'corruptionDowngrade':
      return { type, amount: 1 }
    case 'corruptionBest':
      return { type, cube: cubeRateKeys[0], runs: 10 }
    case 'ascend':
    case 'nextAscensionChallenge':
    case 'corruptionUnlocked':
    case 'corruptionCleared':
    case 'corruptionCleanse':
      return { type }
    default: {
      const unreachable: never = type
      return unreachable
    }
  }
}

const newComparison = (): DraftComparison => ({
  kind: 'comparison',
  condition: { rule: 'cc', challenge: 10, op: '>=', value: 1 }
})

const ruleTemplates = [
  { id: 'ascendAtC10', text: 'c10>=1:asc' },
  { id: 'outsideChallenges', text: 'c10>=1~ach:asc' },
  { id: 'climbWhenFast', text: 'c10>=1&rt<15:l+1' },
  { id: 'declimbWhenStuck', text: 'c10=0&rt>=15:l-1' },
  { id: 'ascendOnStall', text: 'c10>=1&sc>=30:asc' },
  { id: 'bestLevel', text: 'c10>=1&rt>=15:l=best(sc,10)' }
] as const

type RuleTemplate = typeof ruleTemplates[number]

const failedAttemptProtocols = new Set<ProtocolType>(['corruptionDowngrade', 'corruptionCleanse'])

const failedAttemptCondition = (): DraftGroup => ({
  kind: 'group',
  op: 'and',
  children: [
    { kind: 'comparison', condition: { rule: 'cc', challenge: 10, op: '=', value: 0 } },
    { kind: 'comparison', condition: { rule: 'rt', op: '>=', value: 15 } }
  ]
})

const toDraftNode = (node: AutoAscendExpr): DraftNode =>
  node.type === 'rule'
    ? { kind: 'comparison', condition: { ...node.condition } }
    : { kind: 'group', op: node.type, children: node.children.map(toDraftNode) }

const toDraft = (expr: AutoAscendExpr): DraftGroup => {
  const root = toDraftNode(expr)
  return root.kind === 'group' ? root : { kind: 'group', op: 'and', children: [root] }
}

const toExpr = (node: DraftNode): AutoAscendExpr =>
  node.kind === 'comparison'
    ? { type: 'rule', condition: { ...node.condition } }
    : { type: node.op, children: node.children.map(toExpr) }

const fromDraft = (group: DraftGroup): AutoAscendExpr | null => normalizeExpr(toExpr(group))

const countDraftComparisons = (node: DraftNode): number =>
  node.kind === 'comparison' ? 1 : node.children.reduce((sum, child) => sum + countDraftComparisons(child), 0)

const describeCondition = (condition: AutoAscendCondition) => {
  if (condition.rule === 'exalt') {
    return `${variableName('exalt')}: ${exaltName(condition.value)}`
  }
  if (isChallengeCondition(condition)) {
    return `${variableName(condition.rule)} ${comparatorSymbols[condition.op]} ${challengeName(condition.value)}`
  }
  if (condition.rule === 'cc') {
    return `${completionName(condition.challenge)} ${comparatorSymbols[condition.op]} ${
      format(condition.value, 2, true)
    }`
  }
  if (condition.rule === 'mc') {
    const name = maxedName(condition.challenge)
    return condition.value ? name : `${i18next.t(`${uiKey}.not`)} ${name}`
  }
  if (condition.rule === 'stall') {
    const tolerance = condition.tolerance === 0
      ? ''
      : ` ${i18next.t(`${uiKey}.stallTolerance`, { percent: format(condition.tolerance, 2, true) })}`
    return `${cubeStallName(condition.cube)}${tolerance} ${comparatorSymbols[condition.op]} ${
      format(condition.value, 2, true)
    }`
  }
  if (condition.rule === 'gs') {
    return `${variableName(condition.rule)} ${comparatorSymbols[condition.op]} ${gameStageName(condition.value)}`
  }
  if ('op' in condition) {
    return `${variableName(condition.rule)} ${comparatorSymbols[condition.op]} ${format(condition.value, 2, true)}`
  }
  return condition.value ? variableName(condition.rule) : `${i18next.t(`${uiKey}.not`)} ${variableName(condition.rule)}`
}

const describeExpr = (expr: AutoAscendExpr, parent?: GroupOp): string => {
  switch (expr.type) {
    case 'rule':
      return describeCondition(expr.condition)
    case 'and':
      return expr.children.map((child) => describeExpr(child, 'and')).join(` ${i18next.t(`${uiKey}.and`)} `)
    case 'or': {
      const text = expr.children.map((child) => describeExpr(child, 'or')).join(` ${i18next.t(`${uiKey}.or`)} `)
      return parent === 'and' ? `(${text})` : text
    }
    default: {
      const unreachable: never = expr
      return unreachable
    }
  }
}

const describeProtocol = (protocol: AutoAscendProtocol) => {
  switch (protocol.type) {
    case 'ascensionChallenge':
      return `${protocolName(protocol.type)}: ${challengeName(protocol.challenge)}`
    case 'corruption':
      return `${protocolName(protocol.type)} ${format(protocol.level)}`
    case 'corruptionLoadout':
      return `${protocolName(protocol.type)}: ${loadoutName(protocol.slot)}`
    case 'corruptionClimb':
    case 'corruptionDowngrade':
      return `${protocolName(protocol.type)} ${format(protocol.amount)}`
    case 'corruptionBest':
      return `${protocolName(protocol.type)} (${cubeName(protocol.cube)} ${
        i18next.t(`${uiKey}.bestRuns`, { runs: format(protocol.runs) })
      })`
    case 'ascend':
    case 'nextAscensionChallenge':
    case 'corruptionUnlocked':
    case 'corruptionCleared':
    case 'corruptionCleanse':
      return protocolName(protocol.type)
    default: {
      const unreachable: never = protocol
      return unreachable
    }
  }
}

const describeAction = (rule: AutoAscendRule) => {
  const loadouts = rule.loadouts.map(({ slot, op, value }) =>
    i18next.t(`${uiKey}.loadoutWrites.${loadoutOpKeys[op]}`, { slot, value: format(value) })
  )
  const modifiers = protocolModifierKeys
    .filter((key) => rule.modifiers[key] !== undefined && isProtocolModifierUnlocked(key))
    .map((key) => `${modifierName(key)}: ${modifierStateName(modifierState(rule.modifiers[key] === true))}`)
  const ambrosiaLoadout = rule.ambrosiaLoadout !== null && isAmbrosiaLoadoutUnlocked()
    ? [i18next.t(`${uiKey}.ambrosiaLoadoutWrite`, { slot: rule.ambrosiaLoadout })]
    : []
  const cooldown = rule.cooldown === 0
    ? []
    : [i18next.t(`${uiKey}.cooldownDescription`, { seconds: format(rule.cooldown, 2, true) })]
  const ruleWrites = rule.ruleWrites.map((write) =>
    i18next.t(`${uiKey}.ruleWrites.${write.action}`, {
      slot: write.slot,
      seconds: write.action === 'cooldown' ? format(write.seconds, 2, true) : ''
    })
  )
  const extras = [...loadouts, ...ruleWrites, ...modifiers, ...ambrosiaLoadout, ...cooldown].join(', ')
  return extras === '' ? describeProtocol(rule.protocol) : `${describeProtocol(rule.protocol)} (${extras})`
}

const describeRule = (rule: AutoAscendRule) => {
  const exception = rule.exception === null
    ? ''
    : ` ${i18next.t(`${uiKey}.unless`)} ${describeExpr(rule.exception)}`
  return `${i18next.t(`${uiKey}.when`)} ${describeExpr(rule.condition)}${exception} → ${describeAction(rule)}`
}

const renderComparison = (node: DraftComparison, parent: DraftGroup, rerender: () => void) => {
  const row = createElement('div', 'autoAscendComparison')

  row.append(createSelect(
    ruleVariableKeys.map((key) => ({ value: key, label: variableName(key) })),
    node.condition.rule,
    (key) => {
      node.condition = defaultCondition(key)
      rerender()
    }
  ))

  const condition = node.condition
  const comparatorSelect = (target: { op: Comparator }) =>
    createSelect(
      comparatorKeys.map((op) => ({ value: op, label: comparatorSymbols[op] })),
      target.op,
      (op) => {
        target.op = op
        updatePreview()
      }
    )
  const booleanSelect = (target: { value: boolean }) =>
    createSelect(
      [{ value: 'true', label: i18next.t(`${uiKey}.is`) }, { value: 'false', label: i18next.t(`${uiKey}.isNot`) }],
      target.value ? 'true' : 'false',
      (value) => {
        target.value = value === 'true'
        updatePreview()
      }
    )

  if (condition.rule === 'exalt') {
    row.append(createSelect(
      exaltKeys.map((key) => ({ value: key, label: exaltName(key) })),
      condition.value,
      (key) => {
        condition.value = key
        updatePreview()
      }
    ))
  } else if (isChallengeCondition(condition)) {
    row.append(
      createSelect(
        equalityComparatorKeys.map((op) => ({ value: op, label: comparatorSymbols[op] })),
        condition.op,
        (op) => {
          condition.op = op
          updatePreview()
        }
      ),
      createSelect(
        challengeRuleChallenges(condition.rule).map((challenge) => ({
          value: challenge,
          label: challengeName(challenge)
        })),
        condition.value,
        (challenge) => {
          condition.value = challenge
          updatePreview()
        }
      )
    )
  } else if (condition.rule === 'cc') {
    row.append(
      createSelect(
        completionChallenges.map((challenge) => ({ value: challenge, label: completionName(challenge) })),
        condition.challenge,
        (challenge) => {
          condition.challenge = challenge
          if (challenge !== 15) {
            condition.value = Math.floor(condition.value)
          }
          rerender()
        }
      ),
      comparatorSelect(condition),
      createNumberInput(condition.value, condition.challenge !== 15, (value) => {
        condition.value = value
      })
    )
  } else if (condition.rule === 'mc') {
    row.append(
      createSelect(
        maxedChallenges.map((challenge) => ({ value: challenge, label: numberedChallengeName(challenge) })),
        condition.challenge,
        (challenge) => {
          condition.challenge = challenge
          updatePreview()
        }
      ),
      booleanSelect(condition)
    )
  } else if (condition.rule === 'stall') {
    row.append(
      createSelect(
        cubeRateKeys.map((cube) => ({ value: cube, label: cubeStallName(cube) })),
        condition.cube,
        (cube) => {
          condition.cube = cube
          updatePreview()
        }
      ),
      comparatorSelect(condition),
      createNumberInput(condition.value, false, (value) => {
        condition.value = value
      }),
      createElement('span', '', i18next.t(`${uiKey}.stallToleranceLabel`)),
      createNumberInput(condition.tolerance, false, (tolerance) => {
        condition.tolerance = tolerance
      })
    )
  } else if (condition.rule === 'gs') {
    row.append(
      comparatorSelect(condition),
      createSelect(
        gameStages().map(({ stage }) => ({ value: stage, label: gameStageName(stage) })),
        condition.value,
        (stage) => {
          condition.value = stage
          updatePreview()
        }
      )
    )
  } else if ('op' in condition) {
    row.append(
      comparatorSelect(condition),
      createNumberInput(condition.value, integerNumberRules.has(condition.rule), (value) => {
        condition.value = value
      })
    )
  } else {
    row.append(booleanSelect(condition))
  }

  const remove = createButton('×', () => {
    parent.children.splice(parent.children.indexOf(node), 1)
    rerender()
  }, 'autoAscendButton autoAscendRemove')
  remove.setAttribute('aria-label', i18next.t(`${uiKey}.remove`))
  row.append(remove)

  return row
}

const renderGroup = (
  group: DraftGroup,
  parent: DraftGroup | null,
  root: DraftGroup,
  rerender: () => void
): HTMLElement => {
  const box = createElement('div', parent === null ? 'autoAscendGroup autoAscendRootGroup' : 'autoAscendGroup')
  const atLimit = countDraftComparisons(root) >= maxComparisonsPerExpr

  if (group.children.length > 1 || parent !== null) {
    const header = createElement('div', 'autoAscendGroupHeader')
    header.append(createSelect(
      groupOps.map((op) => ({ value: op, label: i18next.t(`${uiKey}.group.${op}`) })),
      group.op,
      (op) => {
        group.op = op
        updatePreview()
      }
    ))
    if (parent !== null) {
      header.append(createButton(i18next.t(`${uiKey}.removeGroup`), () => {
        parent.children.splice(parent.children.indexOf(group), 1)
        rerender()
      }))
    }
    box.append(header)
  }

  for (const child of group.children) {
    box.append(
      child.kind === 'comparison'
        ? renderComparison(child, group, rerender)
        : renderGroup(child, group, root, rerender)
    )
  }

  const footer = createElement('div', 'autoAscendGroupFooter')
  const addComparison = createButton(i18next.t(`${uiKey}.addComparison`), () => {
    group.children.push(newComparison())
    rerender()
  })
  const addGroup = createButton(i18next.t(`${uiKey}.addGroup`), () => {
    group.children.push({ kind: 'group', op: group.op === 'and' ? 'or' : 'and', children: [newComparison()] })
    rerender()
  })
  addComparison.disabled = atLimit
  addGroup.disabled = atLimit
  footer.append(addComparison, addGroup)
  box.append(footer)

  return box
}

const renderExprEditor = (containerId: string, root: DraftGroup) => {
  const container = DOMCacheGetOrSet(containerId)
  const rerender = () => {
    renderExprEditor(containerId, root)
    updatePreview()
  }
  container.replaceChildren(renderGroup(root, null, root, rerender))
}

const renderProtocolEditor = () => {
  if (draft === null) {
    return
  }
  const currentDraft = draft
  const container = DOMCacheGetOrSet('autoAscendProtocolEditor')
  const row = createElement('div', 'autoAscendComparison')

  row.append(createSelect(
    protocolTypes
      .filter((type) =>
        isCorruptionUnlocked() || type === currentDraft.protocol?.type || !isCorruptionProtocolType(type)
      )
      .map((type) => ({ value: type, label: protocolName(type) })),
    currentDraft.protocol?.type ?? null,
    (type) => {
      if (currentDraft.protocol === null && failedAttemptProtocols.has(type)) {
        currentDraft.condition = failedAttemptCondition()
      }
      currentDraft.protocol = defaultProtocol(type)
      renderEditor()
    },
    i18next.t(`${uiKey}.protocols.choose`)
  ))

  const protocol = currentDraft.protocol
  if (protocol?.type === 'ascensionChallenge') {
    row.append(createSelect(
      ascensionChallenges.map((challenge) => ({ value: challenge, label: challengeName(challenge) })),
      protocol.challenge,
      (challenge) => {
        protocol.challenge = challenge
        updatePreview()
      }
    ))
  } else if (protocol?.type === 'corruption') {
    row.append(createNumberInput(protocol.level, true, (level) => {
      protocol.level = level
    }))
  } else if (protocol?.type === 'corruptionLoadout') {
    row.append(createSelect(loadoutSlotOptions(unlockedLoadoutSlots()), protocol.slot, (slot) => {
      protocol.slot = slot
      updatePreview()
    }))
  } else if (protocol?.type === 'corruptionClimb' || protocol?.type === 'corruptionDowngrade') {
    row.append(createNumberInput(protocol.amount, true, (amount) => {
      protocol.amount = amount
    }, 1))
  } else if (protocol?.type === 'corruptionBest') {
    row.append(
      createSelect(
        cubeRateKeys.map((cube) => ({ value: cube, label: cubeName(cube) })),
        protocol.cube,
        (cube) => {
          protocol.cube = cube
          updatePreview()
        }
      ),
      createElement('span', '', i18next.t(`${uiKey}.bestRunsLabel`)),
      createNumberInput(protocol.runs, true, (runs) => {
        protocol.runs = runs
      }, 1)
    )
  }
  if (protocol === null) {
    container.replaceChildren(row)
    return
  }

  const rerenderProtocol = () => {
    renderProtocolEditor()
    updatePreview()
  }
  const createRemoveButton = (onRemove: () => void) => {
    const remove = createButton('×', () => {
      onRemove()
      rerenderProtocol()
    }, 'autoAscendButton autoAscendRemove')
    remove.setAttribute('aria-label', i18next.t(`${uiKey}.remove`))
    return remove
  }

  const usedSlots = new Set(currentDraft.loadouts.map((write) => write.slot))
  const loadoutRows = currentDraft.loadouts.map((write) => {
    const loadoutRow = createElement('div', 'autoAscendComparison')
    loadoutRow.append(
      createSelect(
        loadoutSlotOptions(unlockedLoadoutSlots().filter((slot) => slot === write.slot || !usedSlots.has(slot))),
        write.slot,
        (slot) => {
          write.slot = slot
          rerenderProtocol()
        }
      ),
      createSelect(
        loadoutOps.map((op) => ({ value: op, label: i18next.t(`${uiKey}.loadoutOps.${loadoutOpKeys[op]}`) })),
        write.op,
        (op) => {
          write.op = op
          write.value = Math.max(write.value, loadoutOpMinimum(op))
          rerenderProtocol()
        }
      ),
      createNumberInput(write.value, true, (value) => {
        write.value = value
      }, loadoutOpMinimum(write.op)),
      createRemoveButton(() => currentDraft.loadouts.splice(currentDraft.loadouts.indexOf(write), 1))
    )
    return loadoutRow
  })

  const usedRuleSlots = new Set(currentDraft.ruleWrites.map((write) => write.slot))
  const ruleWriteRows = currentDraft.ruleWrites.map((write, index) => {
    const ruleWriteRow = createElement('div', 'autoAscendComparison')
    ruleWriteRow.append(
      createSelect(
        unlockedLoadoutSlots().reduce<{ value: number; label: string }[]>((options, slot) => {
          if (slot === write.slot || !usedRuleSlots.has(slot)) {
            const name = autoAscendRules.list[slot - 1]?.name ?? ''
            options.push({
              value: slot,
              label: name === '' ? i18next.t(`${uiKey}.namePlaceholder`, { number: slot }) : `${slot}. ${name}`
            })
          }
          return options
        }, []),
        write.slot,
        (slot) => {
          write.slot = slot
          rerenderProtocol()
        }
      ),
      createSelect(
        ruleWriteActions.map((action) => ({ value: action, label: i18next.t(`${uiKey}.ruleWriteActions.${action}`) })),
        write.action,
        (action) => {
          currentDraft.ruleWrites[index] = defaultRuleWrite(write.slot, action)
          rerenderProtocol()
        }
      )
    )
    if (write.action === 'cooldown') {
      ruleWriteRow.append(createNumberInput(write.seconds, false, (seconds) => {
        write.seconds = seconds
      }))
    }
    ruleWriteRow.append(createRemoveButton(() => currentDraft.ruleWrites.splice(index, 1)))
    return ruleWriteRow
  })

  const modifierRows = protocolModifierKeys
    .filter((key) => currentDraft.modifiers[key] !== undefined && isProtocolModifierUnlocked(key))
    .map((key) => {
      const modifierRow = createElement('div', 'autoAscendComparison autoAscendModifier')
      modifierRow.append(
        createElement('span', '', modifierName(key)),
        createSelect(
          modifierStates.map((state) => ({ value: state, label: modifierStateName(state) })),
          modifierState(currentDraft.modifiers[key] === true),
          (state) => {
            currentDraft.modifiers[key] = state === 'enable'
            updatePreview()
          }
        ),
        createRemoveButton(() => {
          currentDraft.modifiers[key] = undefined
        })
      )
      return modifierRow
    })

  const ambrosiaLoadout = currentDraft.ambrosiaLoadout
  if (ambrosiaLoadout !== null && isAmbrosiaLoadoutUnlocked()) {
    const ambrosiaRow = createElement('div', 'autoAscendComparison autoAscendModifier')
    const slotCount = Math.max(getUnlockedBlueberryLoadoutCount(), ambrosiaLoadout)
    ambrosiaRow.append(
      createElement('span', '', i18next.t(`${uiKey}.ambrosiaLoadout`)),
      createSelect(
        Array.from({ length: slotCount }, (_, i) => ({ value: i + 1, label: ambrosiaLoadoutName(i + 1) })),
        ambrosiaLoadout,
        (slot) => {
          currentDraft.ambrosiaLoadout = slot
          updatePreview()
        }
      ),
      createRemoveButton(() => {
        currentDraft.ambrosiaLoadout = null
      })
    )
    modifierRows.push(ambrosiaRow)
  }

  const freeSlot = unlockedLoadoutSlots().find((slot) => !usedSlots.has(slot))
  const freeRuleSlot = unlockedLoadoutSlots().find((slot) => !usedRuleSlots.has(slot))
  const extraOptions: { value: ExtraKey; label: string }[] = [
    ...(freeSlot === undefined || !isCorruptionUnlocked()
      ? []
      : [{ value: 'loadout' as const, label: i18next.t(`${uiKey}.extras.loadout`) }]),
    ...(freeRuleSlot === undefined
      ? []
      : [{ value: 'rule' as const, label: i18next.t(`${uiKey}.extras.rule`) }]),
    ...protocolModifierKeys
      .filter((key) => currentDraft.modifiers[key] === undefined && isProtocolModifierUnlocked(key))
      .map((key) => ({ value: key, label: modifierName(key) })),
    ...(ambrosiaLoadout === null && isAmbrosiaLoadoutUnlocked()
      ? [{ value: 'ambrosiaLoadout' as const, label: i18next.t(`${uiKey}.ambrosiaLoadout`) }]
      : [])
  ]
  const addExtra = (extra: ExtraKey) => {
    if (extra === 'loadout') {
      if (freeSlot !== undefined) {
        currentDraft.loadouts.push({ slot: freeSlot, op: '=', value: 0 })
      }
    } else if (extra === 'rule') {
      if (freeRuleSlot !== undefined) {
        currentDraft.ruleWrites.push(defaultRuleWrite(freeRuleSlot, 'disable'))
      }
    } else if (extra === 'ambrosiaLoadout') {
      currentDraft.ambrosiaLoadout = 1
    } else {
      currentDraft.modifiers[extra] = true
    }
    rerenderProtocol()
  }
  const addExtraMenu = extraOptions.length === 0
    ? []
    : [createSelect(extraOptions, null, addExtra, i18next.t(`${uiKey}.addExtra`))]

  container.replaceChildren(row, ...loadoutRows, ...ruleWriteRows, ...modifierRows, ...addExtraMenu)
}

const buildDraftRule = (): AutoAscendRule | null => {
  if (draft === null || draft.protocol === null) {
    return null
  }
  const condition = fromDraft(draft.condition)
  if (condition === null) {
    return null
  }
  return {
    name: draft.name.trim(),
    condition,
    exception: fromDraft(draft.exception),
    protocol: draft.protocol,
    modifiers: { ...draft.modifiers },
    loadouts: draft.loadouts.map((write) => ({ ...write })),
    ruleWrites: draft.ruleWrites.map((write) => ({ ...write })),
    ambrosiaLoadout: draft.ambrosiaLoadout,
    cooldown: draft.cooldown,
    disabled: draft.disabled
  }
}

const updatePreview = () => {
  const rule = buildDraftRule()
  DOMCacheGetOrSet('autoAscendRulePreview').textContent = rule === null
    ? i18next.t(`${uiKey}.previewIncomplete`)
    : describeRule(rule)
  const ruleText = DOMCacheGetOrSet('autoAscendRuleText') as HTMLInputElement
  if (document.activeElement !== ruleText) {
    ruleText.value = rule === null ? '' : printRule(rule)
    DOMCacheGetOrSet('autoAscendRuleTextError').textContent = ''
  }
  DOMCacheGetOrSet('autoAscendRuleError').textContent = ''
}

const renderEditor = () => {
  if (draft === null) {
    return
  }
  DOMCacheGetOrSet('autoAscendRuleEditorTitle').textContent = draft.index === null
    ? i18next.t(`${uiKey}.newTitle`)
    : i18next.t(`${uiKey}.editTitle`, { number: draft.index + 1 })
  const awaitingProtocol = draft.protocol === null
  const showTemplates = awaitingProtocol && draft.start === 'template'
  DOMCacheGetOrSet('autoAscendStartStep').hidden = !awaitingProtocol
  DOMCacheGetOrSet('autoAscendStartTemplate').setAttribute('aria-pressed', String(draft.start === 'template'))
  DOMCacheGetOrSet('autoAscendStartCustom').setAttribute('aria-pressed', String(draft.start === 'custom'))
  DOMCacheGetOrSet('autoAscendTemplateStep').hidden = !showTemplates
  if (showTemplates) {
    renderTemplates()
  }
  DOMCacheGetOrSet('autoAscendProtocolStep').hidden = awaitingProtocol && draft.start !== 'custom'
  DOMCacheGetOrSet('autoAscendConditionStep').hidden = awaitingProtocol
  DOMCacheGetOrSet('autoAscendAddException').hidden = draft.exceptionOpen
  DOMCacheGetOrSet('autoAscendExceptionStep').hidden = awaitingProtocol || !draft.exceptionOpen
  renderProtocolEditor()
  renderExprEditor('autoAscendConditionEditor', draft.condition)
  renderExprEditor('autoAscendExceptionEditor', draft.exception)
  updatePreview()
}

const templateName = (template: RuleTemplate) => i18next.t(`${uiKey}.templates.${template.id}`)

const applyTemplate = (template: RuleTemplate) => {
  if (draft === null) {
    return
  }
  const rule = parseRule(template.text)
  rule.name = templateName(template).slice(0, maxRuleNameLength)
  draft = draftFromRule(draft.index, rule)
  syncDraftInputs(draft)
  renderEditor()
  DOMCacheGetOrSet('autoAscendRuleEditor').focus()
}

const renderTemplates = () => {
  const templates = ruleTemplates.filter((template) =>
    isCorruptionUnlocked() || !affectsCorruptions(parseRule(template.text))
  )
  DOMCacheGetOrSet('autoAscendTemplateList').replaceChildren(
    ...templates.map((template) =>
      createButton(templateName(template), () => applyTemplate(template), 'autoAscendChoice')
    )
  )
}

const chooseStart = (start: RuleStart) => {
  if (draft === null) {
    return
  }
  draft.start = start
  renderEditor()
}

const openExceptionStep = () => {
  if (draft === null) {
    return
  }
  draft.exceptionOpen = true
  renderEditor()
  DOMCacheGetOrSet('autoAscendExceptionEditor').querySelector('button')?.focus()
}

const draftFromRule = (index: number | null, rule: AutoAscendRule | undefined): RuleDraft => ({
  index,
  name: rule?.name ?? '',
  condition: rule === undefined ? { kind: 'group', op: 'and', children: [newComparison()] } : toDraft(rule.condition),
  exception: rule?.exception ? toDraft(rule.exception) : { kind: 'group', op: 'and', children: [] },
  protocol: rule === undefined ? null : { ...rule.protocol },
  modifiers: rule === undefined ? {} : { ...rule.modifiers },
  loadouts: rule === undefined ? [] : rule.loadouts.map((write) => ({ ...write })),
  ruleWrites: rule === undefined ? [] : rule.ruleWrites.map((write) => ({ ...write })),
  ambrosiaLoadout: rule?.ambrosiaLoadout ?? null,
  cooldown: rule?.cooldown ?? 0,
  disabled: rule?.disabled ?? false,
  exceptionOpen: index !== null || Boolean(rule?.exception),
  start: null
})

const syncDraftInputs = ({ name, cooldown }: RuleDraft) => {
  ;(DOMCacheGetOrSet('autoAscendRuleName') as HTMLInputElement).value = name
  const cooldownInput = DOMCacheGetOrSet('autoAscendRuleCooldown') as HTMLInputElement
  cooldownInput.value = cooldown === 0 ? '' : String(cooldown)
  cooldownInput.classList.remove('autoAscendInvalid')
}

const parseErrorMessage = (error: RuleParseError, line: number) =>
  i18next.t(`${errorKey}.${error.code}`, { line, column: error.column + 1, slots: getCorruptionLoadoutSlotCount() })

const applyRuleText = (text: string) => {
  if (draft === null) {
    return
  }
  const errorElement = DOMCacheGetOrSet('autoAscendRuleTextError')
  if (text.trim() === '') {
    errorElement.textContent = ''
    return
  }
  try {
    draft = draftFromRule(draft.index, parseRule(text.trim()))
  } catch (error) {
    if (!(error instanceof RuleParseError)) {
      throw error
    }
    errorElement.textContent = parseErrorMessage(error, 1)
    return
  }
  errorElement.textContent = ''
  syncDraftInputs(draft)
  renderEditor()
}

const openEditor = (index: number | null) => {
  draft = draftFromRule(index, index === null ? undefined : autoAscendRules.list[index])
  syncDraftInputs(draft)
  ;(DOMCacheGetOrSet('autoAscendRuleName') as HTMLInputElement).placeholder = i18next.t(`${uiKey}.namePlaceholder`, {
    number: (index ?? autoAscendRules.list.length) + 1
  })
  renderEditor()
  const dialog = DOMCacheGetOrSet('autoAscendRuleEditor')
  dialog.hidden = false
  openDialog(dialog)
}

const closeEditor = () => {
  closeSelectMenu()
  const add = DOMCacheGetOrSet('autoAscendAddRule') as HTMLButtonElement
  const editIndex = draft?.index ?? (add.disabled ? autoAscendRules.list.length - 1 : null)
  const edit = editIndex === null
    ? null
    : DOMCacheGetOrSet('autoAscendRuleList').children[editIndex]?.querySelector<HTMLElement>('.autoAscendEdit')
  draft = null
  const dialog = DOMCacheGetOrSet('autoAscendRuleEditor')
  dialog.hidden = true
  closeDialog(dialog, edit ?? add)
}

const showEditorError = (key: string) => {
  DOMCacheGetOrSet('autoAscendRuleError').textContent = i18next.t(`${uiKey}.errors.${key}`)
}

const saveDraft = () => {
  if (draft === null) {
    return
  }
  if (DOMCacheGetOrSet('autoAscendRuleEditor').querySelector('.autoAscendInvalid') !== null) {
    return showEditorError('invalidNumber')
  }
  if (draft.name.trim().length > maxRuleNameLength) {
    return showEditorError('nameTooLong')
  }
  if (invalidRuleNameCharacter.test(draft.name)) {
    return showEditorError('nameNotAscii')
  }
  if (draft.protocol === null) {
    return showEditorError('noProtocol')
  }
  const rule = buildDraftRule()
  if (rule === null) {
    return showEditorError('emptyCondition')
  }

  if (draft.index === null) {
    if (autoAscendRules.list.length >= getCorruptionLoadoutSlotCount()) {
      return showEditorError('noSlots')
    }
    autoAscendRules.add(rule)
  } else {
    if (lastFiredRule === autoAscendRules.list[draft.index]) {
      lastFiredRule = rule
    }
    autoAscendRules.replace(draft.index, rule)
  }

  renderAutoAscendRules()
  closeEditor()
}

const moveRule = (index: number, delta: number) => {
  const target = index + delta
  if (target < 0 || target >= autoAscendRules.list.length) {
    return
  }
  autoAscendRules.move(index, target)
  renderAutoAscendRules()
  const row = DOMCacheGetOrSet('autoAscendRuleList').children[target]
  const move = row.querySelector<HTMLButtonElement>(
    delta < 0 ? '.autoAscendMoveUp:enabled' : '.autoAscendMoveDown:enabled'
  )
  ;(move ?? row.querySelector<HTMLElement>('.autoAscendEdit'))?.focus()
}

const toggleRule = (index: number) => {
  autoAscendRules.setDisabled(index, !autoAscendRules.list[index].disabled)
  CloseModal()
  renderAutoAscendRules()
  DOMCacheGetOrSet('autoAscendRuleList').children[index].querySelector<HTMLButtonElement>('.autoAscendRuleState')
    ?.focus()
}

const deleteRule = (index: number) => {
  autoAscendRules.remove(index)
  renderAutoAscendRules()
  const next = DOMCacheGetOrSet('autoAscendRuleList').children[Math.min(index, autoAscendRules.list.length - 1)]
  const edit = next?.querySelector<HTMLElement>('.autoAscendEdit')
  ;(edit ?? DOMCacheGetOrSet('autoAscendAddRule')).focus()
}

const ruleDisplayName = (rule: AutoAscendRule, index: number) =>
  rule.name === '' ? i18next.t(`${uiKey}.namePlaceholder`, { number: index + 1 }) : rule.name

type RuleListStatus = AutoAscendRuleStatus | 'behind'

const ruleListStatuses = () => {
  const statuses = autoAscendRules.list.map(autoAscendRuleStatus)
  const first = statuses.indexOf('ready')
  return {
    first,
    statuses: statuses.map((status, index): RuleListStatus => status === 'ready' && index !== first ? 'behind' : status)
  }
}

const cooldownTime = (rule: AutoAscendRule) => formatTimeShort(Math.ceil(autoAscendRuleCooldownRemaining(rule)))

const ruleStatusLabel = (status: RuleListStatus, first: number, rule: AutoAscendRule) =>
  status === 'off'
    ? ''
    : i18next.t(`${uiKey}.ruleStatus.${status}`, { number: first + 1, time: cooldownTime(rule) })

const ruleStatusExplanationKey = (status: RuleListStatus, rule: AutoAscendRule) => {
  if (status === 'ready' && !isAutoAscendRunning()) {
    return 'readyPaused'
  }
  if (status === 'cooldown' && isAutoAscendRuleCooldownForced(rule)) {
    return 'forcedCooldown'
  }
  return status
}

const ruleStatusExplanation = (status: RuleListStatus, first: number, rule: AutoAscendRule) =>
  i18next.t(`${uiKey}.ruleStatus.explain.${ruleStatusExplanationKey(status, rule)}`, {
    number: first + 1,
    seconds: format(rule.cooldown, 2, true),
    time: cooldownTime(rule)
  })

const renderChecks = (expr: AutoAscendExpr): { met: boolean; html: string } => {
  if (expr.type === 'rule') {
    const met = evaluateCondition(expr.condition)
    return { met, html: `<li>${checkMark(met)} ${escapeHTML(describeCondition(expr.condition))}</li>` }
  }
  const children = expr.children.map(renderChecks)
  const met = expr.type === 'and' ? children.every((child) => child.met) : children.some((child) => child.met)
  return {
    met,
    html: `<li>${checkMark(met)} ${escapeHTML(i18next.t(`${uiKey}.group.${expr.type}`))}<ul>${
      children.map((child) => child.html).join('')
    }</ul></li>`
  }
}

const ruleClause = (labelKey: 'when' | 'except', expr: AutoAscendExpr) =>
  `<span class="autoAscendRuleClauseLabel">${
    i18next.t(`${uiKey}.ruleStatus.${labelKey}`)
  }</span><ul class="autoAscendRuleChecks">${renderChecks(expr).html}</ul>`

const registerRuleModal = (element: HTMLElement, rule: AutoAscendRule, index: number) => {
  const html = () => {
    const { first, statuses } = ruleListStatuses()
    const status = statuses[index]
    const statusLine = status === 'off'
      ? ''
      : `<p><span class="autoAscendRuleStatusLabel" data-status="${status}">${
        escapeHTML(ruleStatusLabel(status, first, rule))
      }</span>: ${escapeHTML(ruleStatusExplanation(status, first, rule))}</p>`
    const exception = rule.exception === null ? '' : ruleClause('except', rule.exception)
    return `<div class="autoAscendRuleModal"><p class="autoAscendRuleModalName">${
      escapeHTML(ruleDisplayName(rule, index))
    }</p><p>${escapeHTML(describeAction(rule))}</p><div class="autoAscendRuleClauses">${
      ruleClause('when', rule.condition)
    }${exception}</div>${statusLine}</div>`
  }

  if (isMobile) {
    makeKeyboardClickable(element)
    element.addEventListener('click', (event) => {
      event.stopPropagation()
      Modal(
        html,
        event.clientX,
        event.clientY,
        { borderColor: 'var(--orange-color)' },
        MEDIUM_MODAL_UPDATE_TICK,
        element
      )
    })
    return
  }

  element.addEventListener('mousemove', (event) => {
    Modal(html, event.clientX, event.clientY, { borderColor: 'var(--orange-color)' }, MEDIUM_MODAL_UPDATE_TICK, element)
  })
  element.addEventListener('mouseout', CloseModal)
  element.tabIndex = 0
  element.addEventListener('focus', () => {
    const rect = element.getBoundingClientRect()
    Modal(
      html,
      rect.x,
      rect.y + rect.height / 2,
      { borderColor: 'var(--orange-color)' },
      MEDIUM_MODAL_UPDATE_TICK,
      element
    )
  })
  element.addEventListener('blur', CloseModal)
}

const renderRuleItem = (rule: AutoAscendRule, index: number, total: number) => {
  const item = createElement('li', rule.disabled ? 'autoAscendRuleItem autoAscendRuleDisabled' : 'autoAscendRuleItem')
  item.addEventListener('click', () => toggleRule(index))
  const name = createElement('span', 'autoAscendRuleName', ruleDisplayName(rule, index))
  name.id = `autoAscendRuleName${index}`
  name.setAttribute('aria-description', describeRule(rule))
  registerRuleModal(name, rule, index)
  const state = createElement(
    'button',
    'autoAscendRuleState',
    i18next.t(`${uiKey}.${rule.disabled ? 'ruleOff' : 'ruleOn'}`)
  )
  state.type = 'button'
  state.id = `autoAscendRuleState${index}`
  state.setAttribute('aria-pressed', String(!rule.disabled))
  state.setAttribute('aria-labelledby', `${name.id} ${state.id}`)
  item.append(
    createElement('span', 'autoAscendRuleNumber', `${index + 1}.`),
    state,
    name,
    createElement('span', 'autoAscendRuleStatus')
  )

  const actions = createElement('span', 'autoAscendRuleActions')
  actions.setAttribute('role', 'group')
  actions.setAttribute('aria-labelledby', name.id)
  actions.addEventListener('click', (event) => event.stopPropagation())
  const up = createButton('↑', () => moveRule(index, -1), 'autoAscendButton autoAscendMoveUp')
  const down = createButton('↓', () => moveRule(index, 1), 'autoAscendButton autoAscendMoveDown')
  up.disabled = index === 0
  down.disabled = index === total - 1
  up.setAttribute('aria-label', i18next.t(`${uiKey}.moveUp`))
  down.setAttribute('aria-label', i18next.t(`${uiKey}.moveDown`))
  actions.append(
    up,
    down,
    createButton(i18next.t(`${uiKey}.edit`), () => openEditor(index), 'autoAscendButton autoAscendEdit'),
    createButton(i18next.t(`${uiKey}.delete`), () => deleteRule(index), 'autoAscendButton autoAscendRemove')
  )
  item.append(actions)

  return item
}

export const setLastFiredAutoAscendRule = (index: number) => {
  lastFiredRule = autoAscendRules.list[index]
  if (lastFiredRule.ruleWrites.length > 0) {
    renderAutoAscendRules()
  }
}

export const updateAutoAscendStatus = () => {
  DOMCacheGetOrSet('autoAscendRequiresC10').hidden = player.unlocks.ascensions
  const lastFiredElement = DOMCacheGetOrSet('autoAscendLastFired')
  const lastFiredIndex = lastFiredRule === null ? -1 : autoAscendRules.list.indexOf(lastFiredRule)
  lastFiredElement.textContent = lastFiredIndex === -1
    ? i18next.t(`${uiKey}.lastFiredNone`)
    : ruleDisplayName(autoAscendRules.list[lastFiredIndex], lastFiredIndex)
  lastFiredElement.title = lastFiredIndex === -1 ? '' : describeRule(autoAscendRules.list[lastFiredIndex])
  updateRuleStatuses()
  updateCorruptionLoadouts()
}

const updateRuleStatuses = () => {
  const chips = DOMCacheGetOrSet('autoAscendRuleList').querySelectorAll<HTMLElement>('.autoAscendRuleStatus')
  const { first, statuses } = ruleListStatuses()
  chips.forEach((chip, index) => {
    const status = statuses[index]
    const label = ruleStatusLabel(status, first, autoAscendRules.list[index])
    if (chip.dataset.status !== status || chip.textContent !== label) {
      chip.dataset.status = status
      chip.textContent = label
    }
  })
}

const loadoutInput = (slot: number) => DOMCacheGetOrSet(`corruptionLoadoutInput${slot}`) as HTMLInputElement

const updateCorruptionLoadouts = () => {
  if (DOMCacheGetOrSet('corruptionLoadoutList').childElementCount === 0) {
    return
  }
  for (const slot of corruptionLoadoutSlots) {
    const input = loadoutInput(slot)
    if (document.activeElement !== input) {
      input.value = String(player.corruptions.loadouts[slot - 1])
      input.classList.remove('autoAscendInvalid')
    }
  }
}

const createLoadoutRow = (slot: number) => {
  const row = createElement('label', 'corruptionLoadoutRow')
  const input = createElement('input', 'corruptionLoadoutInput')
  input.id = `corruptionLoadoutInput${slot}`
  input.type = 'number'
  input.min = '0'
  input.step = '1'
  input.addEventListener('input', () => {
    const level = Number(input.value)
    const valid = input.value.trim() !== '' && Number.isInteger(level) && level >= 0
    input.classList.toggle('autoAscendInvalid', !valid)
    if (valid) {
      player.corruptions.loadouts[slot - 1] = level
    }
  })
  input.addEventListener('blur', updateCorruptionLoadouts)
  const name = createElement('span', 'corruptionLoadoutName')
  name.innerHTML = i18next.t('corruptions.autoAscend.loadouts.slot', { slot })
  row.append(name, input)
  return row
}

export const renderAutoAscendRules = () => {
  const rules = autoAscendRules.list
  const slots = getCorruptionLoadoutSlotCount()

  DOMCacheGetOrSet('autoAscendRulesHeading').textContent = i18next.t(`${uiKey}.heading`, {
    count: rules.length,
    max: slots
  })
  DOMCacheGetOrSet('autoAscendRuleList').replaceChildren(
    ...rules.map((rule, index) => renderRuleItem(rule, index, rules.length))
  )
  DOMCacheGetOrSet('autoAscendAddRule').toggleAttribute('disabled', rules.length >= slots)
  const loadoutRows = DOMCacheGetOrSet('corruptionLoadoutList').children
  for (let i = 0; i < loadoutRows.length; i++) {
    ;(loadoutRows[i] as HTMLElement).hidden = i >= slots
  }
  updateCorruptionLoadouts()
}

export const autoAscendRulesUICreate = () => {
  const dialog = DOMCacheGetOrSet('autoAscendRuleEditor')
  const selectMenu = DOMCacheGetOrSet('autoAscendSelectMenu')
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Escape') {
      if (openSelect === null) {
        closeEditor()
      } else {
        closeSelectMenu(true)
      }
    }
  })
  dialog.addEventListener('click', (event) => {
    const target = event.target as Node
    if (openSelect !== null && !openSelect.contains(target) && !selectMenu.contains(target)) {
      closeSelectMenu()
    }
  })
  dialog.addEventListener('scroll', (event) => {
    if (event.target !== selectMenu) {
      closeSelectMenu()
    }
  }, true)
  window.addEventListener('resize', () => closeSelectMenu())
  selectMenu.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      event.preventDefault()
      closeSelectMenu(true)
      return
    }
    const step = selectMenuSteps[event.key]
    if (step === undefined) {
      return
    }
    event.preventDefault()
    const items = Array.from(selectMenu.children) as HTMLElement[]
    const index = items.indexOf(document.activeElement as HTMLElement)
    items[(index + step + items.length) % items.length]?.focus()
  })
  DOMCacheGetOrSet('autoAscendRuleName').addEventListener('input', (event) => {
    if (draft !== null) {
      draft.name = (event.target as HTMLInputElement).value
      updatePreview()
    }
  })
  DOMCacheGetOrSet('autoAscendRuleCooldown').addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement
    const cooldown = input.value.trim() === '' ? 0 : Number(input.value)
    const valid = Number.isFinite(cooldown) && cooldown >= 0
    input.classList.toggle('autoAscendInvalid', !valid)
    if (draft !== null && valid) {
      draft.cooldown = cooldown
      updatePreview()
    }
  })
  DOMCacheGetOrSet('autoAscendRuleText').addEventListener('input', (event) => {
    applyRuleText((event.target as HTMLInputElement).value)
  })
  DOMCacheGetOrSet('autoAscendRuleCopy').addEventListener('click', () => void copyDraftRule())
  DOMCacheGetOrSet('autoAscendRulePaste').addEventListener('click', () => void pasteDraftRule())
  DOMCacheGetOrSet('autoAscendPaletteCopy').addEventListener('click', () => void exportRulePalette(false))
  DOMCacheGetOrSet('autoAscendPaletteExportFile').addEventListener('click', () => void exportRulePalette(true))
  DOMCacheGetOrSet('autoAscendPalettePaste').addEventListener('click', () => void importRulePaletteFromClipboard())
  DOMCacheGetOrSet('autoAscendPaletteReset').addEventListener('click', () => void resetRulePalette())
  const fileInput = DOMCacheGetOrSet('autoAscendPaletteFile') as HTMLInputElement
  DOMCacheGetOrSet('autoAscendPaletteImportFile').addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', () => void importRulePaletteFromFile(fileInput))
  DOMCacheGetOrSet('autoAscendAddRule').addEventListener('click', () => openEditor(null))
  DOMCacheGetOrSet('autoAscendRuleEditorClose').addEventListener('click', closeEditor)
  DOMCacheGetOrSet('autoAscendRuleCancel').addEventListener('click', closeEditor)
  DOMCacheGetOrSet('autoAscendRuleSave').addEventListener('click', saveDraft)
  DOMCacheGetOrSet('autoAscendAddException').addEventListener('click', openExceptionStep)
  DOMCacheGetOrSet('autoAscendStartTemplate').addEventListener('click', () => chooseStart('template'))
  DOMCacheGetOrSet('autoAscendStartCustom').addEventListener('click', () => chooseStart('custom'))
  DOMCacheGetOrSet('corruptionLoadoutList').replaceChildren(...corruptionLoadoutSlots.map(createLoadoutRow))
  renderAutoAscendRules()
}

const writeClipboard = async (text: string) => {
  if (PLATFORM === 'mobile') {
    const { exportMobileData } = await import('./mobile/export')
    await exportMobileData(text, paletteFileName, true)
    return
  }
  await navigator.clipboard.writeText(text)
}

const readClipboard = async () => {
  if (PLATFORM === 'mobile') {
    const { readMobileClipboard } = await import('./mobile/export')
    return readMobileClipboard()
  }
  return navigator.clipboard.readText()
}

const saveTextFile = async (text: string, fileName: string) => {
  if (PLATFORM === 'mobile') {
    const { exportMobileData } = await import('./mobile/export')
    await exportMobileData(text, fileName, false)
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

const copyDraftRule = async () => {
  const rule = buildDraftRule()
  if (rule === null) {
    return showEditorError('incompleteRule')
  }
  try {
    await writeClipboard(printRule(rule))
    void Notification(i18next.t(`${uiKey}.ruleCopied`), 5000)
  } catch {
    showEditorError('copyFailed')
  }
}

const pasteDraftRule = async () => {
  let text: string
  try {
    text = await readClipboard()
  } catch {
    return showEditorError('pasteFailed')
  }
  ;(DOMCacheGetOrSet('autoAscendRuleText') as HTMLInputElement).value = text.trim()
  applyRuleText(text)
}

const importRulePalette = async (text: string) => {
  let rules: AutoAscendRule[]
  try {
    rules = parseRules(text)
  } catch (error) {
    if (!(error instanceof RuleParseError)) {
      throw error
    }
    return Alert(parseErrorMessage(error, error.line))
  }
  if (rules.length === 0) {
    return Alert(i18next.t(`${uiKey}.palette.empty`))
  }

  const slots = getCorruptionLoadoutSlotCount()
  const imported = rules.slice(0, slots)
  if (autoAscendRules.list.length > 0) {
    const confirmed = await Confirm(i18next.t(`${uiKey}.palette.confirm`, { count: imported.length }))
    if (!confirmed) {
      return
    }
  }

  autoAscendRules.set([...imported, ...autoAscendRules.list.slice(imported.length)].slice(0, slots))
  renderAutoAscendRules()
  await Alert(i18next.t(rules.length > slots ? `${uiKey}.palette.importedAbridged` : `${uiKey}.palette.imported`, {
    count: imported.length,
    dropped: rules.length - imported.length,
    slots
  }))
}

const importRulePaletteFromClipboard = async () => {
  let text: string
  try {
    text = await readClipboard()
  } catch {
    return Alert(i18next.t(`${uiKey}.palette.pasteFailed`))
  }
  await importRulePalette(text)
}

const importRulePaletteFromFile = async (input: HTMLInputElement) => {
  const file = input.files?.[0]
  if (file === undefined) {
    return
  }
  const text = await readFileAsText(file)
  input.value = ''
  await importRulePalette(text)
}

const resetRulePalette = async () => {
  if (autoAscendRules.list.length > 0) {
    const confirmed = await Confirm(i18next.t(`${uiKey}.palette.resetConfirm`))
    if (!confirmed) {
      return
    }
  }
  autoAscendRules.set(defaultAutoAscendRules())
  renderAutoAscendRules()
  void Notification(i18next.t(`${uiKey}.palette.resetDone`), 5000)
}

const exportRulePalette = async (toFile: boolean) => {
  if (autoAscendRules.list.length === 0) {
    return Alert(i18next.t(`${uiKey}.palette.nothingToExport`))
  }
  const text = player.autoAscendRules
  try {
    if (toFile) {
      await saveTextFile(text, paletteFileName)
    } else {
      await writeClipboard(text)
    }
    void Notification(i18next.t(`${uiKey}.palette.${toFile ? 'exportedFile' : 'copied'}`), 5000)
  } catch {
    await Alert(i18next.t(`${uiKey}.palette.${toFile ? 'exportFileFailed' : 'copyFailed'}`))
  }
}
