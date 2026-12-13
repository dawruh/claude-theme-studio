import type { EngineInterface } from 'claude-code'

import type { CustomKind, CustomSound } from '../types'
import { type Group, play } from './mixer'

// Свои звуки: человек даёт путь к файлу на своём компьютере или ссылку на него,
// мод кладёт копию в ~/.claude/theme-studio/sounds и играет её сам.
//
// Приложение на Windows играет только WAV до 1 МБ, поэтому любой звук мод
// приводит к одному виду: WAV, моно, 22 кГц, 16 бит, не длиннее 6 секунд
// (звук печати не длиннее секунды), без тишины в начале. WAV разбирается
// прямо здесь. MP3 и прочее сначала переводится в WAV: через ffmpeg, если он
// есть, а на Windows без ffmpeg встроенным перекодировщиком системы.

const MIB = 1024 * 1024
const RATE = 22050
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const LOOK = new Int16Array(128).fill(-1)

for (let i = 0; i < 64; i += 1) {
  LOOK[B64.charCodeAt(i)] = i
}

// ─── base64 ─────────────────────────────────────────────────────────

export function fromBase64(s: string): Uint8Array {
  const out = new Uint8Array(Math.floor((s.length * 3) / 4) + 3)
  let buf = 0
  let bits = 0
  let n = 0

  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i)
    const v = c < 128 ? LOOK[c]! : -1

    if (v < 0) {
      continue
    }

    buf = ((buf << 6) | v) & 0xffffff
    bits += 6

    if (bits >= 8) {
      bits -= 8
      out[n] = (buf >> bits) & 255
      n += 1
    }
  }

  return out.subarray(0, n)
}

export function toBase64(b: Uint8Array): string {
  const parts: string[] = []
  let s = ''

  for (let i = 0; i < b.length; i += 3) {
    const t = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0)
    s +=
      B64[(t >> 18) & 63]! +
      B64[(t >> 12) & 63]! +
      (i + 1 < b.length ? B64[(t >> 6) & 63]! : '=') +
      (i + 2 < b.length ? B64[t & 63]! : '=')

    if (s.length > 16384) {
      parts.push(s)
      s = ''
    }
  }

  parts.push(s)

  return parts.join('')
}

// ─── Формат ─────────────────────────────────────────────────────────

type Format = { ext: string; mime: string }

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to))

export function sniff(b: Uint8Array): Format | undefined {
  if (b.length < 12) {
    return undefined
  }

  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WAVE') {
    return { ext: 'wav', mime: 'audio/wav' }
  }

  if (ascii(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0)) {
    return { ext: 'mp3', mime: 'audio/mpeg' }
  }

  if (ascii(b, 0, 4) === 'OggS') {
    return { ext: 'ogg', mime: 'audio/ogg' }
  }

  if (ascii(b, 0, 4) === 'fLaC') {
    return { ext: 'flac', mime: 'audio/flac' }
  }

  if (ascii(b, 4, 8) === 'ftyp') {
    return { ext: 'm4a', mime: 'audio/mp4' }
  }

  return undefined
}

// ─── WAV ────────────────────────────────────────────────────────────

/** Разбирает WAV в моно от -1 до 1. PCM 8/16/24/32 бит и float 32. */
export function readWav(b: Uint8Array): { rate: number; mono: Float32Array } | undefined {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let p = 12
  let format = 0
  let channels = 0
  let rate = 0
  let bits = 0
  let start = -1
  let length = 0

  while (p + 8 <= b.length) {
    const id = ascii(b, p, p + 4)
    const len = dv.getUint32(p + 4, true)
    const body = p + 8

    if (id === 'fmt ' && body + 16 <= b.length) {
      format = dv.getUint16(body, true)
      channels = dv.getUint16(body + 2, true)
      rate = dv.getUint32(body + 4, true)
      bits = dv.getUint16(body + 14, true)

      if (format === 0xfffe && len >= 26 && body + 26 <= b.length) {
        format = dv.getUint16(body + 24, true)
      }
    } else if (id === 'data') {
      start = body
      length = Math.min(len, b.length - body)
      break
    }

    p = body + len + (len & 1)
  }

  const bytes = bits / 8
  const isPcm = format === 1 && (bits === 8 || bits === 16 || bits === 24 || bits === 32)
  const isFloat = format === 3 && bits === 32

  if (start < 0 || channels < 1 || rate < 1000 || !(isPcm || isFloat)) {
    return undefined
  }

  const frames = Math.floor(length / (bytes * channels))
  const mono = new Float32Array(frames)

  for (let f = 0; f < frames; f += 1) {
    let sum = 0

    for (let c = 0; c < channels; c += 1) {
      const at = start + (f * channels + c) * bytes

      sum += isFloat
        ? dv.getFloat32(at, true)
        : bits === 8
          ? (b[at]! - 128) / 128
          : bits === 16
            ? dv.getInt16(at, true) / 32768
            : bits === 24
              ? (((b[at + 2]! << 24) | (b[at + 1]! << 16) | (b[at]! << 8)) >> 8) / 8388608
              : dv.getInt32(at, true) / 2147483648
    }

    mono[f] = sum / channels
  }

  return { rate, mono }
}

/** Приводит звук к одному виду: 22 кГц, без тишины в начале, не длиннее `seconds`. */
export function shape(rate: number, mono: Float32Array, seconds: number): Float32Array {
  // Тишину в начале убираем: звук отвечает на нажатие сразу.
  let first = 0

  while (first < mono.length && Math.abs(mono[first]!) < 0.01) {
    first += 1
  }

  first = Math.max(0, first - Math.round(rate * 0.003))
  const step = rate / RATE
  const n = Math.max(0, Math.min(Math.floor((mono.length - first) / step), RATE * seconds))
  const out = new Float32Array(n)

  for (let i = 0; i < n; i += 1) {
    const x = first + i * step
    const k = Math.floor(x)
    const t = x - k
    out[i] = (mono[k] ?? 0) * (1 - t) + (mono[k + 1] ?? mono[k] ?? 0) * t
  }

  // Короткое затухание в конце, чтобы обрезка не щёлкала.
  const fade = Math.min(n, Math.round(RATE * 0.03))

  for (let i = 0; i < fade; i += 1) {
    out[n - 1 - i]! *= i / fade
  }

  return out
}

export function writeWav(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2)
  const dv = new DataView(out.buffer)
  const put = (at: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      out[at + i] = s.charCodeAt(i)
    }
  }

  put(0, 'RIFF')
  dv.setUint32(4, 36 + samples.length * 2, true)
  put(8, 'WAVE')
  put(12, 'fmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, 1, true)
  dv.setUint32(24, RATE, true)
  dv.setUint32(28, RATE * 2, true)
  dv.setUint16(32, 2, true)
  dv.setUint16(34, 16, true)
  put(36, 'data')
  dv.setUint32(40, samples.length * 2, true)

  for (let i = 0; i < samples.length; i += 1) {
    dv.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), true)
  }

  return out
}

// ─── Откуда брать ───────────────────────────────────────────────────

export async function soundDir($: EngineInterface): Promise<string> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))

  return `${(home ?? $.plugin.root).replace(/\\/g, '/')}/.claude/theme-studio/sounds`
}

/** Путь как его копирует Windows: в кавычках, с ~ или file:///. */
export function cleanPath(raw: string): string {
  let p = raw.trim().replace(/^["']|["']$/g, '').trim()

  if (p.startsWith('file:///')) {
    p = decodeURIComponent(p.slice(8))
  }

  return p
}

const isUrl = (p: string) => /^https?:\/\//i.test(p)
const isWindowsPath = (p: string) => /^[a-zA-Z]:[\\/]/.test(p) || p.startsWith('\\\\')
const short = (e: unknown) => String(e instanceof Error ? e.message : e).replace(/\s+/g, ' ').slice(0, 160)
const baseName = (p: string): string => decodeURIComponent(p.split(/[\\/?#]/).filter(Boolean).pop() ?? p).slice(0, 60)

/** Файл по ссылке: собирает куски ответа в байты. */
async function download($: EngineInterface, url: string): Promise<Uint8Array> {
  const feed = $.http.stream(url, { timeoutMs: 60000 }, { as: 'bytes' })
  const pieces: Uint8Array[] = []
  let total = 0

  for await (const piece of feed) {
    if (piece.base64 === undefined) {
      throw new Error('по ссылке не файл, а страница')
    }

    const bytes = fromBase64(piece.base64)
    pieces.push(bytes)
    total += bytes.length
  }

  const res = await feed.result

  if (!res.ok) {
    throw new Error(`сайт ответил ${res.status}`)
  }

  const out = new Uint8Array(total)
  let at = 0

  for (const p of pieces) {
    out.set(p, at)
    at += p.length
  }

  return out
}

// ─── Перевод в WAV ──────────────────────────────────────────────────

// Встроенный в Windows перекодировщик (Windows.Media.Transcoding), через
// Windows PowerShell. Пути приходят в переменных окружения, не в тексте команды.
const WINDOWS_TRANSCODE = `$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$op = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' } | Select-Object -First 1
$pr = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress\`1' } | Select-Object -First 1
function Wait-Op($o, [Type]$t) { $task = $op.MakeGenericMethod($t).Invoke($null, @($o)); $null = $task.Wait(-1); $task.Result }
$src = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync(($env:TS_IN -replace '/', '\\'))) ([Windows.Storage.StorageFile])
$dir = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync(($env:TS_DIR -replace '/', '\\'))) ([Windows.Storage.StorageFolder])
$dst = Wait-Op ($dir.CreateFileAsync($env:TS_NAME, [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$prof = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateWav([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
$tc = New-Object Windows.Media.Transcoding.MediaTranscoder
$tc.TrimStopTime = [TimeSpan]::FromSeconds([double]$env:TS_SEC)
$prep = Wait-Op ($tc.PrepareFileTranscodeAsync($src, $dst, $prof)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $prep.CanTranscode) { throw "Windows не умеет этот формат: $($prep.FailureReason)" }
$task = $pr.MakeGenericMethod([double]).Invoke($null, @($prep.TranscodeAsync()))
$null = $task.Wait(-1)
'ok'`

/** Текст для -EncodedCommand: UTF-16LE в base64. */
function encodedCommand(script: string): string {
  const b = new Uint8Array(script.length * 2)

  for (let i = 0; i < script.length; i += 1) {
    const c = script.charCodeAt(i)
    b[i * 2] = c & 255
    b[i * 2 + 1] = c >> 8
  }

  return toBase64(b)
}

/** Переводит файл в WAV рядом: ffmpeg, на Windows ещё и системой. Ответ: что не вышло. */
async function transcode($: EngineInterface, src: string, dir: string, name: string, seconds: number, windows: boolean): Promise<string | undefined> {
  const out = `${dir}/${name}`
  const why: string[] = []

  try {
    const run = await $.process.run(
      ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-t', String(seconds), '-ac', '1', '-ar', String(RATE), '-c:a', 'pcm_s16le', out],
      { timeoutMs: 60000 },
    )

    if (run.exitCode === 0) {
      return undefined
    }

    why.push(`ffmpeg: ${short(run.stderr)}`)
  } catch {
    why.push('ffmpeg не найден')
  }

  if (!windows) {
    return why.join('; ')
  }

  try {
    const run = await $.process.run(
      ['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodedCommand(WINDOWS_TRANSCODE)],
      { env: { TS_IN: src, TS_DIR: dir, TS_NAME: name, TS_SEC: String(seconds) }, timeoutMs: 90000 },
    )

    if (run.exitCode === 0) {
      return undefined
    }

    why.push(`Windows: ${short(run.stderr || run.stdout)}`)
  } catch (error) {
    why.push(`Windows: ${short(error)}`)
  }

  return why.join('; ')
}

// ─── Загрузка ───────────────────────────────────────────────────────

export type ImportResult = { ok: true; sound: CustomSound; note?: string } | { ok: false; why: string }

export async function importSound($: EngineInterface, kind: CustomKind, raw: string): Promise<ImportResult> {
  let path = cleanPath(raw)

  if (path === '') {
    return { ok: false, why: 'Вставь путь к файлу (C:\\Users\\Имя\\Music\\звук.mp3) или ссылку https://…' }
  }

  const machine = await $.session.machine().catch(() => undefined)
  const windows = machine?.sysname === 'Windows_NT'

  if (!isUrl(path) && isWindowsPath(path) && machine !== undefined && !windows) {
    return {
      ok: false,
      why:
        'Эта сессия работает в облаке и не видит файлы на твоём компьютере. Загрузи звук из обычной сессии Claude на ПК ' +
        '(там путь C:\\… сработает) или вставь сюда прямую ссылку на файл https://…',
    }
  }

  if (path.startsWith('~')) {
    const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
    path = home + path.slice(1)
  }

  let bytes: Uint8Array

  try {
    bytes = isUrl(path) ? await download($, path) : fromBase64((await $.fs.read(path, { as: 'bytes' })).base64)
  } catch (error) {
    const msg = short(error)

    return {
      ok: false,
      why: /4 ?MiB|too large|over/i.test(msg)
        ? 'Файл больше 4 МБ: возьми звук покороче.'
        : isUrl(path)
          ? `Не скачал файл по ссылке: ${msg}`
          : `Не открыл файл ${path}: ${msg}`,
    }
  }

  const fmt = sniff(bytes)

  if (fmt === undefined) {
    return { ok: false, why: 'Это не похоже на звук. Подойдут WAV, MP3, OGG, M4A или FLAC (ссылка должна вести прямо на файл).' }
  }

  const seconds = kind === 'key' ? 1 : 6
  const dir = await soundDir($)
  const wav = `${dir}/${kind}.wav`
  const name = baseName(path)
  let pcm = fmt.ext === 'wav' ? readWav(bytes) : undefined
  let why: string | undefined

  forget(wav)

  if (pcm === undefined) {
    // Не WAV или WAV, который не разобрать: кладём файл рядом и переводим.
    const src = `${dir}/${kind}-source.${fmt.ext}`
    const tmp = `${kind}-converted.wav`

    try {
      await $.fs.write(src, { base64: toBase64(bytes) })
      why = await transcode($, src, dir, tmp, seconds, windows)

      if (why === undefined) {
        pcm = readWav(fromBase64((await $.fs.read(`${dir}/${tmp}`, { as: 'bytes' })).base64))
        why = pcm === undefined ? 'перевод дал пустой файл' : undefined
      }
    } catch (error) {
      why = short(error)
    }
  }

  if (pcm === undefined) {
    return {
      ok: false,
      why:
        `Не смог перевести ${fmt.ext.toUpperCase()} в WAV (${why ?? 'неизвестный формат'}). ` +
        'Поставь ffmpeg (winget install ffmpeg) или возьми WAV.',
    }
  }

  const samples = shape(pcm.rate, pcm.mono, seconds)

  if (samples.length < RATE * 0.02) {
    return { ok: false, why: 'В файле одна тишина.' }
  }

  const out = writeWav(samples)

  if (out.length > MIB) {
    return { ok: false, why: 'Звук вышел больше 1 МБ, возьми короче.' }
  }

  try {
    await $.fs.write(wav, { base64: toBase64(out) })
  } catch (error) {
    return { ok: false, why: `Не записал ${wav}: ${short(error)}` }
  }

  const cut = pcm.mono.length / pcm.rate > seconds + 0.05

  return {
    ok: true,
    sound: { name, file: wav, mime: 'audio/wav' },
    note: cut ? `Взял первые ${seconds === 1 ? 'секунду' : `${seconds} секунд`}.` : undefined,
  }
}

// ─── Игра ───────────────────────────────────────────────────────────

const clips = new Map<string, { base64: string; mime: string }>()
const forget = (file: string) => {
  clips.delete(file)
  ready.delete(file.replace(/\.wav$/i, '') + '-cue.wav')
}
let warned = false

/** Играет свой звук; файл читается один раз и дальше берётся из памяти. */
export async function playCustom($: EngineInterface, s: CustomSound, gain: number, group: Group = 'cue'): Promise<void> {
  let clip = clips.get(s.file)

  if (clip === undefined) {
    try {
      clip = { base64: (await $.fs.read(s.file, { as: 'bytes' })).base64, mime: s.mime }
    } catch {
      if (!warned) {
        warned = true
        $.ui.toast(`Свой звук «${s.name}» не найден на этом компьютере: загрузи его снова в панели тем`)
      }

      return
    }

    clips.set(s.file, clip)
  }

  play($, clip, gain, group, error => {
    $.ui.toast(`Приложение не сыграло «${s.name}»: ${short(error)}`)
  })
}

// Сигналы на Windows играет сама система: приложение в свёрнутом окне молчит,
// а сигнал нужен как раз тогда, когда на Claude не смотрят.
const PLAY = "$ErrorActionPreference = 'Stop'; $p = New-Object System.Media.SoundPlayer $env:TS_FILE; $p.PlaySync()"
const ready = new Map<string, number>()

/** Копия звука с нужной громкостью: у системного проигрывателя своей громкости нет. */
async function leveled($: EngineInterface, s: CustomSound, gain: number): Promise<string> {
  const out = s.file.replace(/\.wav$/i, '') + '-cue.wav'

  if (ready.get(out) !== gain) {
    const pcm = readWav(fromBase64((await $.fs.read(s.file, { as: 'bytes' })).base64))

    if (pcm === undefined) {
      throw new Error('файл не разобрать')
    }

    await $.fs.write(out, { base64: toBase64(writeWav(shape(pcm.rate, pcm.mono.map(v => v * gain), 6))) })
    ready.set(out, gain)
  }

  return out
}

/** Играет сигнал через Windows, слышно и при свёрнутом окне. Не вышло: играет приложение. */
export async function playCue($: EngineInterface, s: CustomSound, gain: number): Promise<void> {
  if (gain <= 0.01) {
    return
  }

  try {
    const file = await leveled($, s, gain)
    const root = (await $.env.get('SystemRoot')) ?? 'C:\\Windows'
    const run = await $.process.run(
      [`${root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`, '-NoProfile', '-NonInteractive', '-EncodedCommand', encodedCommand(PLAY)],
      { env: { TS_FILE: file.replace(/\//g, '\\') }, timeoutMs: 20000 },
    )

    if (run.exitCode !== 0) {
      throw new Error(short(run.stderr))
    }
  } catch (error) {
    $.ui.log(`theme-studio: Windows не сыграла «${s.name}»: ${short(error)}`, { to: 'debug' })
    await playCustom($, s, gain)
  }
}
