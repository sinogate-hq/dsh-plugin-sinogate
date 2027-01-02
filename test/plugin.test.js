import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import {
  alignImageExt,
  detectImageExt,
  detectImageMime,
  detectVideoMime,
  downloadWithFallback,
  extractFfmpegFromTgz,
  extractVideoLastFrame,
  makeIdempotencyKey,
  normalizeImageInputs,
  parseDurationFromFfmpegStderr,
  parseIdList,
  resolveFfmpegBin,
  resolveImageInput,
  resolveSafeSavePath,
  tryCreateImageGrid,
  tryExtractVideoGrid,
  tryExtractVideoPreview,
  verifySha512Integrity,
} from '../lib/media.js'

const execFileAsync = promisify(execFile)

async function hasFfmpeg() {
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 5000, windowsHide: true })
    return true
  } catch {
    return false
  }
}

test('bundle manifest declares cordis patch, lib helpers, and native DSH skill', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.name, '@sinogate/dsh-plugin')
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.ok(pkg.files.includes('index.js'))
  assert.ok(pkg.files.includes('lib'))
  assert.ok(pkg.files.includes('.dsh'))
  assert.ok(pkg.files.includes('cordis.patch.yml'))

  for (const [dirName, scene] of [
    ['sinogate-multimodal-studio', 'multimodal'],
    ['sinogate-short-drama', 'short_drama'],
    ['sinogate-ecommerce-studio', 'ecommerce'],
    ['sinogate-code-review-arena', 'code_review'],
  ]) {
    const skill = await readFile(
      new URL(`../.dsh/skills/${dirName}/SKILL.md`, import.meta.url),
      'utf8',
    )
    assert.match(skill, new RegExp(`^---\\r?\\nname:\\s*${dirName}`, 'm'))
    assert.match(skill, new RegExp(`sinogate_get_playbook\\(scene="${scene}"\\)`))
  }
})

test('magic-byte detection aligns extensions and rejects non-image local files', async () => {
  const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const webpBuf = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')])
  const mp4Buf = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom')])
  const webmBuf = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01])

  assert.equal(detectImageExt(jpgBuf), '.jpg')
  assert.equal(detectImageExt(pngBuf), '.png')
  assert.equal(detectImageExt(webpBuf), '.webp')
  assert.equal(detectImageMime(jpgBuf, 'fake.png'), 'image/jpeg')
  assert.equal(alignImageExt('/tmp/out.png', '.jpg'), '/tmp/out.jpg')
  assert.equal(detectVideoMime(mp4Buf, 'clip.mp4'), 'video/mp4')
  assert.equal(detectVideoMime(webmBuf, 'clip.webm'), 'video/webm')

  const dir = await mkdtemp(join(tmpdir(), 'dsh-sg-img-'))
  try {
    const secretFile = join(dir, 'secret.txt')
    await writeFile(secretFile, 'API_KEY=sk-secret-not-an-image', 'utf8')
    await assert.rejects(() => resolveImageInput(secretFile, { cwd: dir }), /not a valid image/)

    const validJpg = join(dir, 'cat.png')
    await writeFile(validJpg, jpgBuf)
    const dataUrl = await resolveImageInput('cat.png', { cwd: dir })
    assert.ok(dataUrl.startsWith('data:image/jpeg;base64,'))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('normalizeImageInputs, parseIdList, and makeIdempotencyKey handle multi-item inputs', () => {
  assert.deepEqual(
    normalizeImageInputs('a.png', ['b.jpg', '  ', 'https://example.com/c.webp'], 6),
    ['a.png', 'b.jpg', 'https://example.com/c.webp'],
  )
  assert.deepEqual(
    normalizeImageInputs(null, 'a.png, b.jpg\nc.webp', 2),
    ['a.png', 'b.jpg'],
  )
  assert.deepEqual(parseIdList('vid_1, vid_2; vid_1  vid_3'), ['vid_1', 'vid_2', 'vid_3'])
  assert.match(makeIdempotencyKey('dsh_img'), /^dsh_img_[0-9a-f-]{36}$/)
})

test('resolveSafeSavePath blocks relative traversal outside workspace', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-sg-ws-'))
  try {
    const ok = await resolveSafeSavePath('sub/out.png', dir, 'default.png')
    assert.equal(ok, join(dir, 'sub', 'out.png'))
    await assert.rejects(() => resolveSafeSavePath('../escape.png', dir, 'default.png'), /escapes workspace/)
    await assert.rejects(
      () => resolveSafeSavePath(join(tmpdir(), 'outside.png'), dir, 'default.png', { strictWorkspace: true }),
      /escapes workspace/,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('downloadWithFallback switches to upstream_url when primary fails and aligns extension', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-sg-dl-'))
  const jpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
  const calls = []
  const mockFetch = async (url) => {
    calls.push(url)
    if (url.includes('primary')) {
      return { ok: false, status: 504 }
    }
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => jpgBytes.buffer.slice(jpgBytes.byteOffset, jpgBytes.byteOffset + jpgBytes.byteLength),
    }
  }
  try {
    const res = await downloadWithFallback(
      ['https://cdn.example/primary.png', 'https://upstream.example/origin.jpeg'],
      join(dir, 'result.png'),
      undefined,
      5000,
      { matchImageExt: true, fetchImpl: mockFetch },
    )
    assert.deepEqual(calls, ['https://cdn.example/primary.png', 'https://upstream.example/origin.jpeg'])
    assert.equal(res.usedFallback, true)
    assert.ok(res.path.endsWith('result.jpg'))
    assert.equal(res.bytes, jpgBytes.length)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('ffmpeg last-frame extraction, 2x2 video grid, and batch image grid work end-to-end', async (t) => {
  if (!(await hasFfmpeg())) {
    t.skip('ffmpeg not installed on test host')
    return
  }
  const dir = await mkdtemp(join(tmpdir(), 'dsh-sg-ff-'))
  try {
    const sampleMp4 = join(dir, 'clip.mp4')
    await execFileAsync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=10', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', sampleMp4],
      { timeout: 15_000, windowsHide: true },
    )

    const lastFrame = await extractVideoLastFrame(sampleMp4, join(dir, 'anchor.jpg'))
    const lastBuf = await readFile(lastFrame)
    assert.equal(detectImageExt(lastBuf), '.jpg')

    const preview = await tryExtractVideoPreview(sampleMp4)
    assert.ok(preview && preview.endsWith('_preview.jpg'))
    assert.equal(detectImageExt(await readFile(preview)), '.jpg')

    const grid = await tryExtractVideoGrid(sampleMp4)
    assert.ok(grid && grid.endsWith('_grid.jpg'))
    assert.equal(detectImageExt(await readFile(grid)), '.jpg')

    const imgGrid = await tryCreateImageGrid([lastFrame, preview], join(dir, 'batch_grid.jpg'))
    assert.ok(imgGrid && imgGrid.endsWith('batch_grid.jpg'))
    assert.equal(detectImageExt(await readFile(imgGrid)), '.jpg')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

function buildSyntheticTar(name, payload) {
  const hdr = Buffer.alloc(512, 0)
  hdr.write(name, 0, 'utf8')
  hdr.write('0000755\0', 100, 'ascii')
  hdr.write(`${payload.length.toString(8).padStart(11, '0')}\0`, 124, 'ascii')
  hdr[156] = 48 // '0' regular file
  hdr.write('ustar\0', 257, 'ascii')
  const pad = (512 - (payload.length % 512)) % 512
  return Buffer.concat([hdr, payload, Buffer.alloc(pad, 0), Buffer.alloc(1024, 0)])
}

test('auto-managed ffmpeg resolver verifies SHA-512, fails over mirrors, unpacks tgz, and parses stderr duration', async () => {
  assert.equal(parseDurationFromFfmpegStderr('  Duration: 00:01:05.25, start: 0.000000'), 65.25)
  assert.equal(parseDurationFromFfmpegStderr('no duration here'), 0)

  const fakeBin = Buffer.from('FAKE-FFMPEG-BINARY-CONTENT-1234567890')
  const tgz = gzipSync(buildSyntheticTar('package/ffmpeg.exe', fakeBin))
  const integrity = `sha512-${createHash('sha512').update(tgz).digest('base64')}`

  assert.equal(verifySha512Integrity(tgz, integrity), true)
  assert.equal(verifySha512Integrity(Buffer.from('tampered'), integrity), false)

  const unpacked = await extractFfmpegFromTgz(tgz, 10)
  assert.deepEqual(unpacked, fakeBin)

  const dir = await mkdtemp(join(tmpdir(), 'dsh-sg-auto-ff-'))
  try {
    const calls = []
    const mockFetch = async (url) => {
      calls.push(url)
      if (url.includes('mirror1')) return { ok: false, status: 503 }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => tgz.buffer.slice(tgz.byteOffset, tgz.byteOffset + tgz.byteLength),
      }
    }
    const spec = { pkg: '@ffmpeg-installer/win32-x64', file: 'win32-x64-4.1.0.tgz', binName: 'ffmpeg.exe', integrity }
    const binPath = await resolveFfmpegBin(undefined, {
      skipSystemCheck: true,
      skipVerifyExec: true,
      cacheDir: dir,
      platform: 'win32',
      arch: 'x64',
      spec,
      minBytes: 10,
      registries: ['https://mirror1.test', 'https://mirror2.test'],
      fetchImpl: mockFetch,
    })
    assert.equal(calls.length, 2)
    assert.ok(binPath.endsWith('ffmpeg.exe'))
    assert.deepEqual(await readFile(binPath), fakeBin)

    const binPath2 = await resolveFfmpegBin(undefined, {
      skipSystemCheck: true,
      skipVerifyExec: true,
      cacheDir: dir,
      platform: 'win32',
      arch: 'x64',
      spec,
      fetchImpl: async () => { throw new Error('should not fetch when cached') },
    })
    assert.equal(binPath2, binPath)

    const badDir = join(dir, 'bad')
    await assert.rejects(
      () => resolveFfmpegBin(undefined, {
        skipSystemCheck: true,
        skipVerifyExec: true,
        cacheDir: badDir,
        platform: 'win32',
        arch: 'x64',
        spec: { ...spec, integrity: 'sha512-INVALIDHASH==' },
        minBytes: 10,
        registries: ['https://mirror2.test'],
        fetchImpl: mockFetch,
      }),
      /SHA-512/,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
