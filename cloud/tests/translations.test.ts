import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickLanguage } from '../clients/webclient/src/language.ts'
import { resolveLabels, translations } from '../clients/webclient/src/translations.ts'

test('supported regional locales resolve consistently and unknown locales fall back to English', () => {
  for (const [language, locale] of [['fr-CA', 'fr'], ['FR-fr', 'fr'], ['pl-PL', 'pl'], ['en-US', 'en'], ['de-DE', 'de'], ['es-MX', 'es']]) {
    const resolved = resolveLabels(language)
    assert.equal(resolved.locale, locale)
    assert.deepEqual(resolved.labels, translations[locale as keyof typeof translations])
  }
})

test('integration overrides inherit missing core labels and prefer localized overrides', () => {
  const overrides = { en: { waitingAd: 'Integration advertisement' }, fr: { waitingAd: 'Annonce locale' } }
  assert.equal(resolveLabels('fr-CA', overrides).labels.waitingAd, 'Annonce locale')
  assert.equal(resolveLabels('pl-PL', overrides).labels.waitingAd, 'Integration advertisement')
  assert.equal(resolveLabels('fr-CA', overrides).labels.leave, translations.fr.leave)
  assert.equal(resolveLabels('de-DE', overrides).labels.waitingAd, 'Integration advertisement')
  assert.equal(resolveLabels('es-ES', overrides).labels.waitingAd, 'Integration advertisement')
  assert.equal(resolveLabels('es-ES', { es: { waitingAd: 'Anuncio local' } }).labels.waitingAd, 'Anuncio local')
})

test('the first supported browser language wins', () => {
  for (const [tags, expected] of [
    ['it-IT,it;q=0.9,fr;q=0.8', 'fr'], ['en-US,en;q=0.9,fr;q=0.8', 'en'], ['PL', 'pl'], ['de-CH, en;q=0.5', 'de'], ['ja', 'en'], ['', 'en'],
  ]) assert.equal(pickLanguage(tags.split(',')), expected)
  assert.equal(pickLanguage(['pl', 'es'], ['en', 'fr', 'de', 'es']), 'es')
})
