export const repo = 'SinkAbyss/TY-Music'
export const releases = 'https://github.com/' + repo + '/releases'

export function isNewer(candidate, current) {
  const parse = value => {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-beta\.[1-9]\d*)?$/.test(value)) throw new Error('Invalid version')
    const [base, beta] = value.split('-beta.')
    const parts = base.split('.').map(Number)
    if (beta !== undefined) parts.push(Number(beta))
    if (!parts.every(Number.isSafeInteger)) throw new Error('Invalid version')
    return parts
  }
  const next = parse(candidate)
  const installed = parse(current)
  for (let i = 0; i < 3; i++) {
    if (next[i] !== installed[i]) return next[i] > installed[i]
  }
  // A stable release sorts after every beta with the same base version.
  return (next[3] ?? Infinity) > (installed[3] ?? Infinity)
}

export function parseRelease(data, current, includeBeta = false) {
  if (data?.draft || !data?.tag_name?.startsWith('v')) throw new Error('Invalid release')
  const version = data.tag_name.slice(1)
  const beta = version.includes('-beta.')
  if (beta !== !!data.prerelease || (beta && !includeBeta)) throw new Error('Invalid channel')
  if (!isNewer(version, current)) return { version, desc: '', history: [], available: false }
  const name = 'TY-Music-v' + version + '-arm64-v8a.apk'
  const asset = data.assets?.find(item => item.name === name)
  const url = releases + '/download/v' + version + '/' + name
  if (asset?.browser_download_url !== url || !/^sha256:[a-f0-9]{64}$/.test(asset.digest) || !(asset.size > 0)) {
    throw new Error('Missing verified ARM64 asset')
  }
  return { version, desc: data.body || '', history: [], available: true, url, size: asset.size, digest: asset.digest.slice(7) }
}

export function selectRelease(list, current) {
  if (!Array.isArray(list)) throw new Error('Invalid release list')
  let best = { version: current, desc: '', history: [], available: false }
  for (const item of list) {
    if (item?.draft || !/^v\d+\.\d+\.\d+(?:-beta\.[1-9]\d*)?$/.test(item?.tag_name)) continue
    const version = item.tag_name.slice(1)
    if (version.includes('-beta.') !== !!item.prerelease) continue
    if (isNewer(version, best.version)) best = parseRelease(item, current, true)
  }
  return best
}
