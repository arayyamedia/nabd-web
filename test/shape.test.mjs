import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const API = ['init', 'isSupported', 'permission', 'subscribe', 'unsubscribe', 'login', 'logout', 'setTags', 'setLanguage']

test('ES module exports the same API as the hosted script', async () => {
  const m = await import('../dist/nabd.mjs')
  assert.equal(m.default, m.Nabd)
  for (const k of API) assert.equal(typeof m.default[k], 'function', k)
  assert.equal(m.default.version, 1)
  assert.equal(globalThis.Nabd, undefined, 'the module must not set a global')
})

test('CommonJS require works and matches', () => {
  const N = createRequire(import.meta.url)('../dist/nabd.cjs')
  for (const k of API) assert.equal(typeof N[k], 'function', k)
  assert.equal(N.default, N)
  assert.equal(N.Nabd, N)
})

test('safe to import on a server: no window, no throw; calls before init say so', async () => {
  const { default: N } = await import('../dist/nabd.mjs')
  assert.equal(N.isSupported(), false)
  assert.equal(N.permission(), 'unsupported')
  assert.throws(() => N.login('u1'), /Nabd.init/)
})

test('init needs an app id', async () => {
  const { default: N } = await import('../dist/nabd.mjs')
  assert.throws(() => N.init({}), /appId/)
})

const hosted = new URL('../../../dashboard/public/sdk/web/v1/', import.meta.url)
test('dist/nabd.js is byte-for-byte the hosted script; sw.js likewise', { skip: !existsSync(new URL('nabd.js', hosted)) && 'public repo: no hosted source' }, () => {
  assert.equal(readFileSync(new URL('../dist/nabd.js', import.meta.url), 'utf8'), readFileSync(new URL('nabd.js', hosted), 'utf8'))
  assert.equal(readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8'), readFileSync(new URL('sw.js', hosted), 'utf8'))
})

test('the types list every call', () => {
  const d = readFileSync(new URL('../dist/nabd.d.ts', import.meta.url), 'utf8')
  for (const k of API) assert.match(d, new RegExp(`\\b${k}\\(`), k)
})
