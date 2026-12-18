const fs = require('node:fs')
const assert = require('node:assert/strict')
const ts = require('typescript')
function load(name, mocks = {}) {
  const exports = {}
  const { outputText } = ts.transpileModule(fs.readFileSync('src/utils/' + name + '.js', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  })
  new Function('exports','require',outputText)(exports, key => { assert.ok(key in mocks, key); return mocks[key] })
  return exports
}
const api = load('tyRelease')
const { parseRelease, isNewer, releases } = api
const name = 'TY-Music-v1.10.0-arm64-v8a.apk'
const asset = { name, size: 42, browser_download_url: releases + '/download/v1.10.0/' + name, digest: 'sha256:' + 'a'.repeat(64) }
const data = { tag_name: 'v1.10.0', assets: [asset] }
assert.ok(isNewer('1.10.0', '1.9.9'))
assert.ok(!isNewer('1.0.0', '1.0.0'))
assert.ok(!parseRelease(data, '2.0.0').available)
for (const patch of [{ draft: true }, { prerelease: true }, { tag_name: 'v1.10.0-beta' }, { assets: [] },
  { assets: [{ ...asset, digest: null }] }, { assets: [{ ...asset, browser_download_url: 'https://example.org/test.apk' }] }]) {
  assert.throws(() => parseRelease({ ...data, ...patch }, '1.0.0'))
}
const beta = '1.1.0-beta.1'
const betaName = 'TY-Music-v' + beta + '-arm64-v8a.apk'
const preview = { tag_name: 'v' + beta, prerelease: true, assets: [{ ...asset, name: betaName,
  browser_download_url: releases + '/download/v' + beta + '/' + betaName }] }
assert.ok(isNewer(beta, '1.0.1'))
assert.ok(isNewer('1.1.0-beta.10', '1.1.0-beta.2'))
assert.ok(isNewer('1.1.0', beta))
assert.ok(!isNewer(beta, '1.1.0'))
assert.throws(() => isNewer('1.1.0-beta.0', beta))
assert.throws(() => parseRelease(preview, '1.0.1'))
assert.equal(api.selectRelease([preview], '1.0.1').version, beta)
assert.equal(api.selectRelease([preview], beta).available, false)
assert.equal(api.selectRelease([data, preview], beta).version, '1.10.0')
assert.throws(() => api.selectRelease([{ ...preview, assets: [] }], '1.0.1'))
async function test() {
  let digest = 'b'.repeat(64), installs = 0, removed = 0, bytesWritten = 42
  const updater = load('version', {
    './tyRelease': api, '../../package.json': { version: '1.0.0' },
    'react-native-fs': { hash: async () => digest, unlink: async () => { removed++ } },
    '@/utils/fs': { temporaryDirectoryPath: '/cache', downloadFile: () => ({ promise: Promise.resolve({ statusCode: 200, bytesWritten }) }) },
    '@/utils/nativeModules/utils': { getSupportedAbis: async () => ['arm64-v8a'], installApk: async () => { installs++ } },
    '@/config/constant': { APP_PROVIDER_NAME: 'test.provider' },
  })
  global.fetch = async () => ({ status: 404 })
  assert.ok((await updater.getVersionInfo()).empty)
  global.fetch = async () => ({ ok: true, json: async () => data })
  await assert.rejects(updater.downloadNewVersion('1.10.0'), /checksum/)
  digest = 'a'.repeat(64)
  bytesWritten = 41
  await assert.rejects(updater.downloadNewVersion('1.10.0'), /Incomplete/)
  assert.equal(removed, 2)
  assert.equal(installs, 0)
  bytesWritten = 42
  await updater.downloadNewVersion('1.10.0')
  assert.equal(installs, 1)
  global.fetch = async () => ({ ok: true, json: async () => [preview] })
  await updater.downloadNewVersion(beta, undefined, true)
  assert.equal(installs, 2)
  console.log('Release checks passed')
}
test().catch(error => { console.error(error); process.exitCode = 1 })
