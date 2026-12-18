import RNFS from 'react-native-fs'
import { version as installed } from '../../package.json'
import { downloadFile, temporaryDirectoryPath } from '@/utils/fs'
import { getSupportedAbis, installApk } from '@/utils/nativeModules/utils'
import { APP_PROVIDER_NAME } from '@/config/constant'
import { parseRelease, selectRelease, repo } from './tyRelease'

let verified
let downloading = false

export const betaBuild = installed.includes('-beta.')

export async function getVersionInfo(includeBeta = betaBuild) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch('https://api.github.com/repos/' + repo + (includeBeta ? '/releases?per_page=100' : '/releases/latest'), {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'TY-Music-Android' },
      signal: controller.signal,
    })
    if (response.status === 404) return { version: installed, desc: '', history: [], available: false, empty: true }
    if (!response.ok) throw new Error('Release lookup failed')
    const data = await response.json()
    return includeBeta ? selectRelease(data, installed) : parseRelease(data, installed)
  } finally {
    clearTimeout(timer)
  }
}

export async function downloadNewVersion(version, onDownload = (total, current) => {}, includeBeta = betaBuild) {
  if (downloading) throw new Error('Already downloading')
  downloading = true
  verified = null
  let path
  try {
    const release = await getVersionInfo(includeBeta)
    if (!release.available || version !== release.version) throw new Error('Release changed')
    if (!(await getSupportedAbis()).includes('arm64-v8a')) throw new Error('Unsupported ABI')
    path = temporaryDirectoryPath + '/TY-Music-' + version + '.apk'
    const result = await downloadFile(release.url, path, {
      connectionTimeout: 15000, readTimeout: 60000, progressInterval: 400,
      progress: ({ bytesWritten }) => onDownload(release.size, bytesWritten),
    }).promise
    if (result.statusCode !== 200 || result.bytesWritten !== release.size) throw new Error('Incomplete download')
    verified = { path, digest: release.digest }
    await updateApp()
  } catch (error) {
    verified = null
    if (path) await RNFS.unlink(path).catch(() => {})
    throw error
  } finally {
    downloading = false
  }
}

export async function updateApp() {
  const file = verified
  if (!file || await RNFS.hash(file.path, 'sha256') !== file.digest) throw new Error('APK checksum mismatch')
  await installApk(file.path, APP_PROVIDER_NAME)
}
