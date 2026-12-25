import i18next from 'i18next'
import { announce } from './Accessibility'
import { DOMCacheGetOrSet } from './Cache/DOM'
import { ascensionEffectiveCorruptionLevel } from './Corruptions'
import { cubes } from './CubeExperimental'
import { labelText } from './i18n'
import { calculateSingularityDebuff } from './singularity'
import { format, player } from './Synergism'
import { Alert, revealStuff } from './UpdateHTML'

interface IPlatBaseCost {
  obtainium: number
  offerings: number
  cubes: number
  tesseracts: number
  hypercubes: number
  platonics: number
  abyssals: number
  maxLevel: number
  priceMult?: number
}

const platonicResources = [
  'obtainium',
  'offerings',
  'cubes',
  'tesseracts',
  'hypercubes',
  'platonics',
  'abyssals'
] as const
const platonicResourceNames = [
  'obtainium',
  'offerings',
  'wowCubes',
  'wowTesseracts',
  'wowHypercubes',
  'wowPlatonicCubes',
  'wowAbyssals'
] as const

const getPlatonicUpgradePriceMultiplier = (index: number, level = player.platonicUpgrades[index]) => {
  let priceMultiplier = 1
  if (platUpgradeBaseCosts[index].priceMult) {
    priceMultiplier = Math.pow(
      platUpgradeBaseCosts[index].priceMult,
      Math.pow(level / (platUpgradeBaseCosts[index].maxLevel - 1), 1.25)
    )
  }

  return priceMultiplier * calculateSingularityDebuff('Platonic Costs')
}

const platUpgradeBaseCosts: Record<number, IPlatBaseCost> = {
  1: {
    // obtainium: 1e70,
    obtainium: 10,
    offerings: 1e46,
    cubes: 1e14,
    tesseracts: 1e7,
    hypercubes: 1e6,
    platonics: 1e5,
    abyssals: 0,
    maxLevel: 30,
    priceMult: 2
  },
  2: {
    // obtainium: 3e70,
    obtainium: 10,
    offerings: 3e46,
    cubes: 1e12,
    tesseracts: 1e9,
    hypercubes: 1e6,
    platonics: 1e5,
    abyssals: 0,
    maxLevel: 30,
    priceMult: 2
  },
  3: {
    // obtainium: 1e74,
    obtainium: 10,
    offerings: 1e47,
    cubes: 1e12,
    tesseracts: 1e7,
    hypercubes: 1e8,
    platonics: 1e5,
    abyssals: 0,
    maxLevel: 30,
    priceMult: 2
  },
  4: {
    // obtainium: 3e74,
    obtainium: 10,
    offerings: 3e47,
    cubes: 1e13,
    tesseracts: 1e8,
    hypercubes: 1e7,
    platonics: 1e7,
    abyssals: 0,
    maxLevel: 30,
    priceMult: 2
  },
  5: {
    // obtainium: 1e80,
    obtainium: 1,
    offerings: 1e59,
    cubes: 1e14,
    tesseracts: 1e9,
    hypercubes: 1e8,
    platonics: 1e7,
    abyssals: 0,
    maxLevel: 1
  },
  6: {
    // obtainium: 1e82,
    obtainium: 1,
    offerings: 1e61,
    cubes: 1e15,
    tesseracts: 1e9,
    hypercubes: 1e8,
    platonics: 1e7,
    abyssals: 0,
    maxLevel: 10
  },
  7: {
    // obtainium: 1e84,
    obtainium: 1,
    offerings: 3e62,
    cubes: 2e15,
    tesseracts: 2e9,
    hypercubes: 2e8,
    platonics: 1.5e7,
    abyssals: 0,
    maxLevel: 10
  },
  8: {
    // obtainium: 1e87,
    obtainium: 1,
    offerings: 1e64,
    cubes: 4e15,
    tesseracts: 4e9,
    hypercubes: 4e8,
    platonics: 3e7,
    abyssals: 0,
    maxLevel: 5
  },
  9: {
    // obtainium: 1e90,
    obtainium: 1,
    offerings: 1e66,
    cubes: 1e16,
    tesseracts: 1e10,
    hypercubes: 1e9,
    platonics: 5e7,
    abyssals: 0,
    maxLevel: 1
  },
  10: {
    // obtainium: 1e93,
    obtainium: 1,
    offerings: 1e68,
    cubes: 1e18,
    tesseracts: 1e12,
    hypercubes: 1e11,
    platonics: 1e9,
    abyssals: 0,
    maxLevel: 1
  },
  11: {
    // obtainium: 2e96,
    obtainium: 1,
    offerings: 1e70,
    cubes: 2e17,
    tesseracts: 2e11,
    hypercubes: 2e10,
    platonics: 2e8,
    abyssals: 0,
    maxLevel: 1
  },
  12: {
    // obtainium: 1e100,
    obtainium: 1,
    offerings: 1e72,
    cubes: 1e18,
    tesseracts: 1e12,
    hypercubes: 1e11,
    platonics: 1e9,
    abyssals: 0,
    maxLevel: 10
  },
  13: {
    // obtainium: 2e104,
    obtainium: 1,
    offerings: 1e74,
    cubes: 2e19,
    tesseracts: 4e12,
    hypercubes: 4e11,
    platonics: 4e9,
    abyssals: 0,
    maxLevel: 1
  },
  14: {
    // obtainium: 1e108,
    obtainium: 1,
    offerings: 1e77,
    cubes: 4e20,
    tesseracts: 1e13,
    hypercubes: 1e12,
    platonics: 1e10,
    abyssals: 0,
    maxLevel: 1
  },
  15: {
    // obtainium: 1e115,
    obtainium: 1,
    offerings: 1e80,
    cubes: 1e23,
    tesseracts: 1e15,
    hypercubes: 1e14,
    platonics: 1e12,
    abyssals: 1,
    maxLevel: 1
  },
  16: {
    // obtainium: 1e140,
    obtainium: 1,
    offerings: 1e110,
    cubes: 0,
    tesseracts: 0,
    hypercubes: 2.5e15,
    platonics: 0,
    abyssals: 0,
    maxLevel: 100,
    priceMult: 10
  },
  17: {
    // obtainium: 1e145,
    obtainium: 1,
    offerings: 1e113,
    cubes: 0,
    tesseracts: 0,
    hypercubes: 1e19,
    platonics: 0,
    abyssals: 2,
    maxLevel: 20,
    priceMult: 10
  },
  18: {
    // obtainium: 1e150,
    obtainium: 1,
    offerings: 1e116,
    cubes: 0,
    tesseracts: 0,
    hypercubes: 1e19,
    platonics: 0,
    abyssals: 4,
    maxLevel: 40,
    priceMult: 500
  },
  19: {
    // obtainium: 1e160,
    obtainium: 1,
    offerings: 1e121,
    cubes: 0,
    tesseracts: 0,
    hypercubes: 1e21,
    platonics: 0,
    abyssals: 64,
    maxLevel: 50,
    priceMult: 200
  },
  20: {
    // obtainium: 1e180,
    obtainium: 1,
    offerings: 1e130,
    cubes: 1e45,
    tesseracts: 1e28,
    hypercubes: 1e25,
    platonics: 1e25,
    abyssals: Math.pow(2, 30) - 1,
    maxLevel: 1
  }
}

const checkPlatonicUpgrade = (
  index: number,
  auto = false
): Record<keyof (IPlatBaseCost & { canBuy: boolean }), boolean> => {
  let checksum = 0
  const checks: Record<string, boolean> = {
    obtainium: false,
    offerings: false,
    cubes: false,
    tesseracts: false,
    hypercubes: false,
    platonics: false,
    abyssals: false,
    canBuy: false
  }
  const priceMultiplier = getPlatonicUpgradePriceMultiplier(index)

  for (let i = 0; i < platonicResources.length - 1; i++) {
    if (auto && (platonicResources[i] === 'obtainium' || platonicResources[i] === 'offerings')) {
      checksum++
      checks[platonicResources[i]] = true
    } else if (
      Math.floor(platUpgradeBaseCosts[index][platonicResources[i]] * priceMultiplier)
        <= (player[platonicResourceNames[i]] as number)
    ) {
      checksum++
      checks[platonicResources[i]] = true
    }
  }

  if (
    platUpgradeBaseCosts[index].abyssals === 0
    || player.hepteracts.abyss.BAL >= Math.floor(platUpgradeBaseCosts[index].abyssals * priceMultiplier)
  ) {
    checksum++
    checks.abyssals = true
  }

  if (checksum === platonicResources.length && player.platonicUpgrades[index] < platUpgradeBaseCosts[index].maxLevel) {
    checks.canBuy = true
  }
  return checks
}

type PlatonicResource = typeof platonicResources[number]

const isPlatonicResourceAffordable = (resource: PlatonicResource, amount: number) => {
  if (resource === 'abyssals') {
    return amount === 0 || player.hepteracts.abyss.BAL >= amount
  }
  return amount <= (player[platonicResourceNames[platonicResources.indexOf(resource)]] as number)
}

const getPlatonicUpgradeCosts = (index: number) => {
  const costs: Record<PlatonicResource, number> = {
    obtainium: 0,
    offerings: 0,
    cubes: 0,
    tesseracts: 0,
    hypercubes: 0,
    platonics: 0,
    abyssals: 0
  }
  const buyMax = player.maxPlatToggle && player.singularityCount > 0
  const maxLevel = platUpgradeBaseCosts[index].maxLevel
  const startLevel = Math.min(player.platonicUpgrades[index], maxLevel - 1)
  let levels = 0

  while (startLevel + levels < maxLevel) {
    const priceMultiplier = getPlatonicUpgradePriceMultiplier(index, startLevel + levels)
    const nextCosts = platonicResources.map((resource) =>
      costs[resource] + Math.floor(platUpgradeBaseCosts[index][resource] * priceMultiplier)
    )

    if (levels > 0 && !platonicResources.every((resource, i) => isPlatonicResourceAffordable(resource, nextCosts[i]))) {
      break
    }

    platonicResources.forEach((resource, i) => {
      costs[resource] = nextCosts[i]
    })
    levels++

    if (!buyMax) {
      break
    }
  }

  const affordable = Object.fromEntries(
    platonicResources.map((resource) => [resource, isPlatonicResourceAffordable(resource, costs[resource])])
  ) as Record<PlatonicResource, boolean>

  return { levels, costs, affordable }
}

const platonicCorruptionCubeBonusRates: Record<number, number> = {
  1: 0.01,
  2: 0.02,
  3: 0.03,
  4: 0.04
}

export const platonicCorruptionCubeBonus = (index: number, effectiveLevel = ascensionEffectiveCorruptionLevel()) => {
  return (platonicCorruptionCubeBonusRates[index] ?? 0) * effectiveLevel
    * player.platonicUpgrades[index]
}

const platonicDescriptionHTML = (index: number) => {
  const description = i18next.t(`wowCubes.platonicUpgrades.descriptions.${index}`)
  if (platonicCorruptionCubeBonusRates[index] === undefined) {
    return description
  }
  return `${description}<br>${
    i18next.t('wowCubes.platonicUpgrades.descriptionBox.currentBonus', {
      num: format(100 * platonicCorruptionCubeBonus(index), 2, true)
    })
  }`
}

export const createPlatonicDescription = (index: number) => {
  let translationKey = 'wowCubes.platonicUpgrades.descriptionBox.upgradeLevel'
  if (player.platonicUpgrades[index] === platUpgradeBaseCosts[index].maxLevel) {
    translationKey = 'wowCubes.platonicUpgrades.descriptionBox.upgradeLevelMaxed'
  }
  const resourceCheck = checkPlatonicUpgrade(index)
  const upgradeCosts = getPlatonicUpgradeCosts(index)

  DOMCacheGetOrSet('platonicUpgradeDescription').innerHTML = platonicDescriptionHTML(index)
  DOMCacheGetOrSet('platonicUpgradeLevel').textContent = i18next.t(translationKey, {
    a: format(player.platonicUpgrades[index]),
    b: format(platUpgradeBaseCosts[index].maxLevel),
    c: format(upgradeCosts.levels)
  })
  DOMCacheGetOrSet('platonicOfferingCost').textContent = i18next.t(
    'wowCubes.platonicUpgrades.descriptionBox.offeringCost',
    {
      a: format(player.offerings),
      b: format(upgradeCosts.costs.offerings)
    }
  )
  DOMCacheGetOrSet('platonicObtainiumCost').textContent = i18next.t(
    'wowCubes.platonicUpgrades.descriptionBox.obtainiumCost',
    {
      a: format(player.obtainium),
      b: format(upgradeCosts.costs.obtainium)
    }
  )
  DOMCacheGetOrSet('platonicCubeCost').textContent = i18next.t('wowCubes.platonicUpgrades.descriptionBox.cubeCost', {
    a: format(player.wowCubes),
    b: format(upgradeCosts.costs.cubes)
  })
  DOMCacheGetOrSet('platonicTesseractCost').textContent = i18next.t(
    'wowCubes.platonicUpgrades.descriptionBox.tesseractCost',
    {
      a: format(player.wowTesseracts),
      b: format(upgradeCosts.costs.tesseracts)
    }
  )
  DOMCacheGetOrSet('platonicHypercubeCost').textContent = i18next.t(
    'wowCubes.platonicUpgrades.descriptionBox.hypercubeCost',
    {
      a: format(player.wowHypercubes),
      b: format(upgradeCosts.costs.hypercubes)
    }
  )
  DOMCacheGetOrSet('platonicPlatonicCost').textContent = i18next.t(
    'wowCubes.platonicUpgrades.descriptionBox.platonicCost',
    {
      a: format(player.wowPlatonicCubes),
      b: format(upgradeCosts.costs.platonics)
    }
  )
  DOMCacheGetOrSet('platonicHepteractCost').textContent = i18next.t(
    'wowCubes.platonicUpgrades.descriptionBox.hepteractCost',
    {
      a: format(player.hepteracts.abyss.BAL),
      b: format(upgradeCosts.costs.abyssals)
    }
  )

  DOMCacheGetOrSet('platonicOfferingCost').style.color = upgradeCosts.affordable.offerings
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'
  DOMCacheGetOrSet('platonicObtainiumCost').style.color = upgradeCosts.affordable.obtainium
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'
  DOMCacheGetOrSet('platonicCubeCost').style.color = upgradeCosts.affordable.cubes
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'
  DOMCacheGetOrSet('platonicTesseractCost').style.color = upgradeCosts.affordable.tesseracts
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'
  DOMCacheGetOrSet('platonicHypercubeCost').style.color = upgradeCosts.affordable.hypercubes
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'
  DOMCacheGetOrSet('platonicPlatonicCost').style.color = upgradeCosts.affordable.platonics
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'
  DOMCacheGetOrSet('platonicHepteractCost').style.color = upgradeCosts.affordable.abyssals
    ? 'var(--lime-color)'
    : 'var(--crimson-text-color)'

  if (player.platonicUpgrades[index] < platUpgradeBaseCosts[index].maxLevel) {
    DOMCacheGetOrSet('platonicUpgradeLevel').style.color = 'var(--cyan-color)'

    if (resourceCheck.canBuy) {
      DOMCacheGetOrSet('platonicCanBuy').style.color = 'var(--gold-color)'
      DOMCacheGetOrSet('platonicCanBuy').textContent = i18next.t(
        'wowCubes.platonicUpgrades.descriptionBox.platonicCanBuy'
      )
    } else {
      DOMCacheGetOrSet('platonicCanBuy').style.color = 'var(--crimson-text-color)'
      DOMCacheGetOrSet('platonicCanBuy').textContent = i18next.t(
        'wowCubes.platonicUpgrades.descriptionBox.platonicCannotBuy'
      )
    }
  }

  if (player.platonicUpgrades[index] === platUpgradeBaseCosts[index].maxLevel) {
    DOMCacheGetOrSet('platonicUpgradeLevel').style.color = 'var(--gold-color)'
    DOMCacheGetOrSet('platonicCanBuy').style.color = 'var(--orchid-text-color)'
    DOMCacheGetOrSet('platonicCanBuy').textContent = i18next.t(
      'wowCubes.platonicUpgrades.descriptionBox.platonicCanBuyMaxed'
    )
  }

  const button = DOMCacheGetOrSet(`platUpg${index}`)
  const status = resourceCheck.canBuy ? 'modalCanBuy' : 'modalCannotBuy'
  button.setAttribute(
    'aria-description',
    labelText([
      DOMCacheGetOrSet('platonicUpgradeDescription').innerHTML,
      DOMCacheGetOrSet('platonicUpgradeLevel').textContent,
      player.platonicUpgrades[index] < platUpgradeBaseCosts[index].maxLevel
        ? i18next.t(`wowCubes.platonicUpgrades.descriptionBox.${status}`)
        : ''
    ].join(' '))
  )
}

export const platonicUpgradeModalHTML = (index: number, iconStyle?: string) => {
  const resourceCheck = checkPlatonicUpgrade(index)
  const upgradeCosts = getPlatonicUpgradeCosts(index)
  const maxed = player.platonicUpgrades[index] === platUpgradeBaseCosts[index].maxLevel
  const levelTranslationKey = maxed
    ? 'wowCubes.platonicUpgrades.descriptionBox.upgradeLevelMaxed'
    : 'wowCubes.platonicUpgrades.descriptionBox.upgradeLevel'
  const statusTranslationKey = maxed
    ? 'wowCubes.platonicUpgrades.descriptionBox.modalMaxed'
    : resourceCheck.canBuy
    ? 'wowCubes.platonicUpgrades.descriptionBox.modalCanBuy'
    : 'wowCubes.platonicUpgrades.descriptionBox.modalCannotBuy'
  const statusClass = maxed ? 'maxed' : resourceCheck.canBuy ? 'affordable' : 'unaffordable'
  const imageHTML = iconStyle
    ? `<img src="Pictures/img_transparent.png" alt="" class="platonicUpgradeModalIcon" style='${iconStyle}' data-modal-preserve="children">`
    : ''
  const resourceCosts = [
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.offeringCost', {
        a: format(player.offerings),
        b: format(upgradeCosts.costs.offerings)
      }),
      affordable: upgradeCosts.affordable.offerings
    },
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.obtainiumCost', {
        a: format(player.obtainium),
        b: format(upgradeCosts.costs.obtainium)
      }),
      affordable: upgradeCosts.affordable.obtainium
    },
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.cubeCost', {
        a: format(player.wowCubes),
        b: format(upgradeCosts.costs.cubes)
      }),
      affordable: upgradeCosts.affordable.cubes
    },
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.tesseractCost', {
        a: format(player.wowTesseracts),
        b: format(upgradeCosts.costs.tesseracts)
      }),
      affordable: upgradeCosts.affordable.tesseracts
    },
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.hypercubeCost', {
        a: format(player.wowHypercubes),
        b: format(upgradeCosts.costs.hypercubes)
      }),
      affordable: upgradeCosts.affordable.hypercubes
    },
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.platonicCost', {
        a: format(player.wowPlatonicCubes),
        b: format(upgradeCosts.costs.platonics)
      }),
      affordable: upgradeCosts.affordable.platonics
    },
    {
      text: i18next.t('wowCubes.platonicUpgrades.descriptionBox.hepteractCost', {
        a: format(player.hepteracts.abyss.BAL),
        b: format(upgradeCosts.costs.abyssals)
      }),
      affordable: upgradeCosts.affordable.abyssals
    }
  ]

  return `<div class="platonicUpgradeModal">
    <div class="platonicUpgradeModalTitle" data-modal-preserve="children">
      ${imageHTML}
      <span>${
    i18next.t('wowCubes.platonicUpgrades.descriptionBox.modalTitle', {
      index: format(index, 0, true)
    })
  }</span>
    </div>
    <div class="platonicUpgradeModalDescription">${platonicDescriptionHTML(index)}</div>
    <div class="platonicUpgradeModalLevel ${maxed ? 'maxed' : ''}">${
    i18next.t(levelTranslationKey, {
      a: format(player.platonicUpgrades[index]),
      b: format(platUpgradeBaseCosts[index].maxLevel),
      c: format(upgradeCosts.levels)
    })
  }</div>
    <div class="platonicUpgradeModalCosts">${
    resourceCosts.map(({ text, affordable }) =>
      `<div class="${affordable ? 'affordable' : 'unaffordable'}">${text}</div>`
    ).join('')
  }</div>
    <div class="platonicUpgradeModalStatus ${statusClass}">${i18next.t(statusTranslationKey)}</div>
  </div>`
}

export const maxedPlatonicUpgradeCount = () => {
  return Object.entries(platUpgradeBaseCosts).filter(([index, { maxLevel }]) =>
    player.platonicUpgrades[Number(index)] >= maxLevel
  ).length
}

const corruptionScalingPlatonicUpgrades = [6, 7, 8, 9, 11, 12, 13, 14]
const corruptionScalingPerMaxedUpgrade = 0.025

export const platonicCorruptionScalingReduction = () => {
  const maxed =
    corruptionScalingPlatonicUpgrades.filter((index) =>
      player.platonicUpgrades[index] >= platUpgradeBaseCosts[index].maxLevel
    ).length
  return corruptionScalingPerMaxedUpgrade * maxed
}

const constructionPerMaxedPlatonicUpgrade = 1.5

export const maxedPlatonicUpgradeConstruction = () => constructionPerMaxedPlatonicUpgrade * maxedPlatonicUpgradeCount()

export const challenge15PlatonicConstruction = () => {
  return player.currentChallenge.ascension === 15 ? maxedPlatonicUpgradeConstruction() : 0
}

export const clampPlatonicUpgradeLevelsToCaps = () => {
  for (const [index, { maxLevel }] of Object.entries(platUpgradeBaseCosts)) {
    player.platonicUpgrades[Number(index)] = Math.min(player.platonicUpgrades[Number(index)], maxLevel)
  }
}

export const updatePlatonicUpgradeBG = (i: number) => {
  const a = DOMCacheGetOrSet(`platUpg${i}`)

  const maxLevel = platUpgradeBaseCosts[i].maxLevel
  a.classList.remove('green-background', 'purple-background')

  if (player.platonicUpgrades[i] > 0 && player.platonicUpgrades[i] < maxLevel) {
    a.classList.add('purple-background')
  } else if (player.platonicUpgrades[i] === maxLevel) {
    a.classList.add('green-background')
  }
}

export const buyPlatonicUpgrades = (index: number, auto = false) => {
  if (index <= 0) return
  const previousLevel = player.platonicUpgrades[index]

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const resourceCheck = checkPlatonicUpgrade(index, auto)
    const priceMultiplier = getPlatonicUpgradePriceMultiplier(index)

    if (resourceCheck.canBuy) {
      player.platonicUpgrades[index] += 1
      // Auto Platonic Upgrades no longer claim the cost of Offerings and Obtainiums
      if (!auto) {
        player.obtainium = player.obtainium.sub(Math.floor(platUpgradeBaseCosts[index].obtainium * priceMultiplier))
        player.offerings = player.offerings.sub(Math.floor(platUpgradeBaseCosts[index].offerings * priceMultiplier))
      }
      cubes.wowCubes.sub(Math.floor(platUpgradeBaseCosts[index].cubes * priceMultiplier))
      cubes.wowTesseracts.sub(Math.floor(platUpgradeBaseCosts[index].tesseracts * priceMultiplier))
      cubes.wowHypercubes.sub(Math.floor(platUpgradeBaseCosts[index].hypercubes * priceMultiplier))
      cubes.wowPlatonicCubes.sub(Math.floor(platUpgradeBaseCosts[index].platonics * priceMultiplier))
      player.hepteracts.abyss.BAL -= Math.floor(platUpgradeBaseCosts[index].abyssals * priceMultiplier)

      if (index === 20 && !auto && player.singularityCount === 0) {
        void Alert(
          i18next.t('wowCubes.platonicUpgrades.20Bought')
        )
      }
    } else {
      break
    }

    if (
      player.platonicUpgrades[index] === platUpgradeBaseCosts[index].maxLevel || player.singularityCount === 0
      || !player.maxPlatToggle
    ) {
      break
    }
  }
  createPlatonicDescription(index)
  if (!auto) {
    const level = player.platonicUpgrades[index]
    const max = platUpgradeBaseCosts[index].maxLevel
    const result = level > previousLevel ? 'purchased' : level >= max ? 'alreadyMaxed' : 'unaffordable'
    announce(i18next.t(`wowCubes.platonicUpgrades.descriptionBox.${result}`, { index, level, max }))
  }
  updatePlatonicUpgradeBG(index)
  revealStuff()
}

export const autoBuyPlatonicUpgrades = () => {
  if (
    player.autoPlatonicUpgradesToggle
    && player.highestSingularityCount >= 50
  ) {
    for (let i = 1; i < player.platonicUpgrades.length; i++) {
      if (player.platonicUpgrades[i] < platUpgradeBaseCosts[i].maxLevel) {
        const resourceCheck = checkPlatonicUpgrade(i, true)
        if (resourceCheck.canBuy) {
          buyPlatonicUpgrades(i, true)
        }
      }
    }
  }
}
