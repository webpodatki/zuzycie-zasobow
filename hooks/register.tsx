import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { LimitReading, PlanItem, Progress, Snapshot, Totals } from '../types'

const PANE = 'zuzycie-zasobow'
const TITLE = 'Zużycie zasobów silnika AI'
const MENU_LABEL = 'Aktualne zużycie zasobów silnika AI'

const totals = atom({ plugin: 'zuzycie-zasobow', key: 'totals' } as const, null, {
  shape: 'totals-1',
})
const snapshot = atom({ plugin: 'zuzycie-zasobow', key: 'snapshot' } as const, null, {
  shape: 'snapshot-1',
})

const progress = atom({ plugin: 'zuzycie-zasobow', key: 'progress' } as const, null, {
  shape: 'progress-1',
})
const tick = atom({ plugin: 'zuzycie-zasobow', key: 'tick' } as const, 0)
const bandHidden = atom({ plugin: 'zuzycie-zasobow', key: 'bandHidden' } as const, false)
const density = atom({ plugin: 'zuzycie-zasobow', key: 'density' } as const, 'normalny')

/** Rozmiary paska – wybór zapamiętywany na stałe ($.store). */
type Density = 'kompaktowy' | 'normalny' | 'szeroki'
const DENSITIES: Density[] = ['kompaktowy', 'normalny', 'szeroki']
const STORE_KEY = 'rozmiar-paska'
const asDensity = (v: unknown): Density =>
  DENSITIES.includes(v as Density) ? (v as Density) : 'normalny'

const LAYOUT: Record<Density, { bar: number; gap: number; labels: Record<string, string>; ctx: string; button: string }> = {
  kompaktowy: {
    bar: 5,
    gap: 2,
    labels: { five_hour: '5 h', seven_day: 'Tydz.', seven_day_opus: 'Opus', seven_day_sonnet: 'Sonnet', spend_limit: 'Wydatki' },
    ctx: 'Kont.',
    button: '⋯',
  },
  normalny: {
    bar: 8,
    gap: 3,
    labels: { five_hour: 'Limit 5 h', seven_day: 'Limit tyg.', seven_day_opus: 'Tydz. Opus', seven_day_sonnet: 'Tydz. Sonnet', spend_limit: 'Wydatki' },
    ctx: 'Kontekst',
    button: 'Szczegóły',
  },
  szeroki: {
    bar: 10,
    gap: 4,
    labels: { five_hour: 'Limit 5 h', seven_day: 'Limit tygodniowy', seven_day_opus: 'Tydzień Opus', seven_day_sonnet: 'Tydzień Sonnet', spend_limit: 'Wydatki' },
    ctx: 'Kontekst',
    button: 'Szczegóły',
  },
}

async function setDensity($: EngineInterface, d: Density) {
  await update($, density, () => d)
  await $.store.set(STORE_KEY, d)
}

/** Wysokość paska: niski = jedna linia (opis obok paska), wysoki = opis nad paskiem. */
type Height = 'niski' | 'wysoki'
const HEIGHTS: Height[] = ['niski', 'wysoki']
const HEIGHT_KEY = 'wysokosc-paska'
const height = atom({ plugin: 'zuzycie-zasobow', key: 'height' } as const, 'niski')
const asHeight = (v: unknown): Height => (HEIGHTS.includes(v as Height) ? (v as Height) : 'niski')

async function setHeight($: EngineInterface, h: Height) {
  await update($, height, () => h)
  await $.store.set(HEIGHT_KEY, h)
}

const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
const WRAP_TOOL = 'mcp__ccd_turn__wrap_up'

/** Opis narzędzia po polsku. */
function toolLabel(tool: string): string {
  const known: Record<string, string> = {
    Bash: 'uruchamiam polecenie',
    PowerShell: 'uruchamiam polecenie',
    Read: 'czytam plik',
    Write: 'zapisuję plik',
    Edit: 'edytuję plik',
    NotebookEdit: 'edytuję notatnik',
    Grep: 'przeszukuję pliki',
    Glob: 'szukam plików',
    WebFetch: 'pobieram stronę',
    WebSearch: 'szukam w sieci',
    Agent: 'pracuje subagent',
    Skill: 'wczytuję umiejętność',
    ToolSearch: 'wczytuję narzędzia',
  }
  if (known[tool] !== undefined) return known[tool]
  if (tool.startsWith('mcp__')) {
    const name = tool.split('__').slice(2).join('__') || tool
    return `narzędzie ${name}`
  }
  return `narzędzie ${tool}`
}

/** Stosuje wywołanie listy zadań (update_plan) do zapamiętanego planu. */
function applyPlan(plan: PlanItem[], input: Record<string, unknown>): PlanItem[] {
  const items = input.items
  if (Array.isArray(items)) {
    return items
      .filter((i): i is { content: string; status: string } =>
        typeof i === 'object' && i !== null && typeof (i as { content?: unknown }).content === 'string')
      .map(i => ({
        content: i.content,
        status:
          i.status === 'completed' || i.status === 'in_progress' ? i.status : 'pending',
      }))
  }
  let next = plan.map(i => ({ ...i }))
  const set = (idx: number, status: PlanItem['status']) => {
    const item = next[idx]
    if (item !== undefined) item.status = status
  }
  if (input.advance === true) {
    const cur = next.findIndex(i => i.status === 'in_progress')
    if (cur >= 0) set(cur, 'completed')
    const nxt = next.findIndex((i, n) => n > cur && i.status === 'pending')
    if (nxt >= 0) set(nxt, 'in_progress')
  }
  if (Array.isArray(input.done)) {
    for (const n of input.done) {
      if (typeof n === 'number') set(n - 1, 'completed')
    }
  }
  if (typeof input.start === 'number' && next[input.start - 1] !== undefined) {
    next = next.map(i => (i.status === 'in_progress' ? { ...i, status: 'pending' } : i))
    set(input.start - 1, 'in_progress')
  }
  return next
}

function duration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ${s % 60} s`
  return `${Math.floor(m / 60)} godz. ${m % 60} min`
}


// ---------- formatowanie po polsku ----------

/** Twarda spacja (kod 160) – zapisana tak, by żaden edytor jej nie zamienił. */
const NBSP = String.fromCharCode(160)

const num = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)

const short = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1).replace('.', ',')} mln`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(1).replace('.', ',')} tys.`
      : String(n)

const pct = (p: number) => `${String(p).replace('.', ',')}%`

const LIMIT_NAMES: Record<string, string> = {
  five_hour: 'Limit 5-godzinny',
  seven_day: 'Limit tygodniowy (7 dni)',
  seven_day_opus: 'Limit tygodniowy – Opus',
  seven_day_sonnet: 'Limit tygodniowy – Sonnet',
  spend_limit: 'Limit wydatków (bramka)',
}

const limitName = (kind: string) => LIMIT_NAMES[kind] ?? `Limit: ${kind}`

function untilReset(iso: string | undefined, now: number): string | undefined {
  if (iso === undefined) return undefined
  const at = Date.parse(iso)
  if (Number.isNaN(at)) return undefined
  let min = Math.max(0, Math.round((at - now) / 60_000))
  if (min === 0) return 'reset za chwilę'
  const d = Math.floor(min / 1440)
  min -= d * 1440
  const h = Math.floor(min / 60)
  min -= h * 60
  const parts = [d && `${d} d`, h && `${h} godz.`, min && `${min} min`].filter(
    Boolean,
  )
  return `reset za ${parts.join(' ')}`
}

function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s temu`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min temu`
  return `${Math.round(m / 60)} godz. temu`
}

const levelColor = (p: number) =>
  p >= 90 ? 'error' : p >= 70 ? 'warning' : 'success'

/**
 * Czarno-biały pasek ze znaków: █ zajęte, ░ wolne. Oba z bloku „Block
 * Elements”, więc mają tę samą szerokość także w czcionce proporcjonalnej.
 */
const textBar = (percent: number, width: number) => {
  const v = Math.max(0, Math.min(100, percent))
  const filled = Math.round((v / 100) * width)
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}

/** Twarde spacje: krótkie etykiety nie łamią się na kilka linii. */
const nb = (s: string) => s.replace(/ /g, NBSP)

// ---------- dane ----------

async function refresh($: EngineInterface) {
  const u = await $.session.usage()
  const snap: Snapshot = {
    context: u.context,
    rateLimits: u.rateLimits,
    cost: u.cost,
    at: await $.clock.now(),
  }
  await update($, snapshot, () => snap)
}

async function openPane($: EngineInterface) {
  await refresh($)
  const r = await $.ui.open({ id: PANE, title: TITLE })
  if (!r.isPlaced) {
    $.ui.toast('Panel zużycia jest otwarty, ale to okno nie może go teraz pokazać (za wąskie lub brak powierzchni).')
  }
  return r
}

const empty = (since: number): Totals => ({
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  turns: 0,
  since,
})

// ---------- moduł ----------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const since = await $.clock.now()
    await update($, totals, t => t ?? empty(since))
    await $.command.register({
      name: 'zuzycie',
      description: MENU_LABEL,
    })
    await $.command.register({
      name: 'pasek-zuzycia',
      description: 'Pokaż lub ukryj pasek zużycia i postępu nad polem wiadomości',
    })
    await $.command.register({
      name: 'rozmiar-paska',
      description: 'Rozmiar paska zużycia: kompaktowy, normalny lub szeroki',
    })
    await $.command.register({
      name: 'wysokosc-paska',
      description: 'Wysokość paska zużycia: niski (jedna linia) lub wysoki (opis nad paskiem)',
    })
    // Zapamiętany rozmiar i wysokość paska (wspólne dla wszystkich sesji).
    const saved = asDensity(await $.store.get(STORE_KEY))
    await update($, density, () => saved)
    const savedH = asHeight(await $.store.get(HEIGHT_KEY))
    await update($, height, () => savedH)
    // Odczyt na start, żeby pasek miał dane od razu.
    void refresh($)
    // Co sekundę przerysuj licznik czasu, ale tylko gdy polecenie trwa.
    $.clock.every(1000, () => {
      void (async () => {
        const p = await read($, progress)
        if (p?.isWorking) await update($, tick, n => n + 1)
      })()
    })
    return next(e)
  })

  on('command.run', { command: 'pasek-zuzycia' }, async $ => {
    const hidden = await update($, bandHidden, v => !v)
    return { text: hidden ? 'Pasek ukryty. Wpisz /pasek-zuzycia, aby go przywrócić.' : 'Pasek widoczny.' }
  })

  on('command.run', { command: 'rozmiar-paska' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    const cur = asDensity(await read($, density))
    // Bez argumentu: przełącz na następny rozmiar.
    const d: Density = DENSITIES.includes(want as Density)
      ? (want as Density)
      : want === ''
        ? DENSITIES[(DENSITIES.indexOf(cur) + 1) % DENSITIES.length] ?? 'normalny'
        : cur
    if (want !== '' && !DENSITIES.includes(want as Density)) {
      return { text: `Nieznany rozmiar „${want}”. Wybierz: kompaktowy, normalny lub szeroki.` }
    }
    await setDensity($, d)
    return { text: `Rozmiar paska: ${d}.` }
  })

  on('command.run', { command: 'wysokosc-paska' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    const cur = asHeight(await read($, height))
    if (want !== '' && !HEIGHTS.includes(want as Height)) {
      return { text: `Nieznana wysokość „${want}”. Wybierz: niski lub wysoki.` }
    }
    // Bez argumentu: przełącz na drugą wysokość.
    const h: Height = want === '' ? (cur === 'niski' ? 'wysoki' : 'niski') : (want as Height)
    await setHeight($, h)
    return { text: `Wysokość paska: ${h}.` }
  })

  // Początek polecenia (tylko główna pętla, nie subagenci).
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      const now = await $.clock.now()
      await update($, progress, p => ({
        isWorking: true,
        startedAt: p?.isWorking ? p.startedAt : now,
        toolsDone: p?.isWorking ? p.toolsDone : 0,
        // Nowe polecenie użytkownika zaczyna od pustego planu.
        plan: e.text !== '' || p === null ? [] : p.plan,
      }))
    }
    return next(e)
  })

  // Śledzenie narzędzi i listy zadań.
  on('tool.call', async ($, e, next) => {
    const isMain = e.agentId === undefined
    const args = e as unknown as Record<string, unknown>
    if (isMain) {
      await update($, progress, p =>
        p === null
          ? p
          : {
              ...p,
              tool: e.tool === PLAN_TOOL || e.tool === WRAP_TOOL ? p.tool : toolLabel(e.tool),
              plan:
                e.tool === PLAN_TOOL
                  ? applyPlan(p.plan, args)
                  : e.tool === WRAP_TOOL
                    ? p.plan.map(i => ({ ...i, status: 'completed' as const }))
                    : p.plan,
            },
      )
    }
    const r = await next(e)
    if (isMain) {
      await update($, progress, p =>
        p === null ? p : { ...p, tool: undefined, toolsDone: p.toolsDone + 1 },
      )
    }
    return r
  })

  // Pozycja w menu kontekstowym (prawy przycisk myszy) aplikacji desktopowej.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const rest = await next(e)
    return (
      <Box flexDirection="column">
        {rest}
        <Button key="zuzycie-zasobow" onPress={() => void openPane($)}>
          {MENU_LABEL} <Text dimColor>Tokeny, kontekst, limity</Text>
        </Button>
      </Box>
    )
  })

  // To samo z każdej powierzchni: /zuzycie
  on('command.run', { command: 'zuzycie' }, async $ => {
    const r = await openPane($)
    return {
      text: r.isPlaced
        ? 'Otwarto panel „Zużycie zasobów silnika AI”.'
        : 'Panel otwarty, ale nie da się go teraz pokazać w tym oknie.',
    }
  })

  // Sumowanie tokenów na końcu każdej tury.
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      const end = await $.clock.now()
      await update($, progress, p =>
        p === null ? p : { ...p, isWorking: false, endedAt: end, tool: undefined },
      )
    }
    const u = e.usage
    if (u !== undefined) {
      const since = await $.clock.now()
      await update($, totals, t => {
        const base = t ?? empty(since)
        return {
          ...base,
          input: base.input + u.input_tokens,
          output: base.output + u.output_tokens,
          cacheRead: base.cacheRead + u.cache_read_input_tokens,
          cacheWrite: base.cacheWrite + u.cache_creation_input_tokens,
          turns: base.turns + (e.agentId === undefined ? 1 : 0),
        }
      })
    }
    return r
  })

  // Silnik zgłasza zmianę kontekstu / limitów / kosztu – odświeżamy panel.
  on('session.measure', async ($, e, next) => {
    const r = await next(e)
    const at = await $.clock.now()
    await update($, snapshot, () => ({
      context: e.context,
      rateLimits: e.rateLimits,
      cost: e.cost,
      at,
    }))
    return r
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const t = await read($, totals)
    const s = await read($, snapshot)
    const dens = asDensity(await read($, density))
    const hgt = asHeight(await read($, height))
    const now = await $.clock.now()
    const cols = Math.max(20, Math.min(40, (e.viewport?.columns ?? 60) - 20))

    const Bar = ({ percent }: { percent: number }) => {
      const p = Math.max(0, Math.min(100, percent))
      const filled = Math.round((p / 100) * cols)
      return (
        <Box flexDirection="row" width={cols}>
          {filled > 0 && (
            <Box width={filled} backgroundColor={levelColor(percent)}>
              <Text> </Text>
            </Box>
          )}
          {cols - filled > 0 && (
            <Box width={cols - filled} backgroundColor="subtle">
              <Text> </Text>
            </Box>
          )}
        </Box>
      )
    }

    const Row = ({ label, value }: { label: string; value: string }) => (
      <Box flexDirection="row">
        <Box width={26}>
          <Text dimColor>{label}</Text>
        </Box>
        <Text>{value}</Text>
      </Box>
    )

    const ctx = s?.context
    const limits: LimitReading[] = s?.rateLimits ?? []
    const inputAll = t ? t.input + t.cacheRead + t.cacheWrite : 0

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text bold>Tokeny w tej sesji</Text>
          {t === null || t.turns === 0 ? (
            <Text dimColor>Brak zakończonych tur od włączenia moda.</Text>
          ) : (
            <Box flexDirection="column">
              <Row label="Wejściowe (łącznie)" value={`${num(inputAll)}`} />
              <Row label="  · bez cache" value={num(t.input)} />
              <Row label="  · odczyt z cache" value={num(t.cacheRead)} />
              <Row label="  · zapis do cache" value={num(t.cacheWrite)} />
              <Row label="Wyjściowe" value={num(t.output)} />
              <Row label="Liczba tur" value={String(t.turns)} />
              <Text dimColor>Liczone od {ago(now - t.since)} (od włączenia moda), z subagentami.</Text>
            </Box>
          )}
        </Box>

        <Box flexDirection="column">
          <Text bold>Okno kontekstu</Text>
          {ctx === undefined ? (
            <Text dimColor>Brak odczytu.</Text>
          ) : ctx.tokens === undefined || ctx.percent === undefined ? (
            <Text dimColor>
              Okno: {short(ctx.window)} tokenów. Zajętość pojawi się po pierwszej odpowiedzi modelu.
            </Text>
          ) : (
            <Box flexDirection="column">
              <Box flexDirection="row" gap={1}>
                <Bar percent={ctx.percent} />
                <Text bold color={levelColor(ctx.percent)}>{pct(ctx.percent)}</Text>
              </Box>
              <Text>
                {num(ctx.tokens)} z {num(ctx.window)} tokenów · wolne {num(Math.max(0, ctx.window - ctx.tokens))}
              </Text>
            </Box>
          )}
        </Box>

        <Box flexDirection="column">
          <Text bold>Limity użycia</Text>
          {limits.length === 0 ? (
            <Text dimColor>
              Niedostępne – brak odczytu limitów (np. konto rozliczane przez API, a nie subskrypcję, lub brak jeszcze odpowiedzi).
            </Text>
          ) : (
            limits.map(l => (
              <Box flexDirection="column">
                <Text>{limitName(l.kind)}</Text>
                <Box flexDirection="row" gap={1}>
                  <Bar percent={l.percentUsed} />
                  <Text bold color={levelColor(l.percentUsed)}>{pct(l.percentUsed)}</Text>
                  {untilReset(l.resetsAt, now) !== undefined && (
                    <Text dimColor>{untilReset(l.resetsAt, now)}</Text>
                  )}
                </Box>
              </Box>
            ))
          )}
        </Box>

        {s?.cost !== undefined && (
          <Box flexDirection="column">
            <Text bold>Koszt (szacunek)</Text>
            <Text>
              ~{s.cost.usd.toFixed(2).replace('.', ',')} USD
              {s.cost.hasUnknownPrice ? ' (część modeli bez znanej ceny)' : ''}
            </Text>
            <Text dimColor>Szacunek po cenach katalogowych, nie faktura. W ramach subskrypcji nie jest naliczany.</Text>
          </Box>
        )}

        <Box flexDirection="column">
          <Text bold>Rozmiar paska nad polem wiadomości</Text>
          <Box flexDirection="row" gap={1}>
            {DENSITIES.map(d => (
              <Button key={`rozmiar-${d}`} onPress={() => void setDensity($, d)}>
                {dens === d ? `● ${d}` : d}
              </Button>
            ))}
          </Box>
          <Text dimColor>Można też wpisać /rozmiar-paska.</Text>
        </Box>

        <Box flexDirection="column">
          <Text bold>Wysokość paska</Text>
          <Box flexDirection="row" gap={1}>
            {HEIGHTS.map(h => (
              <Button key={`wysokosc-${h}`} onPress={() => void setHeight($, h)}>
                {hgt === h ? `● ${h}` : h}
              </Button>
            ))}
          </Box>
          <Text dimColor>Niski: jedna linia, opis obok paska. Wysoki: opis nad paskiem. Można też wpisać /wysokosc-paska.</Text>
          <Text dimColor>Rozmiar i wysokość są zapamiętywane we wszystkich sesjach.</Text>
        </Box>

        <Box flexDirection="row" gap={2}>
          <Button key="odswiez" onPress={() => void refresh($)}>Odśwież</Button>
          {s !== null && <Text dimColor>Odczyt: {ago(now - s.at)}</Text>}
        </Box>
      </Box>
    )
  })

  // Pasek nad polem wiadomości: zużycie zasobów + postęp polecenia.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, bandHidden))) return next(e)

    const { Box, Text, Button } = $.ui.resolve(e)
    const s = await read($, snapshot)
    const p = await read($, progress)
    await read($, tick) // przerysowanie co sekundę w trakcie pracy
    const now = await $.clock.now()
    const L = LAYOUT[asDensity(await read($, density))]
    const low = asHeight(await read($, height)) === 'niski'
    const wide = e.props.bodyColumns >= 110
    const barW = e.props.bodyColumns >= 90 ? L.bar : Math.min(L.bar, 6)

    const Mini = ({ percent }: { percent: number }) => (
      <Text bold={percent >= 90}>{textBar(percent, barW)}</Text>
    )
    const ProgBar = ({ percent }: { percent: number }) => (
      <Text>{textBar(percent, barW)}</Text>
    )

    // Jedna kategoria. Wysoki: opis nad paskiem. Niski: opis, pasek i procent w jednej linii.
    const Cell = ({ label, percent }: { label: string; percent: number }) => (
      <Box flexDirection={low ? 'row' : 'column'} gap={low ? 1 : 0} flexShrink={0}>
        <Text dimColor>{nb(label)}</Text>
        <Box flexDirection="row" gap={1}>
          <Mini percent={percent} />
          <Text bold={percent >= 90}>{pct(percent)}</Text>
        </Box>
      </Box>
    )

    // --- zasoby ---
    const limits = s?.rateLimits ?? []
    const ctxPct = s?.context.percent
    const resources = (
      <Box flexDirection="row" columnGap={L.gap} flexShrink={0}>
        {limits.length === 0 && (
          <Box flexDirection={low ? 'row' : 'column'} gap={low ? 1 : 0} flexShrink={0}>
            <Text dimColor>Limity</Text>
            <Text dimColor>{nb('brak danych')}</Text>
          </Box>
        )}
        {limits.map(l => (
          <Cell label={L.labels[l.kind] ?? l.kind} percent={l.percentUsed} />
        ))}
        {ctxPct !== undefined && <Cell label={L.ctx} percent={ctxPct} />}
      </Box>
    )

    // --- postęp: opis nad paskiem ---
    let label: string
    let bar
    if (p === null) {
      label = 'Postęp'
      bar = <Text dimColor>brak polecenia w toku</Text>
    } else if (!p.isWorking) {
      label = `Postęp · gotowe w ${duration((p.endedAt ?? now) - p.startedAt)} · ${p.toolsDone} wywołań narzędzi`
      bar = (
        <Box flexDirection="row" gap={1}>
          <ProgBar percent={100} />
          <Text>100%</Text>
        </Box>
      )
    } else {
      const total = p.plan.length
      const done = p.plan.filter(i => i.status === 'completed').length
      const cur = p.plan.find(i => i.status === 'in_progress')
      const curNo = cur ? p.plan.indexOf(cur) + 1 : Math.min(total, done + 1)
      const parts = [
        total > 0 ? `Krok ${curNo}/${total}${cur ? `: ${cur.content}` : ''}` : 'Postęp · pracuję',
        duration(now - p.startedAt),
        p.tool ? `${p.tool}…` : undefined,
      ].filter(Boolean)
      label = parts.join(' · ')
      bar =
        total > 0 ? (
          <Box flexDirection="row" gap={1}>
            <ProgBar percent={(done / total) * 100} />
            <Text>{Math.round((done / total) * 100)}%</Text>
          </Box>
        ) : (
          <Text dimColor>w toku…</Text>
        )
    }
    // Niski: najpierw pasek, potem opis (ucinany wielokropkiem), wszystko w jednej linii.
    const work = low ? (
      <Box flexDirection="row" gap={1} flexGrow={1} minWidth={0}>
        <Box flexShrink={0}>{bar}</Box>
        <Text dimColor wrap="truncate-end">{label}</Text>
      </Box>
    ) : (
      <Box flexDirection="column" flexGrow={1} minWidth={0}>
        <Text dimColor wrap="truncate-end">{label}</Text>
        {bar}
      </Box>
    )

    return (
      <Box flexDirection={wide ? 'row' : 'column'} columnGap={L.gap} rowGap={low ? 0 : 1}>
        {resources}
        <Box flexDirection="row" gap={L.gap - 1} flexGrow={1}>
          {work}
          <Button key="szczegoly" onPress={() => void openPane($)}>{L.button}</Button>
        </Box>
      </Box>
    )
  })
}
