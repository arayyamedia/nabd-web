// Builds dist/ from the hosted SDK files (dashboard/public/sdk/web/v1), so the script served at
// https://push.trynabd.com/sdk/web/v1/nabd.js and this npm package are always the same code.
//   dist/nabd.js   the hosted file as is (a <script> tag sets window.Nabd)
//   dist/nabd.mjs  ES module: import Nabd from '@trynabd/web'   (no global is set)
//   dist/nabd.cjs  CommonJS: const Nabd = require('@trynabd/web')
//   dist/sw.js     the service worker (copy it to your site's /nabd-sw.js)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const hosted = join(here, '..', '..', 'dashboard', 'public', 'sdk', 'web', 'v1')
const dist = join(here, 'dist')
if (!existsSync(join(hosted, 'nabd.js'))) {
  // the public repo (github.com/arayyamedia/nabd-web) ships dist/ as released; it is built in Nabd's own repo
  console.log('dist/ is the released build (no hosted source here)')
  process.exit(0)
}
mkdirSync(dist, { recursive: true })

const src = readFileSync(join(hosted, 'nabd.js'), 'utf8')
const tail = "  if (typeof window !== 'undefined') window.Nabd = Nabd\n})()"
if (src.split(tail).length !== 2) throw new Error('nabd.js: the global line at the end changed; update build.mjs')
const start = src.indexOf(";(function () {")
if (start < 0) throw new Error('nabd.js: the opening IIFE changed; update build.mjs')
const header = src.slice(0, start)
const body = src.slice(start + ';(function () {'.length, src.lastIndexOf(tail))
const factory = `var Nabd = (function () {${body}  return Nabd\n})()\n`

writeFileSync(join(dist, 'nabd.js'), src)
writeFileSync(join(dist, 'nabd.mjs'), `${header}${factory}export { Nabd }\nexport default Nabd\n`)
writeFileSync(join(dist, 'nabd.cjs'), `${header}'use strict'\n${factory}module.exports = Nabd\nmodule.exports.Nabd = Nabd\nmodule.exports.default = Nabd\n`)
copyFileSync(join(hosted, 'sw.js'), join(dist, 'sw.js'))
copyFileSync(join(here, 'nabd.d.ts'), join(dist, 'nabd.d.ts'))
// CommonJS types: the same interfaces, exported as `export = Nabd` (with .Nabd and .default) for require()
const dts = readFileSync(join(here, 'nabd.d.ts'), 'utf8')
const iface = dts.split('export declare const Nabd')[0].replace(/^export interface /gm, 'interface ')
writeFileSync(join(dist, 'nabd.d.cts'), `${iface}declare const Nabd: NabdWeb & { readonly Nabd: NabdWeb; readonly default: NabdWeb }
declare namespace Nabd {
  export type { NabdInitOptions, NabdError, NabdWeb }
}
export = Nabd
`)
console.log('built dist/ from', hosted)
