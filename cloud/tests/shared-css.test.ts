import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

test('brand stylesheets only set colors, so every site shares one design', () => {
  for (const brand of ['demo', 'sncf', 'via']) {
    const assets = new URL(`../integrations/${brand}/assets/`, import.meta.url)
    const files = readdirSync(assets).filter(name => name.endsWith('.css'))
    assert.ok(files.includes('theme-client.css'), brand)
    for (const file of files) {
      const css = readFileSync(new URL(file, assets), 'utf8')
      assert.match(file, /^theme-(client|staff)\.css$/, `${brand}/${file}`)
      assert.match(css, /^(@import '\.\/integration-layout\.css';\s*)?:root \{\n(  (--[\w-]+|color|background): [^;]+;\n)+\}\n$/, `${brand}/${file}`)
    }
  }
})
