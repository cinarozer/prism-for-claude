export type Window = { name: string; used: number; resetsAt: number | null }

export type Meter = {
  id: string
  name: string
  color: string
  windows: Window[]
  at: number | null
}

export type View = { meters: Meter[]; now: number }

declare module 'claude-code' {
  interface PluginState {
    'prism-meters': { view: View | null; hover: string | null }
  }
}
