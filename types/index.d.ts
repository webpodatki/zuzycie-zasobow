/** Tokeny zsumowane z końców tur (główna pętla i subagenci). */
export type Totals = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  turns: number
  /** Od kiedy liczymy (ms, $.clock.now()). */
  since: number
}

export type LimitReading = { kind: string; percentUsed: number; resetsAt?: string }

/** Ostatni odczyt $.session.usage(). */
export type Snapshot = {
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: LimitReading[]
  cost?: { usd: number; hasUnknownPrice?: true }
  at: number
}

export type PlanItem = {
  content: string
  status: 'pending' | 'in_progress' | 'completed'
}

/** Postęp bieżącego (lub ostatniego) polecenia. */
export type Progress = {
  isWorking: boolean
  startedAt: number
  endedAt?: number
  /** Opis narzędzia, które właśnie działa. */
  tool?: string
  toolsDone: number
  plan: PlanItem[]
}

declare module 'claude-code' {
  interface PluginState {
    'zuzycie-zasobow': {
      totals: Shaped<Totals | null>
      snapshot: Shaped<Snapshot | null>
      progress: Shaped<Progress | null>
      tick: number
      bandHidden: boolean
      /** Rozmiar paska: 'kompaktowy' | 'normalny' | 'szeroki'. */
      density: string
      /** Wysokość paska: 'niski' (1 linia) | 'wysoki' (opis nad paskiem). */
      height: string
    }
  }
}
