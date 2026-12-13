import type { EngineInterface } from 'claude-code'

import type { CustomKind, CustomSound } from '../types'

// Свои звуки: человек даёт путь к файлу на своём компьютере, мод кладёт копию
// в ~/.claude/theme-studio/sounds и играет её сам.
// Приложение на Windows играет только WAV до 1 МБ. WAV берём как есть,
// остальное (mp3, ogg, m4a, flac) переводим в WAV через ffmpeg, если он есть.

const MIB = 1024 * 1024
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Первые байты файла из base64, чтобы узнать формат. */
function head(b64: string, count: number): number[] {
  const out: number[] = []
  let buf = 0
  let bits = 0

  for (const ch of b64.slice(0, Math.ceil((count * 4) / 3) + 4)) {
    const v = B64.indexOf(ch)

    if (v < 0) {
      break
    }

    buf = (buf << 6) | v
    bits += 6

    if (bits >= 8) {
      bits -= 8
      out.push((buf >> bits) & 255)
    }
  }

  return out.slice(0, count)
}

type Format = { ext: string; mime: string }

function sniff(b64: string): Format | undefined {
  const b = head(b64, 12)
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))

  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') {
    return { ext: 'wav', mime: 'audio/wav' }
  }

  if (ascii(0, 3) === 'ID3' || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0)) {
    return { ext: 'mp3', mime: 'audio/mpeg' }
  }

  if (ascii(0, 4) === 'OggS') {
    return { ext: 'ogg', mime: 'audio/ogg' }
  }

  if (ascii(0, 4) === 'fLaC') {
    return { ext: 'flac', mime: 'audio/flac' }
  }

  if (ascii(4, 8) === 'ftyp') {
    return { ext: 'm4a', mime: 'audio/mp4' }
  }

  return undefined
}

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

export type ImportResult = { ok: true; sound: CustomSound; note?: string } | { ok: false; why: string }

const baseName = (p: string): string => p.split(/[\\/]/).pop() ?? p

export async function importSound($: EngineInterface, kind: CustomKind, raw: string): Promise<ImportResult> {
  let path = cleanPath(raw)

  if (path === '') {
    return { ok: false, why: 'Вставь путь к файлу, например C:\\Users\\Имя\\Music\\звук.mp3' }
  }

  if (path.startsWith('~')) {
    const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
    path = home + path.slice(1)
  }

  let base64: string

  try {
    base64 = (await $.fs.read(path, { as: 'bytes' })).base64
  } catch (error) {
    const msg = String(error)

    return { ok: false, why: msg.includes('4 MiB') || msg.includes('over') ? 'Файл больше 4 МБ: возьми короткий звук.' : `Не открыл файл: ${path}` }
  }

  const fmt = sniff(base64)

  if (fmt === undefined) {
    return { ok: false, why: 'Это не похоже на звук. Подойдут WAV, MP3, OGG, M4A или FLAC.' }
  }

  const size = Math.floor((base64.length * 3) / 4)
  const dir = await soundDir($)
  const wav = `${dir}/${kind}.wav`
  const name = baseName(path)

  forget(wav)

  if (fmt.ext === 'wav' && size <= MIB) {
    await $.fs.write(wav, { base64 })

    return { ok: true, sound: { name, file: wav, mime: 'audio/wav' } }
  }

  // Не WAV или слишком большой: пробуем ffmpeg. Звук печати режем до секунды.
  const seconds = kind === 'key' ? '1' : '6'

  try {
    await $.fs.write(`${dir}/.keep`, '')
    const run = await $.process.run(
      ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', path, '-t', seconds, '-ac', '1', '-ar', '22050', '-c:a', 'pcm_s16le', wav],
      { timeoutMs: 30000 },
    )

    if (run.exitCode === 0 && (await $.fs.exists(wav))) {
      return { ok: true, sound: { name, file: wav, mime: 'audio/wav' } }
    }
  } catch {
    // ffmpeg нет: ниже сохраним файл как есть.
  }

  if (size > MIB * 3) {
    return { ok: false, why: 'Файл большой, а ffmpeg не найден. Возьми WAV до 1 МБ или поставь ffmpeg: winget install ffmpeg' }
  }

  const keep = `${dir}/${kind}.${fmt.ext}`
  forget(keep)
  await $.fs.write(keep, { base64 })

  return {
    ok: true,
    sound: { name, file: keep, mime: fmt.mime },
    note:
      fmt.ext === 'wav'
        ? 'WAV больше 1 МБ: приложение может его не сыграть. Возьми звук покороче.'
        : `Сохранил ${fmt.ext.toUpperCase()} как есть. Если не зазвучит, приложению нужен WAV: поставь ffmpeg (winget install ffmpeg) и загрузи файл снова.`,
  }
}

const clips = new Map<string, { base64: string; mime: string }>()
const forget = (file: string) => clips.delete(file)
let warned = false

/** Играет свой звук; файл читается один раз и дальше берётся из памяти. */
export async function playCustom($: EngineInterface, s: CustomSound, gain: number): Promise<void> {
  let clip = clips.get(s.file)

  if (clip === undefined) {
    try {
      clip = { base64: (await $.fs.read(s.file, { as: 'bytes' })).base64, mime: s.mime }
    } catch {
      if (!warned) {
        warned = true
        $.ui.toast(`Свой звук «${s.name}» не найден: загрузи его снова в панели тем`)
      }

      return
    }

    clips.set(s.file, clip)
  }

  void $.audio.play(clip, { gain: Math.max(0, Math.min(4, gain)) }).catch(error => {
    $.ui.log(`theme-studio: свой звук «${s.name}» не сыгран: ${String(error)}`)

    if (!warned) {
      warned = true
      $.ui.toast(`Приложение не сыграло «${s.name}». Нужен WAV до 1 МБ: поставь ffmpeg и загрузи файл снова`)
    }
  })
}
