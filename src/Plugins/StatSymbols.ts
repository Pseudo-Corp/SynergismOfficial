import type { PostProcessorModule } from 'i18next'

let showStatSymbol = false

export const setStatSymbols = (enabled: boolean): void => {
  // Symbols inconsistently (oftentimes don't) show up properly on mobile devices
  showStatSymbol = enabled && PLATFORM !== 'mobile'
}

export const enableStatSymbols = (): void => setStatSymbols(true)

const KEYWORD_SYMBOLS: Record<string, string> = {
  'Offering': '☤',
  'Obtainium': '❍',
  'Salvage': '♻',
  'Construction': '⌂',
  'Ambrosia Luck': '☘',
  'Red Luck': '⚅',
  'Purple Honey Luck': '✰',
  'Ambrosia Bar Point': '◊',
  'Red Bar Point': '❖',
  'Purple Bar Point': '𝚫',
  'Purple Honey': '☼',
  'Blueberries': '☌',
  'Golden Quark': '❂',
  'Quark': '❂',
  'Cube': '⬢',
  'Tesseract': '⬢',
  'Hypercube': '⬢',
  'Hepteract': '⬢',
  'Octeract': '⬢',
  'Rune Power': '🜇',
  'Blessing Power': '🜆',
  'Spirit Power': '🜈',
  'Talisman Power': 'ל',
  'Rune Coefficient': 'Ɑ',
  'Global Speed': '⧖',
  'Ascension Speed': '⧗',
  'Research': '⚛',
  'Platonic Cube': '✞',
  'Platonic': '✞',
  'Ant ELO': '☇',
  'Immortal ELO': '⛉',
  'Reborn ELO': '🝘',
  'Ant Speed': '≫',
  'Ant Sacrifice': '⤬',
  'Stage': '⎍',
  'Encabulator Speed': '⏲'
}

const reg = new RegExp(Object.keys(KEYWORD_SYMBOLS).join('|'), 'g')
const statSymbols = new RegExp(`(?:${Object.values(KEYWORD_SYMBOLS).join('|')})\u00A0`, 'gu')

export const stripStatSymbols = (value: string) => value.replace(statSymbols, '')

export default {
  type: 'postProcessor',
  name: 'StatSymbols',
  process: (value: string): string => {
    if (!showStatSymbol) {
      return value
    }

    return value.replaceAll(reg, (substring) => `${KEYWORD_SYMBOLS[substring]}\u00A0${substring}`)
  }
} satisfies PostProcessorModule
