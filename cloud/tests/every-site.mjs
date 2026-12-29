// Runs the given test files once per site: node tests/every-site.mjs tests/staff.mjs
import { spawn } from 'node:child_process'
import { sites } from './site.ts'

const files = process.argv.slice(2)
const run = site => new Promise(resolve => {
  let output = ''
  const child = spawn(process.execPath, ['--test', ...files], { env: { ...process.env, SITE: site } })
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { output += data })
  child.on('close', code => {
    console.log(`\n== ${site} ==\n${output}`)
    resolve(code)
  })
})
// Two sites at a time: more makes the browser tests time out.
for (let i = 0; i < sites.length; i += 2) {
  const results = await Promise.all(sites.slice(i, i + 2).map(run))
  if (results.some(code => code !== 0)) process.exitCode = 1
}
