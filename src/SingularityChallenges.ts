import i18next from 'i18next'
import { DOMCacheGetOrSet } from './Cache/DOM'
import {
  calculateAmbrosiaRewardLuck,
  calculateBarEXALTPurpleFillChance,
  calculateBarEXALTPurpleHoneyRequirement,
  calculateExalt3AscensionLimit,
  calculateExalt4EffectiveSingularityMultiplier,
  calculateExalt6PenaltyPerSecond,
  calculateExalt6TimeLimit,
  calculateRedAmbrosiaRewardLuck,
  calculateRequiredBlueberryTimeEXALT,
  calculateRequiredRedAmbrosiaTimeEXALT
} from './Calculate'
import { singularity } from './Reset'
import { RuneType } from './Runes'
import { format, player } from './Synergism'
import { Alert, Confirm } from './UpdateHTML'
import { toOrdinal } from './Utility'
import { Globals as G } from './Variables'

export type SingularityChallengeRewards = {
  noSingularityUpgrades: {
    cubes: number
    goldenQuarks: number
    blueberries: number
    shopUpgrade: boolean
    additiveLuckMult: number
    shopUpgrade2: boolean
  }
  oneChallengeCap: {
    blueberrySpeedMult: number
    capIncrease: number
    freeCorruptionLevel: number
    shopUpgrade: boolean
    shopUpgrade2: boolean
    reinCapIncrease2: number
    ascCapIncrease2: number
  }
  noOcteracts: {
    octeractPow: number
    offeringBonus: boolean
    obtainiumBonus: boolean
    shopUpgrade: boolean
  }
  limitedAscensions: {
    ascensionSpeedMult: number
    hepteractCap: boolean
    shopUpgrade: boolean
    shopUpgrade2: boolean
  }
  noAmbrosiaUpgrades: {
    bonusAmbrosia: number
    blueberries: number
    additiveLuckMult: number
    ambrosiaLuck: number
    redLuck: number
    blueberrySpeedMult: number
    redSpeedMult: number
    shopUpgrade: boolean
    shopUpgrade2: boolean
  }
  noQuarkUpgrades: {
    freeObtainiumLevels: number
    freeOfferingLevels: number
    freeSpeedLevels: number
    freeCubeLevels: number
    freeQuarkLevel: number
    freeInfinityLevels: number
    shopUpgrade: boolean
    topHatUnlock: boolean
  }
  limitedTime: {
    preserveQuarks: boolean
    quarkMult: number
    globalSpeed: number
    ascensionSpeed: number
    barRequirementMultiplier: number
    shopUpgrade: boolean
    shopUpgrade2: boolean
  }
  sadisticPrequel: {
    extraFree: number
    quarkMult: number
    freeUpgradeMult: number
    shopUpgrade: boolean
    shopUpgrade2: boolean
    shopUpgrade3: boolean
  }
  taxmanLastStand: {
    shopUpgrade: boolean
    talismanUnlock: boolean
    talismanFreeLevel: number
    talismanRuneEffect: number
    purpleHoneyLuck: number
    purpleBarSize: number
  }
  barDependence: {
    purpleAmbrosiaCostReduction: number
    purpleHoneyLuck: number
    blueberries: number
    shopUpgrade: boolean
  }
}

export type SingularityChallengeDataKeys = keyof SingularityChallengeRewards

interface ISingularityChallengeData {
  baseReq: number
  maxCompletions: number
  unlockSingularity: number
  HTMLTag: SingularityChallengeDataKeys
  singularityRequirement: (baseReq: number, completions: number) => number
  achievementPointValue: (n: number) => number
  scalingrewardcount: number
  uniquerewardcount: number
  alternateDescription?: () => string
}

interface ISingularityChallengeDataWithEffect<
  T extends SingularityChallengeDataKeys,
  K extends keyof SingularityChallengeRewards[T]
> extends ISingularityChallengeData {
  effect: (n: number, key: K) => SingularityChallengeRewards[T][K]
}

export class SingularityChallenge {
  public baseReq
  public maxCompletions
  public unlockSingularity
  public HTMLTag
  public singularityRequirement
  public achievementPointValue
  public alternateDescription
  public scalingrewardcount
  public uniquerewardcount
  public exaltNumber
  #key: string

  public constructor (data: ISingularityChallengeData, key: string, exaltNumber: number) {
    this.#key = key
    this.exaltNumber = exaltNumber
    this.baseReq = data.baseReq
    this.maxCompletions = data.maxCompletions
    this.unlockSingularity = data.unlockSingularity
    this.HTMLTag = data.HTMLTag
    this.singularityRequirement = data.singularityRequirement
    this.achievementPointValue = data.achievementPointValue
    this.alternateDescription = data.alternateDescription ?? undefined
    this.scalingrewardcount = data.scalingrewardcount
    this.uniquerewardcount = data.uniquerewardcount
  }

  public get name () {
    return i18next.t(`singularityChallenge.data.${this.#key}.name`)
  }

  get #unprocessedName () {
    return i18next.t(`singularityChallenge.data.${this.#key}.name`, { applyPostProcessor: false })
  }

  public get description () {
    return i18next.t(`singularityChallenge.data.${this.#key}.description`)
  }

  public computeSingularityRquirement () {
    return this.singularityRequirement(this.baseReq, player.singularityChallenges[this.HTMLTag].completions)
  }

  public updateChallengeCompletions () {
    let updateVal = 0
    while (
      this.singularityRequirement(this.baseReq, updateVal)
        <= player.singularityChallenges[this.HTMLTag].highestSingularityCompleted
    ) {
      updateVal += 1
    }

    player.singularityChallenges[this.HTMLTag].completions = Math.min(this.maxCompletions, updateVal)
  }

  public challengeEntryHandler () {
    if (!player.singularityChallenges[this.HTMLTag].enabled) {
      return this.enableChallenge()
    } else {
      return this.exitChallenge(player.runeLevels[RuneType.Antiquities] > 0)
    }
  }

  public async enableChallenge () {
    if (player.highestSingularityCount < this.unlockSingularity) {
      return Alert(
        i18next.t('singularityChallenge.enterChallenge.lowSingularity')
      )
    }
    const confirmation = await Confirm(
      i18next.t('singularityChallenge.enterChallenge.confirmation', {
        name: this.#unprocessedName
      })
    )

    if (!confirmation) {
      return Alert(i18next.t('singularityChallenge.enterChallenge.decline'))
    }

    if (!player.insideSingularityChallenge) {
      const setSingularity = this.computeSingularityRquirement()
      player.singularityChallenges[this.HTMLTag].enabled = true
      G.currentSingChallenge = this.HTMLTag
      player.insideSingularityChallenge = true
      singularity(setSingularity)

      this.updateChallengeHTML()
      return Alert(
        i18next.t('singularityChallenge.enterChallenge.acceptSuccess', {
          name: this.#unprocessedName,
          tier: player.singularityChallenges[this.HTMLTag].completions + 1,
          singReq: this.computeSingularityRquirement()
        })
      )
    } else {
      return Alert(
        i18next.t('singularityChallenge.exitChallenge.acceptFailure')
      )
    }
  }

  public async exitChallenge (success: boolean) {
    if (!success) {
      const extra = player.runeLevels[RuneType.Antiquities] === 0
        ? i18next.t('singularityChallenge.exitChallenge.incompleteWarning')
        : ''
      const confirmation = await Confirm(
        i18next.t('singularityChallenge.exitChallenge.confirmation', {
          name: this.#unprocessedName,
          tier: player.singularityChallenges[this.HTMLTag].completions + 1,
          warning: extra
        })
      )
      if (!confirmation) {
        return Alert(i18next.t('singularityChallenge.exitChallenge.decline'))
      }
    }

    if (!player.singularityChallenges[this.HTMLTag].enabled) {
      return
    }

    player.singularityChallenges[this.HTMLTag].enabled = false
    G.currentSingChallenge = undefined
    player.insideSingularityChallenge = false
    const highestSingularityHold = player.highestSingularityCount
    const exalt = {
      exalt: this.exaltNumber,
      exaltTier: player.singularityChallenges[this.HTMLTag].completions + 1
    }
    this.updateIconHTML()
    if (success) {
      player.singularityChallenges[this.HTMLTag].highestSingularityCompleted = player.singularityCount
      this.updateChallengeCompletions()
      singularity(highestSingularityHold, exalt)
      return Alert(
        i18next.t('singularityChallenge.exitChallenge.acceptSuccess', {
          tier: toOrdinal(player.singularityChallenges[this.HTMLTag].completions),
          name: this.#unprocessedName
        })
      )
    } else {
      singularity(highestSingularityHold, exalt)
      return Alert(
        i18next.t('singularityChallenge.exitChallenge.acceptFailure')
      )
    }
  }

  /**
   * Given a Singularity Challenge, give a concise information regarding its data.
   * @returns A string that details the name, description, metadata.
   */
  toString (): string {
    const color = player.singularityChallenges[this.HTMLTag].completions === this.maxCompletions
      ? 'var(--orchid-text-color)'
      : 'var(--white-color)'
    const enabled = player.singularityChallenges[this.HTMLTag].enabled
      ? `<span style="color: var(--red-text-color)">${
        i18next.t(
          'general.enabled'
        )
      }</span>`
      : ''
    return `<span style="color: var(--gold-color)">${this.name}</span> ${enabled}
      ${
      i18next.t(
        'singularityChallenge.toString.tiersCompleted'
      )
    }: <span style="color: ${color}">${
      player.singularityChallenges[this.HTMLTag].completions
    }/${this.maxCompletions}</span>
      <span style="color: var(--pink-color)">${
      i18next.t(
        'singularityChallenge.toString.canEnter',
        {
          unlockSing: this.unlockSingularity,
          highestSing: player.highestSingularityCount
        }
      )
    }</span>
    <span style="color: var(--gold-color)">${
      i18next.t(
        'singularityChallenge.toString.currentTierSingularity'
      )
    } <span style="color: var(--orchid-text-color)">${
      this.singularityRequirement(
        this.baseReq,
        player.singularityChallenges[this.HTMLTag].completions
      )
    }</span></span>
    <span style="color: var(--lightblue-color)">${
      this.alternateDescription !== undefined ? this.alternateDescription() : this.description
    }</span>`
  }
  // Numerates through total reward count for Scaling & Unique string for EXALTS.
  scaleString (): string {
    let text = ''
    for (let i = 1; i <= this.scalingrewardcount; i++) {
      const list = i18next.t(`singularityChallenge.data.${this.HTMLTag}.ScalingReward${i}`)
      text += i > 1 ? `\n${list}` : list
    }
    return text
  }

  // Ditto. Also worth mentioning this implementation means the list size can be arbitrary!
  uniqueString (): string {
    let text = ''
    for (let i = 1; i <= this.uniquerewardcount; i++) {
      const list = i18next.t(`singularityChallenge.data.${this.HTMLTag}.UniqueReward${i}`)
      text += i > 1 ? `\n${list}` : list
    }
    return text
  }

  public updateChallengeHTML (): void {
    DOMCacheGetOrSet('singularityChallengesInfo').innerHTML = this.toString()
    DOMCacheGetOrSet('singularityChallengesScalingRewards').innerHTML = this.scaleString()
    DOMCacheGetOrSet('singularityChallengesUniqueRewards').innerHTML = this.uniqueString()
  }

  public modalHTML (): string {
    return `<div class="singularityChallengeDetails">
      <p class="singularityChallengesInfo">${this.toString()}</p>
      <div class="singularityChallengeAllRewards">
        <p class="singularityChallengeScalingHeader">${i18next.t('singularityChallenge.ScalingHeader')}</p>
        <p class="singularityChallengeUniqueHeader">${i18next.t('singularityChallenge.UniqueHeader')}</p>
        <p class="singularityChallengesScalingRewards">${this.scaleString()}</p>
        <p class="singularityChallengesUniqueRewards">${this.uniqueString()}</p>
      </div>
    </div>`
  }

  public updateIconHTML (): void {
    const color = player.singularityChallenges[this.HTMLTag].enabled ? 'var(--orchid-background-color)' : ''
    DOMCacheGetOrSet(this.HTMLTag).style.backgroundColor = color
    DOMCacheGetOrSet(this.HTMLTag).setAttribute(
      'aria-pressed',
      `${player.singularityChallenges[this.HTMLTag].enabled}`
    )
  }

  public get rewardAP () {
    return this.achievementPointValue(player.singularityChallenges[this.HTMLTag].completions)
  }

  public get maxAP () {
    return this.achievementPointValue(this.maxCompletions)
  }
}

export const singularityChallengeData: {
  [K in SingularityChallengeDataKeys]: ISingularityChallengeDataWithEffect<K, keyof SingularityChallengeRewards[K]>
} = {
  noSingularityUpgrades: {
    baseReq: 1,
    maxCompletions: 15,
    unlockSingularity: 25,
    HTMLTag: 'noSingularityUpgrades',
    singularityRequirement: (baseReq: number, completions: number) => {
      return baseReq + 16 * completions + 8 * (completions >= 9 ? 1 : 0)
    },
    achievementPointValue: (n) => {
      return 15 * n
    },
    scalingrewardcount: 2,
    uniquerewardcount: 5,
    effect: (n, key) => {
      if (key === 'cubes') {
        return 1 + n
      } else if (key === 'goldenQuarks') {
        return 1 + 0.12 * +(n > 0)
      } else if (key === 'blueberries') {
        return +(n > 0)
      } else if (key === 'shopUpgrade') {
        return n >= 10
      } else if (key === 'additiveLuckMult') {
        return n >= 15 ? 0.05 : 0
      } else {
        return n >= 15 // shopUpgrade2
      }
    }
  },
  oneChallengeCap: {
    baseReq: 10,
    maxCompletions: 15,
    unlockSingularity: 40,
    HTMLTag: 'oneChallengeCap',
    singularityRequirement: (baseReq: number, completions: number) => {
      return baseReq + 19 * completions - 2 * (completions >= 14 ? 1 : 0)
    },
    achievementPointValue: (n) => {
      return 15 * n
    },
    scalingrewardcount: 3,
    uniquerewardcount: 5,
    effect: (n, key) => {
      if (key === 'blueberrySpeedMult') {
        return (1 + n / 60)
      } else if (key === 'capIncrease') {
        return 3 * +(n > 0)
      } else if (key === 'freeCorruptionLevel') {
        return n >= 1 ? 1 + 0.2 * n : 0
      } else if (key === 'shopUpgrade') {
        return n >= 5
      } else if (key === 'shopUpgrade2') {
        return n >= 12
      } else if (key === 'reinCapIncrease2') {
        return 7 * +(n >= 15)
      } else {
        return 2 * +(n >= 15) // ascCapIncrease2
      }
    }
  },
  noOcteracts: {
    baseReq: 75,
    maxCompletions: 15,
    unlockSingularity: 100,
    achievementPointValue: (n) => {
      return 20 * n
    },
    HTMLTag: 'noOcteracts',
    singularityRequirement: (baseReq: number, completions: number) => {
      if (completions < 10) {
        return baseReq + 13 * completions
      } else {
        return baseReq + 13 * 9 + 10 * (completions - 9)
      }
    },
    scalingrewardcount: 2,
    uniquerewardcount: 3,
    effect: (n, key) => {
      if (key === 'octeractPow') {
        return (n <= 10) ? 0.02 * n : 0.2 + (n - 10) / 100
      } else if (key === 'offeringBonus') {
        return n > 0
      } else if (key === 'obtainiumBonus') {
        return n >= 10
      } else {
        return n >= 10 // shopUpgrade
      }
    },
    alternateDescription: () => {
      const completions = player.singularityChallenges.noOcteracts.completions
      let stringText = i18next.t('singularityChallenge.data.noOcteracts.description')
      if (completions > 0) {
        const effectiveSingMult = calculateExalt4EffectiveSingularityMultiplier(completions, true)
        const effectMod1 = i18next.t('singularityChallenge.data.noOcteracts.effectMod1', {
          sing: format(effectiveSingMult, 0, true)
        })
        stringText += `<br>${effectMod1}`
      }
      return stringText
    }
  },
  limitedAscensions: {
    baseReq: 7,
    maxCompletions: 10,
    unlockSingularity: 50,
    achievementPointValue: (n) => {
      return 30 * n
    },
    HTMLTag: 'limitedAscensions',
    singularityRequirement: (baseReq: number, completions: number) => {
      return baseReq + 27 * completions
    },
    scalingrewardcount: 2,
    uniquerewardcount: 3,
    effect: (n, key) => {
      if (key === 'ascensionSpeedMult') {
        return 1 + 0.25 * n / 100
      } else if (key === 'hepteractCap') {
        return n > 0
      } else if (key === 'shopUpgrade') {
        return n >= 8
      } else {
        return n >= 10 // shopUpgrade2
      }
    },
    alternateDescription: () => {
      const ascensionLimit = calculateExalt3AscensionLimit(player.singularityChallenges.limitedAscensions.completions)
      const baseDesc = i18next.t('singularityChallenge.data.limitedAscensions.description')
      const effectMod1 = i18next.t('singularityChallenge.data.limitedAscensions.effectMod1', {
        ascensions: format(ascensionLimit, 0, true)
      })
      const effectMod2 = i18next.t('singularityChallenge.data.limitedAscensions.effectMod2', {
        ascensions: format(ascensionLimit, 0, true)
      })
      const effectMod3 = i18next.t('singularityChallenge.data.limitedAscensions.effectMod3')
      return `${baseDesc}<br>${effectMod1}<br>${effectMod2}<br>${effectMod3}`
    }
  },
  noAmbrosiaUpgrades: {
    baseReq: 150,
    maxCompletions: 15,
    unlockSingularity: 166,
    achievementPointValue: (n) => {
      return 25 * n
    },
    HTMLTag: 'noAmbrosiaUpgrades',
    singularityRequirement: (baseReq: number, completions: number) => {
      if (completions < 10) {
        return baseReq + 12 * completions
      } else {
        return baseReq + 12 * 9 + 4 * (completions - 9)
      }
    },
    scalingrewardcount: 5,
    uniquerewardcount: 8,
    effect: (n, key) => {
      if (key === 'bonusAmbrosia') {
        return +(n > 0)
      } else if (key === 'blueberries') {
        return Math.floor(n / 5) + +(n > 0)
      } else if (key === 'additiveLuckMult') {
        return n / 200
      } else if (key === 'ambrosiaLuck') {
        return 20 * n
      } else if (key === 'redLuck') {
        return 4 * n
      } else if (key === 'blueberrySpeedMult') {
        return 1 + n / 25
      } else if (key === 'redSpeedMult') {
        return 1 + 2 * n / 100
      } else if (key === 'shopUpgrade') {
        return n >= 8
      } else {
        return n >= 10 // shopUpgrade2
      }
    }
  },
  noQuarkUpgrades: {
    baseReq: 20,
    maxCompletions: 10,
    unlockSingularity: 66,
    achievementPointValue: (n) => {
      return 20 * n
    },
    HTMLTag: 'noQuarkUpgrades',
    singularityRequirement: (baseReq: number, completions: number) => {
      if (completions > 5) {
        return baseReq + 185 + 8 * (completions - 6)
      } else if (completions > 2) {
        return baseReq + 70 + 9 * (completions - 6)
      } else {
        return baseReq + 15 * completions
      }
    },
    scalingrewardcount: 6,
    uniquerewardcount: 3,
    effect: (n, key) => {
      if (key === 'freeObtainiumLevels') {
        return n
      } else if (key === 'freeOfferingLevels') {
        return n
      } else if (key === 'freeSpeedLevels') {
        return n
      } else if (key === 'freeCubeLevels') {
        return n
      } else if (key === 'freeQuarkLevel') {
        return n >= 5 ? 1 : 0
      } else if (key === 'freeInfinityLevels') {
        return n
      } else if (key === 'shopUpgrade') {
        return n >= 1
      } else {
        return n >= 10 // topHatUnlock
      }
    },
    alternateDescription: () => {
      const introText = i18next.t('singularityChallenge.data.noQuarkUpgrades.description')
      const chalText = i18next.t('singularityChallenge.data.noQuarkUpgrades.challengeDesc')
      return `${introText}<br>${chalText}`
    }
  },
  limitedTime: {
    baseReq: 203,
    maxCompletions: 15,
    unlockSingularity: 216,
    achievementPointValue: (n) => {
      return 30 * n
    },
    HTMLTag: 'limitedTime',
    singularityRequirement: (baseReq: number, completions: number) => {
      if (completions > 9) {
        return 277 + 2 * (completions - 10)
      } else {
        return baseReq + 8 * completions
      }
    },
    scalingrewardcount: 5,
    uniquerewardcount: 3,
    effect: (n, key) => {
      if (key === 'preserveQuarks') {
        return +(n > 0)
      } else if (key === 'quarkMult') {
        return 1 + 0.02 * n
      } else if (key === 'globalSpeed') {
        return 1 + 0.12 * n
      } else if (key === 'ascensionSpeed') {
        return 1 + 0.12 * n
      } else if (key === 'barRequirementMultiplier') {
        return 1 - 0.01 * n
      } else if (key === 'shopUpgrade') {
        return n >= 5
      } else {
        return n >= 10 // shopUpgrade2
      }
    },
    alternateDescription: () => {
      const completions = player.singularityChallenges.limitedTime.completions
      const baseDesc = i18next.t('singularityChallenge.data.limitedTime.description')
      const timeLimit = calculateExalt6TimeLimit(completions)
      const perSecondPenalty = calculateExalt6PenaltyPerSecond(completions)

      const timeMod1 = i18next.t('singularityChallenge.data.limitedTime.timeMod1', {
        time: format(timeLimit, 0, true)
      })
      const timeMod2 = i18next.t('singularityChallenge.data.limitedTime.timeMod2', {
        perSecondDivisor: format(perSecondPenalty, 3, true)
      })
      const timeMod3 = i18next.t('singularityChallenge.data.limitedTime.timeMod3')
      const timeMod4 = i18next.t('singularityChallenge.data.limitedTime.timeMod4')

      return `${baseDesc}<br>${timeMod1}<br>${timeMod2}<br>${timeMod3}<br>${timeMod4}`
    }
  },
  sadisticPrequel: {
    baseReq: 120,
    maxCompletions: 15,
    unlockSingularity: 256,
    achievementPointValue: (n) => {
      return 40 * n
    },
    HTMLTag: 'sadisticPrequel',
    singularityRequirement: (baseReq: number, completions: number) => {
      return baseReq + 8 * completions
    },
    scalingrewardcount: 3,
    uniquerewardcount: 4,
    effect: (n, key) => {
      if (key === 'extraFree') {
        return 50 * +(n > 0)
      } else if (key === 'quarkMult') {
        return 1 + 0.06 * n
      } else if (key === 'freeUpgradeMult') {
        return 1 + 0.06 * n
      } else if (key === 'shopUpgrade') {
        return n >= 5
      } else if (key === 'shopUpgrade2') {
        return n >= 10
      } else {
        return n >= 15 // shopUpgrade3
      }
    }
  },
  taxmanLastStand: {
    baseReq: 266,
    maxCompletions: 10,
    unlockSingularity: 281,
    achievementPointValue: (n) => {
      return 50 * n
    },
    HTMLTag: 'taxmanLastStand',
    singularityRequirement: (baseReq: number, completions: number) => {
      return baseReq + 2 * completions
    },
    scalingrewardcount: 5,
    uniquerewardcount: 3,
    effect: (n, key) => {
      if (key === 'shopUpgrade') {
        return n >= 5
      } else if (key === 'talismanUnlock') {
        return n >= 10
      } else if (key === 'talismanFreeLevel') {
        return 25 * n
      } else if (key === 'talismanRuneEffect') {
        return 0.03 * n
      } else if (key === 'purpleHoneyLuck') {
        return 3 * n
      } else {
        return 1 - 0.01 * n // purpleBarSize
      }
    },
    alternateDescription: () => {
      const completions = player.singularityChallenges.taxmanLastStand.completions
      const baseDesc = i18next.t('singularityChallenge.data.taxmanLastStand.description')
      const salvText = i18next.t('singularityChallenge.data.taxmanLastStand.salvageMod')
      const taxText = i18next.t('singularityChallenge.data.taxmanLastStand.taxMod')
      const offText = i18next.t('singularityChallenge.data.taxmanLastStand.offeringMod')
      const obtText = i18next.t('singularityChallenge.data.taxmanLastStand.obtainiumMod')
      const altarText = i18next.t('singularityChallenge.data.taxmanLastStand.altarMod')
      let stringText = `${baseDesc}<br>${salvText}<br>${taxText}<br>${offText}<br>${obtText}<br>${altarText}`

      if (completions >= 2) {
        const capMod = i18next.t('singularityChallenge.data.taxmanLastStand.capMod')
        stringText += `<br>${capMod}`
      }
      if (completions >= 5) {
        const tributeMod = i18next.t('singularityChallenge.data.taxmanLastStand.tributeMod')
        stringText += `<br>${tributeMod}`
      }
      if (completions >= 8) {
        const omegaMod = i18next.t('singularityChallenge.data.taxmanLastStand.omegaMod')
        stringText += `<br>${omegaMod}`
      }
      return stringText
    }
  },
  barDependence: {
    baseReq: 288,
    maxCompletions: 10,
    unlockSingularity: 290,
    achievementPointValue: (n) => {
      return 50 * n
    },
    HTMLTag: 'barDependence',
    singularityRequirement: (baseReq: number, completions: number) => {
      return baseReq + completions
    },
    scalingrewardcount: 3,
    uniquerewardcount: 2,
    effect: (n, key) => {
      if (key === 'shopUpgrade') {
        return n >= 2
      }
      if (key === 'blueberries') {
        return n
      }
      if (key === 'purpleHoneyLuck') {
        return 50 * +(n > 0)
      }
      return 1 - 0.05 * n // purpleAmbrosiaCostReduction
    },
    alternateDescription: () => {
      const baseDesc = i18next.t('singularityChallenge.data.barDependence.description')
      const warningText = i18next.t('singularityChallenge.data.barDependence.warning')

      const introText = i18next.t('singularityChallenge.data.barDependence.barIntro')
      const introText2 = i18next.t('singularityChallenge.data.barDependence.barIntro2')

      const blueberryReq = calculateRequiredBlueberryTimeEXALT()
      const secs = (calculateAmbrosiaRewardLuck() / 100
        + getSingularityChallengeEffect('noAmbrosiaUpgrades', 'bonusAmbrosia')) * 0.01
      const barMod1Text = i18next.t('singularityChallenge.data.barDependence.barMod1', {
        secs: format(secs, 2, true),
        req: format(blueberryReq, 0, true)
      })

      const redReq = calculateRequiredRedAmbrosiaTimeEXALT()
      const secs2 = calculateRedAmbrosiaRewardLuck() / 2000
      const barMod2Text = i18next.t('singularityChallenge.data.barDependence.barMod2', {
        secs: format(secs2, 2, true),
        req: format(redReq, 0, true)
      })

      const purpleReq = calculateBarEXALTPurpleHoneyRequirement()
      const barMod3Text = i18next.t('singularityChallenge.data.barDependence.barMod3', {
        chance: format(100 * calculateBarEXALTPurpleFillChance(), 2, true),
        req: format(purpleReq, 0, true)
      })
      return `${baseDesc}<br>${warningText}<br>${introText}<br>${introText2}<br>${barMod1Text}<br>${barMod2Text}<br>${barMod3Text}`
    }
  }
}

enum ExaltNumber {
  noSingularityUpgrades = 1,
  oneChallengeCap,
  limitedAscensions,
  noQuarkUpgrades,
  noOcteracts,
  noAmbrosiaUpgrades,
  limitedTime,
  sadisticPrequel,
  taxmanLastStand,
  barDependence
}

export const singularityChallenges = Object.fromEntries(
  Object.entries(singularityChallengeData).map((
    [key, data]
  ) => [key, new SingularityChallenge(data, key, ExaltNumber[key as SingularityChallengeDataKeys])])
) as Record<SingularityChallengeDataKeys, SingularityChallenge>

export const getSingularityChallengeEffect = <
  T extends SingularityChallengeDataKeys,
  K extends keyof SingularityChallengeRewards[T]
>(challenge: T, key: K): SingularityChallengeRewards[T][K] => {
  const completions = player.singularityChallenges[challenge].completions
  return singularityChallengeData[challenge].effect(completions, key) as SingularityChallengeRewards[T][K]
}

export const maxAPFromChallenges = Object.values(singularityChallengeData).reduce(
  (acc, challenge) => acc + challenge.achievementPointValue(challenge.maxCompletions),
  0
)
