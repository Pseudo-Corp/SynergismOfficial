import i18next from 'i18next'
import LZString from 'lz-string'
import {
  AchievementGroup,
  awardAchievementGroup,
  awardUngroupedAchievement,
  resetAchievements,
  syncSteamAchievements,
  UngroupedAchievement
} from './Achievements'
import { DOMCacheGetOrSet } from './Cache/DOM'
import { calculateOcteractMultiplier } from './Calculate'
import { version } from './Config'
import { storageGetItem, storageSetItem } from './events/storage-events'
import { addTimers, runPurpleReactor } from './Helper'
import { getFinalHepteractCap, hepteracts } from './Hepteracts'
import { awardDailyOcteractFreeUpgrades } from './Octeracts'
import {
  addBaseQuarks,
  calculateAddCodeQuarkMultiplier,
  dailyExportBaseQuarks,
  getQuarkSourceMultiplier,
  worlds
} from './Quark'
import { Seed, seededBetween, seededRandom } from './RNG'
import { resetRuneBlessings } from './RuneBlessings'
import { resetRunes } from './Runes'
import { resetRuneSpirits } from './RuneSpirits'
import { playerSchema } from './saves/PlayerSchema'
import { flushSaveStorage, getStoredSave, queueSave } from './saves/SaveStorage'
import { getShopUpgradeEffects } from './Shop'
import {
  addBaseGoldenQuarks,
  awardAddCodeFreeUpgrades,
  awardDailyFreeUpgrades,
  dailyCodeBaseGoldenQuarks,
  dailyExportBaseGoldenQuarks,
  getGoldenQuarkSourceMultiplier,
  getGQUpgradeEffect,
  goldenQuarkUpgrades,
  timeCodeBaseGoldenQuarks
} from './singularity'
import {
  allAddCodeCapacityMultiplierStatsProduct,
  allAddCodeCapacityStatsSum,
  allAddCodeTimerStatsProduct,
  synergismStage
} from './Statistics'
import { blankSave, deepClone, format, player, reloadShit, saveSynergy } from './Synergism'
import { changeSubTab, changeTab, resetAllSubTabs, Tabs } from './Tabs'
import { resetTalismanData } from './Talismans'
import { Alert, Confirm, Prompt } from './UpdateHTML'
import { assert, cleanString, DateNow, getElementById, PerformanceNow } from './Utility'
import { btoa } from './Utility'

const dailyCodeBaseQuarks = 25
const timeCodeBaseQuarks = 250
const timeCodeBlueberryTime = 43_200

const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

const format24 = new Intl.DateTimeFormat('EN-GB', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hour12: false,
  minute: '2-digit',
  second: '2-digit'
})
const format12 = new Intl.DateTimeFormat('EN-GB', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hour12: true,
  minute: '2-digit',
  second: '2-digit'
})

const getRealTime = (type = 'default', use12 = false) => {
  const formatFn = use12 ? format12 : format24
  const datePartsArr = formatFn
    .formatToParts(new Date())
    .filter((x) => x.type !== 'literal')
    .map((p) => ({ [p.type]: p.value }))

  const dateParts = Object.assign({}, ...datePartsArr) as Record<
    string,
    string
  >

  const period = use12 ? ` ${dateParts.dayPeriod.toUpperCase()}` : ''
  switch (type) {
    case 'default':
      return `${dateParts.year}-${dateParts.month}-${dateParts.day} ${dateParts.hour}_${dateParts.minute}_${dateParts.second}${period}`
    case 'short':
      return `${dateParts.year}${dateParts.month}${dateParts.day}${dateParts.hour}${dateParts.minute}${dateParts.second}`
    case 'year':
      return dateParts.year
    case 'month':
      return dateParts.month
    case 'day':
      return dateParts.day
    case 'hour':
      return dateParts.hour
    case 'minute':
      return dateParts.minute
    case 'second':
      return dateParts.second
    case 'period':
      return dateParts.dayPeriod.toUpperCase()
    case 'weekday':
      return weekdays[new Date().getUTCDay()]
    default:
      return type
  }
}

export const updateSaveString = (input: HTMLInputElement) => {
  const value = input.value.slice(0, 100)
  player.saveString = value === '' ? blankSave.saveString : cleanString(value)
  ;(DOMCacheGetOrSet('saveStringInput') as HTMLInputElement).value = player.saveString
}

const getVer = () => /[\d?=.]+/.exec(version)?.[0] ?? version

export const saveFilename = () => {
  const s = player.saveString
  const t = s.replace(/\$(.*?)\$/g, (_, b) => {
    switch (b) {
      case 'VERSION':
        return `v${version}`
      case 'TIME':
        return getRealTime()
      case 'TIME12':
        return getRealTime(undefined, true)
      case 'SING':
        return `Singularity ${player.singularityCount}`
      case 'SINGS':
        return `${player.singularityCount}`
      case 'VER':
        return getVer()
      case 'TIMES':
        return getRealTime('short')
      case 'YEAR':
        return getRealTime('year')
      case 'Y':
        return getRealTime('year')
      case 'MONTH':
        return getRealTime('month')
      case 'M':
        return getRealTime('month')
      case 'DAY':
        return getRealTime('day')
      case 'D':
        return getRealTime('day')
      case 'HOUR':
        return getRealTime('hour')
      case 'H':
        return getRealTime('hour')
      case 'H12':
        return getRealTime('hour', true)
      case 'MINUTE':
        return getRealTime('minute')
      case 'MI':
        return getRealTime('minute')
      case 'SECOND':
        return getRealTime('second')
      case 'S':
        return getRealTime('second')
      case 'PERIOD':
        return getRealTime('period', true)
      case 'P':
        return getRealTime('period', true)
      case 'WEEKDAY':
        return getRealTime('weekday')
      case 'W':
        return getRealTime('weekday')
      case 'DATE':
        return `${Date.now()}`
      case 'DATES':
        return `${Math.floor(Date.now() / 1000)}`
      case 'QUARK':
        return `${Math.floor(player.worlds)}`
      case 'QUARKS':
        return format(player.worlds)
      case 'GQ':
        return `${Math.floor(player.goldenQuarks)}`
      case 'GQS':
        return format(player.goldenQuarks)
      case 'STAGE':
        return synergismStage(0)
      default:
        return `${b}`
    }
  })

  return cleanString(t)
}

export const codes = {
  redeemed (value: number) {
    return player.codes.includes(value)
  },

  redeem (...value: number[]) {
    assert(value.every((val) => !codes.redeemed(val)))
    player.codes.push(...value)
  }
}

export const exportData = async (text: string, fileName: string) => {
  const toClipboard = getElementById<HTMLInputElement>('saveType').checked

  if (PLATFORM === 'mobile') {
    const { Capacitor } = await import('@capacitor/core')
    const pluginsAvailable = toClipboard
      ? Capacitor.isPluginAvailable('Clipboard')
      : Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')

    if (pluginsAvailable) {
      const exportInfo = DOMCacheGetOrSet('exportinfo')

      try {
        const { exportMobileData } = await import('./mobile/export')
        const exported = await exportMobileData(text, fileName, toClipboard)
        exportInfo.textContent = exported
          ? i18next.t(toClipboard ? 'importexport.copiedSave' : 'importexport.exportedFile')
          : ''
      } catch (error) {
        console.error('Failed to export save on mobile', error)
        exportInfo.textContent = i18next.t('importexport.exportFailed')
        await Alert(i18next.t(
          toClipboard ? 'importexport.unableCopySave' : 'importexport.unableExportSave'
        ))
      }

      setTimeout(() => (exportInfo.textContent = ''), 15_000)
      return
    }
  }

  if (toClipboard) {
    try {
      await navigator.clipboard.writeText(text)
      DOMCacheGetOrSet('exportinfo').textContent = i18next.t(
        'importexport.copiedSave'
      )
    } catch {
      DOMCacheGetOrSet('exportinfo').textContent = i18next.t(
        'importexport.exportFailed'
      )
      void Alert(i18next.t('importexport.unableCopySave'))
    }
  } else {
    const a = document.createElement('a')
    a.setAttribute('href', `data:text/plain;charset=utf-8,${text}`)
    a.setAttribute('download', fileName)
    a.setAttribute('id', 'downloadSave')
    // "Starting in Firefox 75, the click() function works even when the element is not attached to a DOM tree."
    // https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/click
    // so let's have it work on older versions of Firefox, doesn't change functionality.
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    DOMCacheGetOrSet('exportinfo').textContent = i18next.t(
      'importexport.copiedFile'
    )
  }
  setTimeout(() => (DOMCacheGetOrSet('exportinfo').textContent = ''), 15_000)
}

export const exportSynergism = async () => {
  player.offlinetick = Math.max(player.offlinetick, DateNow())
  player.lastExportedSave = Date.now()

  if (!player.dailyExportClaimed) {
    player.dailyExportClaimed = true
    if (player.highestSingularityCount >= 1) {
      addBaseGoldenQuarks('export', dailyExportBaseGoldenQuarks)
    }
    addBaseQuarks('export', dailyExportBaseQuarks)
  }

  if (!saveSynergy()) {
    return
  }

  await exportStoredSave()
}

export const exportStoredSave = async () => {
  let saveString: string | null

  try {
    saveString = await getStoredSave()
  } catch (error) {
    console.error('Failed to read save for export', error)
    await Alert(i18next.t('testing.errorSaving'))
    return
  }

  if (!saveString) {
    return Alert('How?')
  }

  await exportData(saveString, saveFilename())
  setTimeout(() => (DOMCacheGetOrSet('exportinfo').textContent = ''), 15_000)
}

export const reloadDeleteGame = async () => {
  await Alert(i18next.t('importexport.reloadDeletePrompt'))
  await resetGame(false)
}

export const resetGame = async (force = true) => {
  if (!force) {
    const a = window.crypto.getRandomValues(new Uint16Array(1))[0] % 16
    const b = window.crypto.getRandomValues(new Uint16Array(1))[0] % 16

    const result = await Prompt(
      i18next.t('importexport.resetPrompt', { a, b, sum: a + b })
    )
    if (result === null || Number(result) !== a + b) {
      return Alert(i18next.t('importexport.wrongAnswer'))
    }
  }

  try {
    resetAchievements()
    resetTalismanData('never')
    resetRunes('never')
    resetRuneBlessings('never')
    resetRuneSpirits('never')

    // Reset Displays
    resetAllSubTabs()
    changeTab(Tabs.Buildings)
    changeSubTab(Tabs.Buildings, { page: 0 })
  } catch (error) {
    console.error('Failed to reset state before deleting save', error)
  }

  const hold = playerSchema.safeParse(deepClone(blankSave))

  // Import Game
  importSynergism(btoa(JSON.stringify(hold.data)), true)
}

export const readFileAsText = async (file: File) => {
  // https://developer.mozilla.org/en-US/docs/Web/API/Blob/text
  // not available in (bad) browsers like Safari 11
  if (typeof Blob.prototype.text === 'function') {
    return file.text()
  }

  const reader = new FileReader()
  reader.readAsText(file)
  return new Promise<string>((res) => {
    reader.addEventListener('load', () => res(reader.result as string))
  })
}

export const importData = async (
  e: Event,
  importFunc: (save: string | null) => void | Promise<void>
) => {
  const element = e.target as HTMLInputElement
  const file = element.files![0]
  const save = await readFileAsText(file)

  element.value = ''
  handleLastModified(file.lastModified)

  return importFunc(save)
}

export const importSynergism = (input: string | null, reset = false) => {
  if (typeof input !== 'string') {
    Alert(i18next.t('importexport.unableImport', { reason: 'No input file' }))
    return
  }

  const d = LZString.decompressFromBase64(input)
  let f: Record<string, unknown>

  try {
    f = d ? JSON.parse(d) : JSON.parse(atob(input))
  } catch (e) {
    console.error(e)
    Alert(i18next.t('importexport.unableImport', { reason: (e as Error).message }))
    return
  }

  if (
    f.exporttest === 'YES!'
    || f.exporttest === true
    || (f.exporttest === false && TESTING)
    || (f.exporttest === 'NO!' && TESTING)
  ) {
    const saveString = btoa(JSON.stringify(f))

    if (saveString === null) {
      Alert(i18next.t('importexport.unableImport', { reason: 'Non-ASCII characters in file.' }))
      return
    }

    if (!queueSave(saveString)) {
      Alert(i18next.t('testing.errorSaving'))
      return
    }

    void flushSaveStorage().catch((error: unknown) => {
      console.error('Failed to persist imported save', error)
      void Alert(i18next.t('testing.errorSaving'))
    })
    reloadShit(reset, saveString).then(() => syncSteamAchievements()).catch(console.error)
    return
  } else {
    Alert(i18next.t('importexport.loadTestInLive'))
    return
  }
}

export const promocodesInfo = (input: string) => {
  DOMCacheGetOrSet('promocodeinfo').textContent = promocodesInfoText(input)
}

export const promocodesInfoText = (input: string) => {
  let textMessage = `'${input}': `
  let availableUses = 0
  switch (input) {
    case 'daily':
      if (player.dailyCodeUsed) {
        textMessage += i18next.t('importexport.daily0Uses')
      } else {
        textMessage += i18next.t('importexport.daily1Uses')
      }
      break
    case 'add':
      availableUses = addCodeAvailableUses()
      if (availableUses === 0) {
        textMessage += i18next.t('importexport.add0Uses', {
          x: 0,
          y: format(addCodeTimeToNextUse(), 0)
        })
      } else if (availableUses !== 1) {
        textMessage += i18next.t('importexport.addUses', { x: availableUses })
      } else {
        textMessage += i18next.t('importexport.add1Uses', { x: availableUses })
      }

      break
    case 'time':
      if (player.dailyTimeCodeUsed) {
        textMessage += i18next.t('importexport.daily0Uses')
      } else {
        textMessage += i18next.t('importexport.daily1Uses')
      }
      break
    default:
      textMessage = ''
  }

  return textMessage
}

export const promocodesPrompt = async () => {
  const input = await Prompt(i18next.t('importexport.promocodePrompt', { year: new Date().getFullYear() }))
  void promocodes(input)
}

export const promocodes = async (input: string | null, amount?: number) => {
  const el = DOMCacheGetOrSet('promocodeinfo')

  if (input === null) {
    return Alert(i18next.t('importexport.comeBackSoon'))
  }
  if (input === `synergism${new Date().getFullYear()}` && !codes.redeemed(1)) {
    codes.redeem(1)
    const year = new Date().getFullYear()
    const quarks = 50
    player.offerings = player.offerings.add(25)
    const quarksAwarded = addBaseQuarks('promoCodes', quarks)
    el.textContent = i18next.t('importexport.promocodes.synergism2021', {
      year: year,
      quarks: format(quarksAwarded, 0, true)
    })
  } else if (input === ':unsmith:' || input === 'unsmith') {
    awardUngroupedAchievement(UngroupedAchievement.Unsmith)
    el.textContent = i18next.t('importexport.promocodes.unsmith')
  } else if (input === ':antismith:' || input === 'smith' || input === 'antismith' || input === ':smith:') {
    awardUngroupedAchievement(UngroupedAchievement.Smith)
    el.textContent = i18next.t('importexport.promocodes.antismith')
  } else if (input === 'Khafra' && !codes.redeemed(26)) {
    codes.redeem(26)
    const quarks = Math.floor(seededRandom(Seed.PromoCodes) * (400 - 100 + 1) + 100)
    const quarksAwarded = addBaseQuarks('promoCodes', quarks)
    el.textContent = i18next.t('importexport.promocodes.khafra', {
      x: format(quarksAwarded, 0, true)
    })
  } else if (input === 'alonso bribe' && !codes.redeemed(47)) {
    const cap = getFinalHepteractCap('quark')

    if (cap < 1e300 && (hepteracts.quark.UNLOCKED() || player.highestSingularityCount > 0)) {
      player.hepteracts.quark.TIMES_CAP_EXTENDED += 1
      codes.redeem(47)
      return Alert(i18next.t('importexport.promocodes.bribe.thanks'))
    }

    if (!hepteracts.quark.UNLOCKED()) {
      return Alert(i18next.t('importexport.promocodes.bribe.notUnlocked'))
    }

    if (cap >= 1e300) {
      return Alert(i18next.t('importexport.promocodes.bribe.overCapacity'))
    }

    return Alert(i18next.t('importexport.promocodes.bribe.notUnlocked'))
  } else if (input.toLowerCase() === 'ascensioncomp' && !codes.redeemed(49)) {
    if (
      player.singularityChallenges.limitedTime.enabled
      || player.singularityChallenges.barDependence.enabled
    ) {
      return Alert(i18next.t('importexport.promocodes.ascensionComp.unavailable'))
    }

    codes.redeem(49)
    addTimers('ascension', 86400)
    el.textContent = i18next.t('importexport.promocodes.ascensionComp.reward')
  } else if (input.toLowerCase() === 'daily' && !player.dailyCodeUsed) {
    player.dailyCodeUsed = true
    let rewardMessage = i18next.t('importexport.promocodes.daily.message')

    const actualQuarkAward = addBaseQuarks('dailyCode', dailyCodeBaseQuarks)

    rewardMessage += `\n${
      i18next.t('importexport.promocodes.daily.reward1', { quarks: format(actualQuarkAward, 0, true) })
    }`
    if (player.highestSingularityCount >= 1) {
      const actualGoldenQuarkAward = addBaseGoldenQuarks('dailyCode', dailyCodeBaseGoldenQuarks)
      rewardMessage += `\n${
        i18next.t('importexport.promocodes.daily.reward2', { gq: format(actualGoldenQuarkAward, 2, true) })
      }`
    }
    await Alert(rewardMessage)

    if (player.highestSingularityCount > 0) {
      rewardMessage = i18next.t('importexport.promocodes.daily.message2')
      // The same upgrade can be drawn several times, so we save the sum of the levels gained, to display them only once at the end
      const freeLevels: Record<string, number> = awardDailyFreeUpgrades()

      Object.assign(freeLevels, awardDailyOcteractFreeUpgrades())

      for (const key of Object.keys(freeLevels)) {
        rewardMessage += dailyCodeFormatFreeLevelMessage(key, freeLevels[key])
      }
      await Alert(rewardMessage)
    }
    return
  } else if (input.toLowerCase() === 'add') {
    const availableUses = addCodeAvailableUses()
    const maxUses = addCodeMaxUses()
    const timeToNextUse = format(addCodeTimeToNextUse(), 0)
    const timeInterval = addCodeInterval() * 1000 // ms

    if (availableUses < 1) {
      el.textContent = i18next.t('importexport.noAddCodes', {
        x: timeToNextUse
      })
      return
    }

    let attemptsUsed: string | null = null
    if (amount) {
      attemptsUsed = amount.toString()
    } else {
      attemptsUsed = await Prompt(
        i18next.t('importexport.useXAdds', { x: availableUses }),
        availableUses.toString()
      )
    }

    if (attemptsUsed === null) {
      return Alert(i18next.t('importexport.cancelAdd'))
    }
    const toUse = Number(attemptsUsed)
    if (
      Number.isNaN(toUse)
      || !Number.isInteger(toUse)
      || toUse === 0
      || (toUse < 0 && -toUse >= availableUses)
    ) {
      return Alert(i18next.t('general.validation.invalidNumber'))
    }

    const addEffects = addCodeBonuses()

    const realAttemptsUsed = toUse > 0 ? Math.min(availableUses, toUse) : availableUses + toUse
    const actualQuarks = addEffects.quarks * realAttemptsUsed
    const [first, second] = window.crypto.getRandomValues(new Uint8Array(2))

    const now = DateNow()

    // Normalize both timestamps to whole milliseconds on the earned side of the
    // boundary. Fractional intervals can otherwise make Math.floor report one fewer
    // available use when the intended quotient is just below an integer.
    const v = Math.max(
      now - Math.ceil((maxUses - realAttemptsUsed) * timeInterval),
      Math.floor(player.rngCode + timeInterval * realAttemptsUsed)
    )
    const remaining = Math.floor((now - v) / timeInterval)
    const timeToNext = Math.floor(
      (timeInterval - (now - v - timeInterval * remaining)) / 1000
    )

    // Calculator 3: Adds ascension timer.
    const ascensionTimer = realAttemptsUsed * addEffects.ascensionTimer
    const ascensionTimerText = ascensionTimer > 0
      ? i18next.t('importexport.promocodes.add.calculator3', {
        x: format(ascensionTimer)
      })
      : ''

    const miscellaneousQuarkMult = realAttemptsUsed * addEffects.miscellaneousQuarkMult

    // Calculator 6: Octeract Generation
    const octeractTime = realAttemptsUsed * addEffects.octeractTime
    const octeractTimeText = octeractTime > 0
      ? i18next.t('importexport.promocodes.add.calculator6', {
        x: format(octeractTime)
      })
      : ''

    // Calculator 7: Blueberry Generation Time
    const blueberryTime = realAttemptsUsed * addEffects.blueberryTime
    const blueberryTimeText = blueberryTime > 0
      ? i18next.t('importexport.promocodes.add.calculator7', {
        x: format(blueberryTime, 2, true)
      })
      : ''

    // Calculator Maxed: you don't need to insert anything!
    if (getShopUpgradeEffects('calculator', 'autoFill')) {
      player.stats.totalAddCodesUsed += realAttemptsUsed
      awardAchievementGroup(AchievementGroup.AddCodesUsed)
      const quarksAwarded = addBaseQuarks('addCode', actualQuarks)
      addTimers('ascension', ascensionTimer)
      player.dailyExportAddCodeMult += miscellaneousQuarkMult
      addTimers('octeracts', octeractTime)
      runPurpleReactor(blueberryTime, 0, 0)
      const freeLevelsText = addCodeFreeLevelsText(awardAddCodeFreeUpgrades(realAttemptsUsed))

      player.rngCode = v
      if (amount) {
        // No message when using Add x1 Special action, we refresh the info message
        promocodesInfo('add')
        return
      } else {
        return Alert(
          [
            i18next.t('importexport.promocodes.add.calculatorMaxedQuarks', {
              a: first,
              b: second,
              c: first + second,
              d: format(quarksAwarded, 0, true)
            }),
            ascensionTimerText,
            addCodeMiscellaneousQuarkText(miscellaneousQuarkMult),
            octeractTimeText,
            freeLevelsText,
            blueberryTimeText,
            i18next.t('importexport.promocodes.add.usesRemaining', {
              x: remaining,
              y: timeToNext.toLocaleString()
            })
          ].filter((text) => text !== '').join(' ')
        )
      }
    }

    // If your calculator isn't maxed but has levels, it will provide the solution.
    const options = {
      w: worlds.toString(actualQuarks * getQuarkSourceMultiplier('addCode')),
      x: first,
      y: second,
      z: first + second
    }

    const promptText = getShopUpgradeEffects('calculator', 'autoAnswer')
      ? i18next.t('importexport.promocodes.add.calculatorSolution', options)
      : i18next.t('importexport.promocodes.add.calculatorPrompt', options)

    const addPrompt = await Prompt(promptText)

    if (addPrompt === null) {
      return Alert(i18next.t('importexport.promocodes.add.cancelled'))
    }

    player.stats.totalAddCodesUsed += realAttemptsUsed
    awardAchievementGroup(AchievementGroup.AddCodesUsed)
    player.rngCode = v

    if (first + second === +addPrompt) {
      const quarksAwarded = addBaseQuarks('addCode', actualQuarks)
      addTimers('ascension', ascensionTimer)
      player.dailyExportAddCodeMult += miscellaneousQuarkMult
      addTimers('octeracts', octeractTime)
      runPurpleReactor(blueberryTime, 0, 0)
      const freeLevelsText = addCodeFreeLevelsText(awardAddCodeFreeUpgrades(realAttemptsUsed))

      await Alert(
        [
          i18next.t('importexport.promocodes.add.rewardQuarks', { x: format(quarksAwarded, 0, true) }),
          ascensionTimerText,
          addCodeMiscellaneousQuarkText(miscellaneousQuarkMult),
          octeractTimeText,
          freeLevelsText,
          blueberryTimeText,
          i18next.t('importexport.promocodes.add.usesRemaining', {
            x: remaining,
            y: timeToNext.toLocaleString(navigator.language)
          })
        ].filter((text) => text !== '').join(' ')
      )
    } else {
      await Alert(
        i18next.t('importexport.promocodes.add.wrong', {
          w: addPrompt,
          x: first + second,
          y: remaining,
          z: timeToNext.toLocaleString(navigator.language)
        })
      )
    }
  } else if (input === 'sub') {
    const quarksToLose = 1 + (window.crypto.getRandomValues(new Uint16Array(1))[0] % 16) // [1, 16]
    const quarks = player.worlds
    await Alert(i18next.t('importexport.promocodes.sub.subbed', { x: quarksToLose }))

    if (quarks < quarksToLose) {
      await Alert(
        i18next.t('importexport.promocodes.sub.gave', {
          x: quarksToLose - quarks,
          y: quarksToLose
        })
      )
    }

    worlds.sub(quarks < quarksToLose ? quarksToLose - quarks : quarksToLose)
  } else if (input === 'time') {
    if (player.dailyTimeCodeUsed) {
      return Alert(i18next.t('importexport.promocodes.time.wait'))
    }

    const random = 6000 + seededRandom(Seed.PromoCodes) * 15000 // random time within 15 seconds
    const tolerance = 1000 + 25 * player.cubeUpgrades[61]

    const actualQuarkAward = worlds.applyBonus(timeCodeBaseQuarks * getQuarkSourceMultiplier('timeCode'))

    const goldenQuarksUnlocked = player.highestSingularityCount >= 1

    let cookieText = ''
    if (player.cubeUpgrades[61] === 100) {
      cookieText = i18next.t('importexport.promocodes.time.maxedCookie')
    }

    const startConfirm = await Confirm(`${
      goldenQuarksUnlocked
        ? i18next.t('importexport.promocodes.time.prepareGoldenQuarks', {
          start: format(Math.max(0, random - tolerance) / 1000, 2, true),
          end: format((random + tolerance) / 1000, 2, true),
          quarks: format(actualQuarkAward, 0, true),
          goldenQuarks: format(timeCodeBaseGoldenQuarks * getGoldenQuarkSourceMultiplier('timeCode'), 2, true)
        })
        : i18next.t('importexport.promocodes.time.prepare', {
          start: format(Math.max(0, random - tolerance) / 1000, 2, true),
          end: format((random + tolerance) / 1000, 2, true),
          quarks: format(actualQuarkAward, 0, true)
        })
    } ${cookieText}`)

    if (!startConfirm) {
      return Alert(i18next.t('importexport.promocodes.time.cancelled'))
    }

    const start = PerformanceNow()
    await Alert(
      i18next.t('importexport.promocodes.time.confirm', {
        start: format(Math.max(0, random - tolerance) / 1000, 2, true),
        end: format((random + tolerance) / 1000, 2, true)
      })
    )

    const end = PerformanceNow()
    const diff = Math.abs(end - (start + random))

    if (diff <= tolerance || player.cubeUpgrades[61] === 100) {
      player.dailyTimeCodeUsed = true
      let blueberryTime = 0
      if (player.singularityChallenges.noSingularityUpgrades.completions > 0) {
        blueberryTime = timeCodeBlueberryTime
      }

      const quarksAwarded = addBaseQuarks('timeCode', timeCodeBaseQuarks)
      runPurpleReactor(blueberryTime, 0, 0)
      const winText = i18next.t('importexport.promocodes.time.won', {
        time: format((end - start) / 1000, 2, true),
        x: format(quarksAwarded, 0, true)
      })
      const goldenQuarkText = goldenQuarksUnlocked
        ? i18next.t('importexport.promocodes.time.goldenQuarks', {
          x: format(addBaseGoldenQuarks('timeCode', timeCodeBaseGoldenQuarks), 2, true)
        })
        : ''
      const ambrosiaText = blueberryTime > 0
        ? i18next.t('importexport.promocodes.time.ambrosia', {
          blueberryTime
        })
        : ''
      return Alert([winText, goldenQuarkText, ambrosiaText].filter((text) => text !== '').join(' '))
    } else {
      return Alert(i18next.t('importexport.promocodes.time.lost', {
        time: format((end - start) / 1000, 2, true)
      }))
    }
  } else if (input === 'spoiler') {
    const perSecond = calculateOcteractMultiplier()
    if (perSecond > 1) {
      return Alert(
        i18next.t('importexport.promocodes.spoiler.moreThan1', {
          x: format(perSecond, 2, true)
        })
      )
    } else {
      return Alert(
        i18next.t('importexport.promocodes.spoiler.one', {
          x: format(1 / perSecond, 2, true)
        })
      )
    }
  } else {
    el.textContent = i18next.t('importexport.promocodes.invalid')
  }

  if (!saveSynergy()) {
    return
  }

  setTimeout((e: HTMLElement) => e.textContent = '', 15000, el)
}

export const addCodeSingularityPerkBonus = (): { intervalDivisor: number; addCodeCapacity: number } => {
  const levels = [
    10,
    16,
    25,
    36,
    49,
    64,
    81,
    100,
    121,
    144,
    169,
    196,
    225,
    235,
    240
  ]
  let count = 0
  for (let i = 0; i < levels.length; i++) {
    if (player.highestSingularityCount >= levels[i]) {
      count += 1
    } else {
      break
    }
  }
  return {
    intervalDivisor: 1 + 0.2 * count,
    addCodeCapacity: 1_440 * count
  }
}

export const addCodeMaxCapacityAdditive = () => allAddCodeCapacityStatsSum()
export const addCodeMaxCapacityMultiplicative = () => allAddCodeCapacityMultiplierStatsProduct()

export const addCodeMaxCapacity = () => {
  const additiveValue = addCodeMaxCapacityAdditive()
  const multiplier = addCodeMaxCapacityMultiplicative()
  return Math.floor(additiveValue * multiplier)
}

export const addCodeInterval = () => allAddCodeTimerStatsProduct()

export const addCodeMaxUses = (): number => {
  const maxTime = addCodeMaxCapacity() // in seconds
  const timeInterval = addCodeInterval() // in seconds

  return Math.floor(maxTime / timeInterval)
}

export const addCodeAvailableUses = (): number => {
  const timeInterval = addCodeInterval()
  const maxUses = addCodeMaxUses()
  // rngCode is in milliseconds
  const currentUses = Math.floor((DateNow() - player.rngCode) / (1000 * timeInterval))

  return Math.min(maxUses, currentUses)
}

export const addCodeTimeToNextUse = (): number => {
  const interval = addCodeInterval() * 1000 // ms
  const timeToFirst = Math.floor(interval + player.rngCode - DateNow()) / 1000

  if (timeToFirst > 0) {
    return timeToFirst
  } else {
    const availableUses = addCodeAvailableUses()
    const maxUses = addCodeMaxUses()
    if (availableUses === maxUses) {
      return 0
    } else {
      const addTimerElapsedTime = DateNow() - player.rngCode
      const remainder = addTimerElapsedTime - interval * availableUses

      return Math.floor(interval - remainder) / 1000
    }
  }
}

export const addCodeBonuses = () => {
  const perkRewardDivisor = addCodeSingularityPerkBonus().intervalDivisor

  const varianceMult = getShopUpgradeEffects('calculator3', 'addRewardVarianceMultiplier')
  const quarks = 6 * (1 - seededBetween(Seed.PromoCodes, 0, 1000) / 1000 * varianceMult)

  // Calculator 3: Adds ascension timer.  Also includes Expert Pack multiplier.
  const ascMult = getGQUpgradeEffect('expertPack', 'addCodeAscensionTimeMult')
  const ascensionTimer = getShopUpgradeEffects('calculator3', 'ascensionTimerAdd') * ascMult / perkRewardDivisor

  // Calculator 5: Increases today's Export Quark multiplier.
  const miscellaneousQuarkMult = getShopUpgradeEffects('calculator5', 'miscellaneousQuarkMultPerUse')
    / perkRewardDivisor

  // Calculator 6: Octeract Generation
  const octeractTime = getShopUpgradeEffects('calculator6', 'octeractTimerAdd') / perkRewardDivisor

  // Calculator 7: Blueberry Timer Generation
  const blueberryTime = getShopUpgradeEffects('calculator7', 'blueberryTimerAdd') / perkRewardDivisor

  return {
    quarks, // The quarks to actually reward (if not for stats)
    minQuarks: 6 * (1 - varianceMult),
    maxQuarks: 6,
    ascensionTimer,
    miscellaneousQuarkMult,
    octeractTime,
    blueberryTime
  }
}

const addCodeMiscellaneousQuarkText = (gained: number) =>
  gained > 0
    ? i18next.t('importexport.promocodes.add.calculator5', {
      x: format(calculateAddCodeQuarkMultiplier(), 3, true)
    })
    : ''

// Midas' Millenium-Aged Gold perk
const addCodeFreeLevelsText = (gained: ReturnType<typeof awardAddCodeFreeUpgrades>) =>
  gained.goldenQuarks1 > 0 || gained.goldenQuarks3 > 0
    ? i18next.t('importexport.promocodes.add.freeLevel', {
      x: format(gained.goldenQuarks1, 2),
      y: format(gained.goldenQuarks3, 2)
    })
    : ''

const dailyCodeFormatFreeLevelMessage = (
  upgradeKey: string,
  freeLevelAmount: number
): string => {
  const upgradeNiceName = upgradeKey in goldenQuarkUpgrades
    ? i18next.t(`singularity.data.${upgradeKey}.name`)
    : i18next.t(`octeract.data.${upgradeKey}.name`)
  return `\n+${format(freeLevelAmount, 3, true)} extra levels of '${upgradeNiceName}'`
}

const handleLastModified = (lastModified: number) => {
  const localStorageFirstPlayed = storageGetItem('firstPlayed')
  const lastModifiedDate = new Date(lastModified)

  if (localStorageFirstPlayed === null) {
    storageSetItem('firstPlayed', lastModifiedDate.toISOString())
    return
  }

  const localFirstPlayedDate = new Date(localStorageFirstPlayed)

  // The larger the ms value, the newer the file.
  // So if the current oldest date is newer than the last modified date
  // for the new file, set the oldest date to the last modified.
  if (localFirstPlayedDate.getTime() > lastModifiedDate.getTime()) {
    player.firstPlayed = lastModifiedDate.toISOString()
    storageSetItem('firstPlayed', player.firstPlayed)
  }
}
