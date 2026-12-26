import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

test('brand stylesheets only set colors, so every site shares one design', () => {
  const shared = new URL('../shared/', import.meta.url)
  for (const brand of ['demo', 'sncf', 'via']) {
    const files = readdirSync(new URL(brand + '/', shared)).filter(name => name.endsWith('.css'))
    assert.ok(files.includes('theme-client.css'), brand)
    for (const file of files) {
      const css = readFileSync(new URL(`${brand}/${file}`, shared), 'utf8')
      assert.match(file, /^theme-(client|staff)\.css$/, `${brand}/${file}`)
      assert.match(css, /^(@import '\.\/integration-layout\.css';\s*)?:root \{\n(  (--[\w-]+|color|background): [^;]+;\n)+\}\n$/, `${brand}/${file}`)
    }
  }
})
