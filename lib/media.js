import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { chmod, lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'

const execFileAsync = promisify(execFile)
const gunzipAsync = promisify(gunzip)

const FFMPEG_SPECS = {
  'win32-x64': {
    pkg: '@ffmpeg-installer/win32-x64',
    version: '4.1.0',
    file: 'win32-x64-4.1.0.tgz',
    binName: 'ffmpeg.exe',
    integrity: 'sha512-Drt5u2vzDnIONf4ZEkKtFlbvwj6rI3kxw1Ck9fpudmtgaZIHD4ucsWB2lCZBXRxJgXR+2IMSti+4rtM4C4rXgg==',
  },
  'darwin-arm64': {
    pkg: '@ffmpeg-installer/darwin-arm64',
    version: '4.1.5',
    file: 'darwin-arm64-4.1.5.tgz',
    binName: 'ffmpeg',
    integrity: 'sha512-hYqTiP63mXz7wSQfuqfFwfLOfwwFChUedeCVKkBtl/cliaTM7/ePI9bVzfZ2c+dWu3TqCwLDRWNSJ5pqZl8otA==',
  },
  'darwin-x64': {
    pkg: '@ffmpeg-installer/darwin-x64',
    version: '4.1.0',
    file: 'darwin-x64-4.1.0.tgz',
    binName: 'ffmpeg',
    integrity: 'sha512-Z4EyG3cIFjdhlY8wI9aLUXuH8nVt7E9SlMVZtWvSPnm2sm37/yC2CwjUzyCQbJbySnef1tQwGG2Sx+uWhd9IAw==',
  },
  'linux-x64': {
    pkg: '@ffmpeg-installer/linux-x64',
    version: '4.1.0',
    file: 'linux-x64-4.1.0.tgz',
    binName: 'ffmpeg',
    integrity: 'sha512-Y5BWhGLU/WpQjOArNIgXD3z5mxxdV8c41C+U15nsE5yF8tVcdCGet5zPs5Zy3Ta6bU7haGpIzryutqCGQA/W8A==',
  },
  'linux-arm64': {
    pkg: '@ffmpeg-installer/linux-arm64',
    version: '4.1.4',
    file: 'linux-arm64-4.1.4.tgz',
    binName: 'ffmpeg',
    integrity: 'sha512-dljEqAOD0oIM6O6DxBW9US/FkvqvQwgJ2lGHOwHDDwu/pX8+V0YsDL1xqHbj1DMX/+nP9rxw7G7gcUvGspSoKg==',
  },
}

const FFMPEG_REGISTRIES = [
  'https://registry.npmjs.org',
  'https://registry.npmmirror.com',
]

let cachedFfmpegBin = ''
let ffmpegProvisionPromise = null
let lastProvisionFailAt = 0
const PROVISION_FAIL_COOLDOWN_MS = 5 * 60 * 1000

function ffmpegPlatformKey(platform = process.platform, arch = process.arch) {
  if (platform === 'win32' && (arch === 'x64' || arch === 'arm64')) return 'win32-x64'
  return `${platform}-${arch}`
}

function manualInstallHintEn(platform = process.platform) {
  if (platform === 'win32') return 'winget install Gyan.FFmpeg'
  if (platform === 'darwin') return 'brew install ffmpeg'
  return 'sudo apt install ffmpeg'
}

export function verifySha512Integrity(buf, expectedIntegrity) {
  if (!expectedIntegrity) return true
  const actual = `sha512-${createHash('sha512').update(buf).digest('base64')}`
  return actual === expectedIntegrity
}

/**
 * Pure Node.js .tgz unpacker extracting the static ffmpeg binary (zero external deps).
 */
export async function extractFfmpegFromTgz(tgzBuf, minBytes = 1_000_000) {
  const tarBuf = await gunzipAsync(tgzBuf)
  let offset = 0
  while (offset + 512 <= tarBuf.length) {
    const hdr = tarBuf.subarray(offset, offset + 512)
    if (hdr.every((b) => b === 0)) break
    const rawName = hdr.subarray(0, 100).toString('utf8').replace(/\0.*$/, '')
    const rawPrefix = hdr.subarray(345, 500).toString('utf8').replace(/\0.*$/, '')
    const fullName = rawPrefix ? `${rawPrefix}/${rawName}` : rawName
    const typeFlag = hdr[156]
    const sizeOct = hdr.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim()
    const size = Number.parseInt(sizeOct || '0', 8) || 0
    offset += 512
    const isRegularFile = typeFlag === 0 || typeFlag === 48 // '\0' or '0'
    if (isRegularFile && /(^|\/)ffmpeg(\.exe)?$/i.test(fullName) && size >= minBytes && offset + size <= tarBuf.length) {
      return Buffer.from(tarBuf.subarray(offset, offset + size))
    }
    offset += Math.ceil(size / 512) * 512
  }
  return null
}

async function isExecutableFfmpeg(binPath) {
  if (!binPath) return false
  try {
    await execFileAsync(binPath, ['-version'], { timeout: 5000, windowsHide: true })
    return true
  } catch {
    return false
  }
}

async function downloadAndInstallFfmpeg(spec, targetPath, opts = {}) {
  const fetchImpl = opts.fetchImpl || fetch
  const registries = opts.registries || FFMPEG_REGISTRIES
  const timeoutMs = opts.timeoutMs || 90_000
  const minBytes = opts.minBytes ?? 1_000_000
  let lastErr = null

  for (const reg of registries) {
    const url = `${reg.replace(/\/+$/, '')}/${spec.pkg}/-/${spec.file}`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(new Error(`ffmpeg download timeout (>${Math.round(timeoutMs / 1000)}s)`)), timeoutMs)
    try {
      const res = await fetchImpl(url, { signal: controller.signal })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const tgzBuf = Buffer.from(await res.arrayBuffer())
      if (!verifySha512Integrity(tgzBuf, spec.integrity)) {
        throw new Error('SHA-512 integrity check failed')
      }
      const binBuf = await extractFfmpegFromTgz(tgzBuf, minBytes)
      if (!binBuf || !binBuf.length) {
        throw new Error('ffmpeg binary not found in archive')
      }
      await mkdir(dirname(targetPath), { recursive: true })
      const tmpPath = `${targetPath}.tmp.${process.pid}.${randomUUID().slice(0, 8)}`
      try {
        await writeFile(tmpPath, binBuf)
        if ((opts.platform || process.platform) !== 'win32') {
          await chmod(tmpPath, 0o755)
        }
        await rename(tmpPath, targetPath)
      } catch (writeErr) {
        await rm(tmpPath, { force: true }).catch(() => {})
        throw writeErr
      }
      return targetPath
    } catch (err) {
      lastErr = err
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr || new Error('Auto-download of ffmpeg failed')
}

function awaitWithSignal(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(signal.reason || new Error('Aborted'))
  return new Promise((res, rej) => {
    const onAbort = () => rej(signal.reason || new Error('Aborted'))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (v) => {
        signal.removeEventListener('abort', onAbort)
        res(v)
      },
      (e) => {
        signal.removeEventListener('abort', onAbort)
        rej(e)
      },
    )
  })
}

/**
 * 3-tier ffmpeg resolver:
 * 1) Explicit env override (SINOGATE_FFMPEG_PATH / FFMPEG_PATH) or system PATH;
 * 2) Local managed cache ~/.sinogate/bin/ffmpeg(.exe) (also checks ~/.shenkongdu/bin);
 * 3) On-demand SHA-512-verified download from npmjs (fallback npmmirror) on first use.
 */
export async function resolveFfmpegBin(signal, opts = {}) {
  const customMode = Boolean(opts.cacheDir || opts.fetchImpl || opts.skipSystemCheck)
  if (!customMode && cachedFfmpegBin) {
    return cachedFfmpegBin
  }

  if (!opts.skipSystemCheck) {
    const envBin = String(process.env.SINOGATE_FFMPEG_PATH || process.env.FFMPEG_PATH || '').trim()
    if (envBin && (await isExecutableFfmpeg(envBin))) {
      cachedFfmpegBin = envBin
      return envBin
    }
    if (await isExecutableFfmpeg('ffmpeg')) {
      cachedFfmpegBin = 'ffmpeg'
      return 'ffmpeg'
    }
  }

  const platform = opts.platform || process.platform
  const arch = opts.arch || process.arch
  const key = ffmpegPlatformKey(platform, arch)
  const spec = opts.spec || FFMPEG_SPECS[key]
  const binName = spec?.binName || (platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
  const primaryDir = opts.cacheDir || join(homedir(), '.sinogate', 'bin')
  const candidateBins = [join(primaryDir, binName)]
  if (!opts.cacheDir) {
    candidateBins.push(join(homedir(), '.shenkongdu', 'bin', binName))
  }
  for (const cand of candidateBins) {
    if (opts.skipVerifyExec) {
      try {
        const st = await lstat(cand)
        if (st.isFile() && st.size > 0) return cand
      } catch {
        // not cached yet
      }
    } else if (await isExecutableFfmpeg(cand)) {
      if (!customMode) cachedFfmpegBin = cand
      return cand
    }
  }

  const autoEnabled = opts.autoDownload ?? !/^(0|false|no|off)$/i.test(String(process.env.SINOGATE_AUTO_FFMPEG || '1'))
  if (!autoEnabled || !spec) {
    return ''
  }
  if (!customMode && !opts.forceRetry && Date.now() - lastProvisionFailAt < PROVISION_FAIL_COOLDOWN_MS) {
    return ''
  }

  const targetPath = candidateBins[0]
  if (customMode) {
    const installed = await downloadAndInstallFfmpeg(spec, targetPath, opts)
    if (!opts.skipVerifyExec && !(await isExecutableFfmpeg(installed))) {
      await rm(installed, { force: true }).catch(() => {})
      throw new Error('Downloaded ffmpeg binary failed execution check')
    }
    return installed
  }

  if (!ffmpegProvisionPromise) {
    ffmpegProvisionPromise = (async () => {
      try {
        const installed = await downloadAndInstallFfmpeg(spec, targetPath, opts)
        if (!(await isExecutableFfmpeg(installed))) {
          await rm(installed, { force: true }).catch(() => {})
          throw new Error('Downloaded ffmpeg binary failed execution check')
        }
        cachedFfmpegBin = installed
        return installed
      } catch (err) {
        lastProvisionFailAt = Date.now()
        throw err
      } finally {
        ffmpegProvisionPromise = null
      }
    })()
  }
  return awaitWithSignal(ffmpegProvisionPromise, signal)
}

export function parseDurationFromFfmpegStderr(stderrText) {
  const m = String(stderrText || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
  if (!m) return 0
  const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
  return Number.isFinite(sec) && sec > 0 ? sec : 0
}

export function makeIdempotencyKey(prefix = 'dsh') {
  return `${prefix}_${randomUUID()}`
}

export function resolveWorkspaceDir(exec) {
  const candidates = [
    exec?.cwd,
    exec?.workspaceDir,
    exec?.workspaceRoot,
    exec?.session?.cwd,
    exec?.session?.workspaceDir,
    process.cwd(),
  ]
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return resolve(c.trim())
    }
  }
  return resolve(process.cwd())
}

function isSubPath(parentDir, childPath) {
  const rel = relative(parentDir, childPath)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

async function resolveExistingAncestorRealpath(targetPath) {
  let cur = resolve(targetPath)
  const suffix = []
  while (true) {
    try {
      const rp = await realpath(cur)
      return suffix.length ? join(rp, ...suffix.reverse()) : rp
    } catch {
      const parent = dirname(cur)
      if (parent === cur) return resolve(targetPath)
      suffix.push(cur.slice(parent.length).replace(/^[/\\]+/, ''))
      cur = parent
    }
  }
}

/**
 * Resolve and validate local save path:
 * - Relative paths must remain inside workspaceDir (blocks ../ and symlink escapes);
 * - Defaults to defaultFileName inside workspaceDir when empty;
 * - When strictWorkspace=true, even explicit absolute paths must stay inside workspaceDir.
 */
export async function resolveSafeSavePath(rawSavePath, workspaceDir, defaultFileName, opts = {}) {
  const wsRoot = resolve(workspaceDir || process.cwd())
  const wsReal = await realpath(wsRoot).catch(() => wsRoot)
  const raw = rawSavePath ? String(rawSavePath).trim() : ''
  if (!raw) {
    return join(wsRoot, defaultFileName)
  }

  const explicitAbs = isAbsolute(raw)
  const resolved = explicitAbs ? resolve(raw) : resolve(wsRoot, raw)

  if (!explicitAbs || opts.strictWorkspace) {
    if (!isSubPath(wsRoot, resolved)) {
      throw new Error(`Save path escapes workspace boundary: ${raw}`)
    }
    const realTarget = await resolveExistingAncestorRealpath(resolved)
    if (!isSubPath(wsReal, realTarget)) {
      throw new Error(`Save path resolves via symlink outside workspace: ${raw}`)
    }
    try {
      const st = await lstat(resolved)
      if (st.isSymbolicLink()) {
        throw new Error(`Refusing to overwrite symlink target: ${raw}`)
      }
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err
    }
  }
  return resolved
}

export function detectImageExt(buf) {
  if (!buf || buf.length < 2) return ''
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg'
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png'
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return '.webp'
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'GIF8') return '.gif'
  if (buf[0] === 0x42 && buf[1] === 0x4d) return '.bmp'
  return ''
}

export function detectImageMime(buf, filePath = '') {
  const extByMagic = detectImageExt(buf)
  if (extByMagic === '.jpg') return 'image/jpeg'
  if (extByMagic === '.png') return 'image/png'
  if (extByMagic === '.webp') return 'image/webp'
  if (extByMagic === '.gif') return 'image/gif'
  if (extByMagic === '.bmp') return 'image/bmp'
  const ext = extname(filePath).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  if (ext === '.webp') return 'image/webp'
  if (ext === '.gif') return 'image/gif'
  if (ext === '.bmp') return 'image/bmp'
  return 'image/png'
}

export function alignImageExt(filePath, actualExt) {
  if (!actualExt) return filePath
  const cur = extname(filePath).toLowerCase()
  const normCur = cur === '.jpeg' ? '.jpg' : cur
  if (normCur === actualExt) return filePath
  if (!cur) return `${filePath}${actualExt}`
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(cur)) {
    return `${filePath.slice(0, -cur.length)}${actualExt}`
  }
  return filePath
}

export function detectVideoMime(buf, filePath = '') {
  if (buf && buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm'
  if (buf && buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase()
    if (brand.startsWith('qt') || extname(filePath).toLowerCase() === '.mov') return 'video/quicktime'
    return 'video/mp4'
  }
  const ext = extname(filePath).toLowerCase()
  if (ext === '.webm') return 'video/webm'
  if (ext === '.mov') return 'video/quicktime'
  return 'video/mp4'
}

export function normalizeImageInputs(singleUrl, multiUrls, maxCount = 6) {
  const list = []
  const pushVal = (v) => {
    const s = String(v || '').trim()
    if (s) list.push(s)
  }
  if (singleUrl) pushVal(singleUrl)
  if (Array.isArray(multiUrls)) {
    for (const item of multiUrls) pushVal(item)
  } else if (typeof multiUrls === 'string' && multiUrls.trim()) {
    const trimmed = multiUrls.trim()
    if (/^data:/i.test(trimmed)) {
      pushVal(trimmed)
    } else {
      for (const part of trimmed.split(/[\r\n,]+/)) pushVal(part)
    }
  }
  return list.slice(0, maxCount)
}

export function parseIdList(rawId, maxCount = 10) {
  if (Array.isArray(rawId)) {
    return [...new Set(rawId.map((s) => String(s || '').trim()).filter(Boolean))].slice(0, maxCount)
  }
  return [...new Set(String(rawId || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))].slice(0, maxCount)
}

export async function resolveImageInput(rawInput, exec, opts = {}) {
  const val = rawInput ? String(rawInput).trim() : ''
  if (!val) return ''
  if (/^(https?:\/\/|data:)/i.test(val)) return val
  const filePath = resolve(resolveWorkspaceDir(exec), val)
  const buf = await readFile(filePath)
  const maxBytes = opts.maxBytes || 20 * 1024 * 1024
  if (buf.length > maxBytes) {
    throw new Error(`Local image exceeds ${Math.round(maxBytes / 1024 / 1024)}MB limit: ${filePath}`)
  }
  const magicExt = detectImageExt(buf)
  if (!magicExt) {
    throw new Error(`Local file is not a valid image (PNG/JPG/WebP/GIF/BMP): ${filePath}`)
  }
  const mime = detectImageMime(buf, filePath)
  return `data:${mime};base64,${buf.toString('base64')}`
}

export async function downloadToFile(url, savePath, signal, timeoutMs = 45_000, opts = {}) {
  let target = resolve(String(savePath).trim())
  const fetchImpl = opts.fetchImpl || fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error(`Download timeout (>${Math.round(timeoutMs / 1000)}s)`)), timeoutMs)
  const onAbort = () => controller.abort(signal.reason)
  if (signal?.aborted) {
    clearTimeout(timer)
    throw signal.reason || new Error('Aborted')
  }
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const res = await fetchImpl(url, { signal: controller.signal })
    if (!res.ok) {
      throw new Error(`Download failed (HTTP ${res.status})`)
    }
    const buf = Buffer.from(await res.arrayBuffer())
    if (!buf.length) {
      throw new Error('Downloaded content is empty')
    }
    if (opts.matchImageExt) {
      target = alignImageExt(target, detectImageExt(buf))
    }
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, buf)
    return { path: target, bytes: buf.length }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

/**
 * Try candidate download URLs in order (e.g. accelerated url -> upstream_url),
 * automatically failing over on timeout or non-200 response.
 */
export async function downloadWithFallback(candidateUrls, savePath, signal, timeoutMs = 45_000, opts = {}) {
  const urls = [...new Set((candidateUrls || []).map((u) => String(u || '').trim()).filter(Boolean))]
  if (!urls.length) {
    throw new Error('No download URL available')
  }
  let lastErr = null
  for (let i = 0; i < urls.length; i += 1) {
    if (signal?.aborted) throw signal.reason || new Error('Aborted')
    try {
      const saved = await downloadToFile(urls[i], savePath, signal, timeoutMs, opts)
      return { ...saved, sourceUrl: urls[i], usedFallback: i > 0 }
    } catch (err) {
      lastErr = err
      if (signal?.aborted) throw err
    }
  }
  throw lastErr || new Error('Download failed')
}

export async function probeVideoDurationSec(videoPath, signal) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', videoPath],
      { timeout: 10_000, windowsHide: true, signal },
    )
    const sec = Number.parseFloat(String(stdout || '').trim())
    if (Number.isFinite(sec) && sec > 0) return sec
  } catch {
    // fallback to ffmpeg -i stderr parsing (avoids needing a separate ffprobe binary)
  }
  try {
    const ffmpegBin = await resolveFfmpegBin(signal).catch(() => '')
    if (!ffmpegBin) return 0
    await execFileAsync(ffmpegBin, ['-i', videoPath], { timeout: 10_000, windowsHide: true, signal })
    return 0
  } catch (err) {
    return parseDurationFromFfmpegStderr(err?.stderr)
  }
}

export async function tryExtractVideoPreview(videoPath, signal) {
  const previewPath = videoPath.replace(/\.mp4$/i, '_preview.jpg')
  if (previewPath === videoPath) return null
  try {
    const ffmpegBin = await resolveFfmpegBin(signal)
    if (!ffmpegBin) return null
    await execFileAsync(
      ffmpegBin,
      ['-y', '-ss', '00:00:01.0', '-i', videoPath, '-frames:v', '1', '-q:v', '2', previewPath],
      { timeout: 15_000, windowsHide: true, signal },
    )
    return previewPath
  } catch {
    return null
  }
}

/**
 * Extract 4 evenly spaced frames into a 2x2 verification contact sheet (_grid.jpg)
 * so agents can check motion continuity and style fidelity in a single image read.
 */
export async function tryExtractVideoGrid(videoPath, signal) {
  const gridPath = videoPath.replace(/\.mp4$/i, '_grid.jpg')
  if (gridPath === videoPath) return null
  try {
    const ffmpegBin = await resolveFfmpegBin(signal)
    if (!ffmpegBin) return null
    const duration = await probeVideoDurationSec(videoPath, signal)
    const effectiveDur = duration > 0.4 ? duration : 4.0
    const fpsExpr = (4 / effectiveDur).toFixed(4)
    const vf = `fps=${fpsExpr},scale=480:-2:flags=lanczos,tile=2x2:padding=4:margin=4:color=black`
    await execFileAsync(
      ffmpegBin,
      ['-y', '-i', videoPath, '-vf', vf, '-frames:v', '1', '-q:v', '2', gridPath],
      { timeout: 25_000, windowsHide: true, signal },
    )
    return gridPath
  } catch {
    return null
  }
}

/**
 * Extract the final frame of a local MP4 to anchor the next clip's first frame (multi-shot continuation).
 * Auto-downloads a SHA-512-verified static ffmpeg binary into ~/.sinogate/bin/ if not found on PATH.
 */
export async function extractVideoLastFrame(videoPath, outPath, signal) {
  const absVideo = resolve(videoPath)
  const absOut = resolve(outPath)
  let ffmpegBin = ''
  try {
    ffmpegBin = await resolveFfmpegBin(signal, { forceRetry: true })
  } catch (err) {
    throw new Error(
      `ffmpeg not found on PATH and auto-install failed (${err instanceof Error ? err.message : String(err)}). Install manually with \`${manualInstallHintEn()}\` and retry.`,
    )
  }
  if (!ffmpegBin) {
    throw new Error(`ffmpeg not found on PATH. Install it with \`${manualInstallHintEn()}\` and retry.`)
  }
  await mkdir(dirname(absOut), { recursive: true })
  const offsets = ['-0.12', '-0.4']
  let lastErr = null
  for (const offset of offsets) {
    try {
      await execFileAsync(
        ffmpegBin,
        ['-y', '-sseof', offset, '-i', absVideo, '-update', '1', '-frames:v', '1', '-q:v', '2', absOut],
        { timeout: 20_000, windowsHide: true, signal },
      )
      const buf = await readFile(absOut)
      if (buf.length > 0 && detectImageExt(buf)) {
        return absOut
      }
    } catch (err) {
      lastErr = err
      if (signal?.aborted) throw err
    }
  }
  throw new Error(
    `Failed to extract last frame from video (ensure video is valid): ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`,
  )
}

/**
 * Stitch batch-generated images into a contact sheet grid (_grid.jpg) using system or auto-cached ffmpeg.
 */
export async function tryCreateImageGrid(imagePaths, outPath, signal) {
  const valid = (imagePaths || []).filter(Boolean)
  if (valid.length < 2) return null
  const cols = valid.length <= 2 ? 2 : valid.length <= 4 ? 2 : 3
  const rows = Math.ceil(valid.length / cols)
  const absOut = resolve(outPath)
  await mkdir(dirname(absOut), { recursive: true })

  const inputs = []
  const filterParts = []
  for (let i = 0; i < valid.length; i += 1) {
    inputs.push('-i', resolve(valid[i]))
    filterParts.push(
      `[${i}:v]scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x18181b[v${i}]`,
    )
  }
  const concatInputs = valid.map((_, i) => `[v${i}]`).join('')
  const filterComplex = `${filterParts.join(';')};${concatInputs}concat=n=${valid.length}:v=1:a=0,tile=${cols}x${rows}:padding=6:margin=6:color=0x111113[out]`
  try {
    const ffmpegBin = await resolveFfmpegBin(signal)
    if (!ffmpegBin) return null
    await execFileAsync(
      ffmpegBin,
      ['-y', ...inputs, '-filter_complex', filterComplex, '-map', '[out]', '-frames:v', '1', '-q:v', '2', absOut],
      { timeout: 25_000, windowsHide: true, signal },
    )
    return absOut
  } catch {
    return null
  }
}
