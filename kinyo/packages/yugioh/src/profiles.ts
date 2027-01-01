import layouts from './layout-data.js'
import type { Language } from './data.js'
import type { CardProfile } from './painter-types.js'

export function cardProfile(language: Language): CardProfile {
  const { fonts, fontMap, overrides, labels } = layouts.profiles[language]
  return {
    fonts,
    style: { ...layouts.base, ...overrides, fontMap },
    labels: {
      ...labels,
      brackets: [labels.brackets[0], labels.brackets[1]],
    },
  }
}
