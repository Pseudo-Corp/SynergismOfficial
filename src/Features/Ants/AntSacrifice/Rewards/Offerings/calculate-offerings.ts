import Decimal from 'break_infinity.js'
import {
  calculateAntSacrificeMultiplier,
  calculateGlobalTimerModifiers,
  calculateOfferings
} from '../../../../../Calculate'
import { getOwnedOfferings } from '../../../../../Runes'
import { player } from '../../../../../Synergism'

export const calculateAntSacrificeOffering = (stageMult: number) => {
  const antSacMult = calculateAntSacrificeMultiplier()
  const timeMultiplier = calculateGlobalTimerModifiers(player.antSacrificeTimer, true)
  const overallSacrificeMultiplier = Decimal.fromString('1').times(antSacMult).times(stageMult).times(timeMultiplier)

  const useTimeMultInCalculateOfferings = false
  const offeringMult = calculateOfferings(useTimeMultInCalculateOfferings)

  const finalOfferings = offeringMult.times(overallSacrificeMultiplier)

  return (player.singularityChallenges.taxmanLastStand.enabled
      && player.singularityChallenges.taxmanLastStand.completions >= 2)
    ? Decimal.min(getOwnedOfferings().times(100).plus(1), finalOfferings)
    : finalOfferings
}
