import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2026-12-26T12:00:00Z')
const HOME = 'C:/Users/tester'

const FILES: Record<string, string> = {
  [`${HOME}/.prism/accounts.json`]: '\uFEFF[{"name":"Blue","color":"#2F7BFF"}]',
  [`${HOME}/.prism/usage/Blue.json`]: JSON.stringify({
    at: NOW - 120000,
    windows: [
      { name: '5 hours', used: 42, resetsAt: NOW + 3600000 },
      { name: 'Week', used: 12, resetsAt: NOW + 86400000 * 3 },
    ],
  }),
  [`${HOME}/.codex/sessions/2026/12/26/a.jsonl`]:
    '{"timestamp":"2026-12-26T11:00:00Z","type":"event_msg","payload":{"rate_limits":{"primary":{"used_percent":4.0,"window_minutes":10080,"resets_at":1798846538},"secondary":null}}}\n',
}

const DIRS: Record<string, string[]> = {
  [`${HOME}/.codex/sessions`]: ['2026'],
  [`${HOME}/.codex/sessions/2026`]: ['12'],
  [`${HOME}/.codex/sessions/2026/12`]: ['26'],
  [`${HOME}/.codex/sessions/2026/12/26`]: ['a.jsonl'],
}

const norm = (path: string) => path.replace(/\\/g, '/')
const find = (path: string) => Object.keys(FILES).find(key => norm(path).endsWith(key))
const dir = (path: string) => Object.keys(DIRS).find(key => norm(path).endsWith(key))

function world(on: any) {
  const written: { path: string; text: string }[] = []
  const ran: string[][] = []
  mock.env(on, { USERPROFILE: 'C:\\Users\\tester', CLAUDE_CODE_ENTRYPOINT: 'claude-desktop', CLAUDE_CODE_EXECPATH: 'C:\\x\\Claude\\claude.exe' })
  mock.clock(on, { now: NOW })
  on('fs.exists', (_: any, e: any) => ({ value: find(e.path) !== undefined || dir(e.path) !== undefined }))
  on('fs.read', (_: any, e: any) => ({ value: FILES[find(e.path)!] }))
  on('fs.list', (_: any, e: any) => ({
    value: (DIRS[dir(e.path)!] ?? []).map(name => ({
      name,
      kind: name.endsWith('.jsonl') ? 'file' : 'dir',
      size: 10,
      mtimeMs: NOW,
      isLink: false,
    })),
  }))
  on('fs.write', (_: any, e: any) => {
    written.push({ path: norm(e.path), text: e.text ?? e.content ?? e.data })
    return { value: undefined }
  })
  on('process.run', (_: any, e: any) => {
    ran.push([...e.argv])
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.measure', (_: any, e: any) => ({ changed: e.changed }))
  return { written, ran }
}

const site = (maxColumns: number) => ({
  plugin: 'prism-meters',
  component: 'BesidePrompt' as const,
  requestId: 'beside',
  props: { maxColumns, floatRows: 20, floatColumns: 100, isWorking: false, view: {} },
})

test('the other account and ChatGPT show beside the message box', async ($, on) => {
  const { written, ran } = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const columns of [40, 14, 6, 0]) {
    const ui = await $.ui.mount({ ...site(columns), surface: 'desktop' })
    const chips = await ui.find({ key: 'prism-meters' })
    expect(chips).toBeDefined()
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...site(40), surface: 'desktop' })
  await ui.post({ kind: 'hover', id: 'Blue' }, { key: 'prism-meters' })
  expect(await ui.find({ type: 'Text', text: /Blue Claude/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /resets in 1 h/ })).toBeDefined()

  await ui.post({ kind: 'press', id: 'gpt' }, { key: 'prism-meters' })
  expect(ran[0]?.[0]).toBe('explorer.exe')

  await $.session.measure({
    changed: ['rateLimits'],
    rateLimits: [{ kind: 'five_hour', percentUsed: 7, resetsAt: '2026-12-26T15:00:00Z' }],
  } as any)
  expect(written[0]?.path.endsWith('/.prism/usage/Main.json')).toBe(true)
})

test('the pointer picks the chip it is on', async ($, on) => {
  const { ran } = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // Side by side: "◑ Blue 42%" is 10 cells, 2 cells of gap, then "○ GPT 4%".
  const ui = await $.ui.mount({ ...site(40), surface: 'desktop' })
  await ui.pointer({ type: 'down', x: 2, y: 0, button: 'left', key: 'prism-meters' } as any)
  expect(ran.length).toBe(0)
  await ui.pointer({ type: 'down', x: 14, y: 0, button: 'left', key: 'prism-meters' } as any)
  expect(ran.length).toBe(1)
  await ui.unmount()

  // Stacked: ChatGPT is the second line.
  const narrow = await $.ui.mount({ ...site(14), surface: 'desktop' })
  await narrow.pointer({ type: 'down', x: 1, y: 1, button: 'left', key: 'prism-meters' } as any)
  expect(ran.length).toBe(2)
})
