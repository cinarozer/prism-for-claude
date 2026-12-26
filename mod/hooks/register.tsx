// Prism meters: the usage of your OTHER Claude accounts and of ChatGPT, beside the
// message box. It only reads numbers this PC already has, so it costs no usage.
// It never touches a login: each Claude app writes down its own numbers after a reply.
import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, Register } from 'claude-code'

import type { Meter, View, Window } from '../types'

const view = atom({ plugin: 'prism-meters', key: 'view' } as const, null)
const hover = atom({ plugin: 'prism-meters', key: 'hover' } as const, null)

const CHATGPT_APP = 'OpenAI.Codex_2p2nqsd0c76g0'
const TAIL = 131072

let home = ''
let me = 'Main'
let isDesktop = false

const slash = (...parts: string[]) => parts.join('/')

async function json($: Engine, path: string): Promise<any> {
  try {
    if (!(await $.fs.exists(path))) {
      return null
    }
    return JSON.parse((await $.fs.read(path)).replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
}

async function claudeMeters($: Engine): Promise<Meter[]> {
  const listed = await json($, slash(home, '.prism', 'accounts.json'))
  const added: any[] = listed === null ? [] : Array.isArray(listed) ? listed : [listed]
  const accounts = [{ name: 'Main', color: '#D97757' }, ...added]
  const meters: Meter[] = []

  // With no second account there is nothing to show.
  if (added.length === 0) {
    return meters
  }

  for (const account of accounts) {
    if (account.name === me) {
      continue
    }
    const saved = await json($, slash(home, '.prism', 'usage', `${account.name}.json`))
    meters.push({
      id: account.name,
      name: account.name,
      color: account.color,
      windows: saved?.windows ?? [],
      at: saved?.at ?? null,
    })
  }

  return meters
}

// The newest ChatGPT (Codex) session files, newest first.
async function codexFiles($: Engine, root: string) {
  const newest = async (dir: string) =>
    (await $.fs.list(dir)).sort((a, b) => b.name.localeCompare(a.name))
  const files: { path: string; size: number; mtimeMs: number }[] = []
  let days = 0

  for (const year of await newest(root)) {
    for (const month of await newest(slash(root, year.name))) {
      for (const day of await newest(slash(root, year.name, month.name))) {
        const dir = slash(root, year.name, month.name, day.name)
        for (const file of await $.fs.list(dir)) {
          if (file.name.endsWith('.jsonl')) {
            files.push({ path: slash(dir, file.name), size: file.size, mtimeMs: file.mtimeMs })
          }
        }
        days += 1
        if (days >= 7) {
          return files.sort((a, b) => b.mtimeMs - a.mtimeMs)
        }
      }
    }
  }

  return files.sort((a, b) => b.mtimeMs - a.mtimeMs)
}

const windowName = (minutes: number) =>
  minutes >= 10000 ? 'Week' : minutes >= 1440 ? `${Math.round(minutes / 1440)} days` : `${Math.round(minutes / 60)} hours`

async function chatGptMeter($: Engine): Promise<Meter | null> {
  const root = slash(home, '.codex', 'sessions')

  try {
    if (!(await $.fs.exists(root))) {
      return null
    }
    for (const file of (await codexFiles($, root)).slice(0, 5)) {
      const text =
        file.size > TAIL
          ? await $.fs.read(file.path, { offset: file.size - TAIL, length: TAIL })
          : await $.fs.read(file.path)
      const lines = text.split('\n')
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        if (!lines[i]!.includes('"rate_limits":{')) {
          continue
        }
        let row: any
        try {
          row = JSON.parse(lines[i]!)
        } catch {
          continue
        }
        const limits = row?.payload?.rate_limits
        const windows: Window[] = [limits?.primary, limits?.secondary]
          .filter(Boolean)
          .map((w: any) => ({
            name: windowName(w.window_minutes),
            used: w.used_percent,
            resetsAt: w.resets_at ? w.resets_at * 1000 : null,
          }))
        if (windows.length === 0) {
          continue
        }
        return {
          id: 'gpt',
          name: 'ChatGPT',
          color: '#10A37F',
          windows,
          at: Date.parse(row.timestamp) || file.mtimeMs,
        }
      }
    }
  } catch {
    return null
  }

  return null
}

async function refresh($: Engine) {
  const meters = await claudeMeters($)
  const gpt = await chatGptMeter($)
  const next: View = { meters: gpt === null ? meters : [...meters, gpt], now: await $.clock.now() }

  await update($, view, () => next)
}

async function openChatGpt($: Engine) {
  const local = (await $.env.get('LOCALAPPDATA')) ?? slash(home, 'AppData', 'Local')
  const hasApp = await $.fs.exists(slash(local, 'Packages', CHATGPT_APP))
  const target = hasApp ? `shell:AppsFolder\\${CHATGPT_APP}!App` : 'https://chatgpt.com'

  await $.process.run(['explorer.exe', target])
}

// A window that has reset since it was written down is empty again.
const usedNow = (w: Window, now: number) =>
  w.resetsAt !== null && w.resetsAt < now ? 0 : Math.round(w.used)

// The number on the chip: the short window, unless another one is nearly full.
function headline(meter: Meter, now: number) {
  const first = meter.windows[0]
  if (first === undefined) {
    return null
  }
  const full = meter.windows.find(w => w !== first && usedNow(w, now) >= 80 && usedNow(w, now) > usedNow(first, now))

  return usedNow(full ?? first, now)
}

const glyph = (used: number | null) =>
  used === null || used < 13 ? '○' : used < 38 ? '◔' : used < 63 ? '◑' : used < 88 ? '◕' : '●'

const bar = (used: number) => {
  const filled = Math.min(10, Math.max(used > 0 ? 1 : 0, Math.round(used / 10)))
  return '█'.repeat(filled) + '░'.repeat(10 - filled)
}

const ago = (ms: number) => {
  const minutes = Math.max(0, Math.round(ms / 60000))
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 2880 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`
}

const until = (ms: number) => {
  const minutes = Math.round(ms / 60000)
  if (minutes < 60) {
    return `${minutes} min`
  }
  const hours = Math.floor(minutes / 60)
  return hours < 48 ? `${hours} h ${minutes % 60} min` : `${Math.floor(hours / 24)} days`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    home = ((await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? '').replace(/\\/g, '/')
    const exec = (await $.env.get('CLAUDE_CODE_EXECPATH')) ?? ''
    me = /[\\/]Prism-([^\\/]+)[\\/]/.exec(exec)?.[1] ?? 'Main'
    isDesktop = ((await $.env.get('CLAUDE_CODE_ENTRYPOINT')) ?? '') === 'claude-desktop'

    const started = await next(e)
    await refresh($)
    $.clock.every(30000, () => void refresh($))

    return started
  })

  // After each reply: write down this account's numbers for the other apps to read.
  on('session.measure', async ($, e, next) => {
    if (isDesktop && home !== '' && e.rateLimits.length > 0) {
      const names: Record<string, string> = { five_hour: '5 hours', seven_day: 'Week', spend_limit: 'Spend' }
      const windows: Window[] = e.rateLimits.map(limit => ({
        name: names[limit.kind] ?? limit.kind,
        used: limit.percentUsed,
        resetsAt: limit.resetsAt ? Date.parse(limit.resetsAt) : null,
      }))
      await $.fs.write(
        slash(home, '.prism', 'usage', `${me}.json`),
        JSON.stringify({ at: await $.clock.now(), windows }),
      )
    }

    return next(e)
  })

  on('ui.message', async ($, e, next) => {
    const data = e.data as { kind?: string; id?: string | null }

    if (e.element !== 'prism-meters') {
      return next(e)
    }
    if (data.kind === 'hover') {
      await update($, hover, () => data.id ?? null)
    } else if (data.kind === 'press' && data.id === 'gpt') {
      await openChatGpt($)
    } else if (data.kind === 'press') {
      await refresh($)
      await update($, hover, () => data.id ?? null)
    }

    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const state = await read($, view)
    const over = await read($, hover)

    if (state === null || state.meters.length === 0 || (e.surface !== 'desktop' && e.surface !== 'terminal')) {
      return next(e)
    }

    const { Box, Text, Client } = $.ui.resolve(e)
    const room = e.props.maxColumns
    const label = (meter: Meter, isShort: boolean) => {
      const used = headline(meter, state.now)
      const name = isShort ? (meter.id === 'gpt' ? 'G' : meter.name.slice(0, 1)) : meter.id === 'gpt' ? 'GPT' : meter.name
      return `${name} ${used === null ? '–' : `${used}%`}`
    }
    const widest = (isShort: boolean) => Math.max(...state.meters.map(m => 2 + label(m, isShort).length))
    const rowWidth = state.meters.reduce((sum, m) => sum + 2 + label(m, false).length, 2 * (state.meters.length - 1))
    const isRow = room >= rowWidth
    const isShort = !isRow && room < widest(false)
    const chips = state.meters.map(m => ({
      id: m.id,
      glyph: glyph(headline(m, state.now)),
      label: label(m, isShort),
      color: m.color,
      hot: (headline(m, state.now) ?? 0) >= 90,
    }))
    const chipsDraw = <Client key="prism-meters" module="./meters.tsx" props={{ chips, isRow }} />
    const shown = state.meters.find(m => m.id === over)

    // No room beside the box at all: float the chips just above it instead.
    const isFloating = !isRow && room < widest(true)

    return (
      <Box flexDirection="column">
        {shown && (
          <Box
            position="absolute"
            anchor="above"
            right={0}
            flexDirection="column"
            borderStyle="round"
            borderColor={shown.color}
            backgroundColor="userMessageBackground"
            paddingX={1}
          >
            <Text bold color={shown.color}>
              {shown.id === 'gpt' ? 'ChatGPT' : `${shown.name} Claude`}
            </Text>
            {shown.windows.length === 0 && <Text dimColor>No numbers yet. Send one message</Text>}
            {shown.windows.length === 0 && <Text dimColor>in that app's Code tab.</Text>}
            {shown.windows.map(w => (
              <Box flexDirection="column">
                <Box gap={1}>
                  <Text>{w.name.padEnd(8)}</Text>
                  <Text color={shown.color}>{bar(usedNow(w, state.now))}</Text>
                  <Text>{`${usedNow(w, state.now)}%`.padStart(4)}</Text>
                </Box>
                {w.resetsAt !== null && w.resetsAt > state.now && (
                  <Text dimColor>{`         resets in ${until(w.resetsAt - state.now)}`}</Text>
                )}
              </Box>
            ))}
            {shown.at !== null && <Text dimColor>{`seen ${ago(state.now - shown.at)}`}</Text>}
            {shown.id === 'gpt' && <Text dimColor>click to chat</Text>}
          </Box>
        )}
        {isFloating ? (
          <Box position="absolute" anchor="above" right={0}>
            {chipsDraw}
          </Box>
        ) : (
          chipsDraw
        )}
      </Box>
    )
  })
}
