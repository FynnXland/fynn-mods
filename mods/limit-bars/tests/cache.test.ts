import type { CommandSource, On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'
import { MIN, cacheState, emptyMem, inputCost, observeStep, textBar, parseTokens, pingMissed, priceFor, readCost, rewriteCost, ringFor, terminalBlock } from '../hooks/cache.js'
import { RING_H, RING_SEGMENTS, ringFilled } from '../hooks/ring.js'
import { desktopSvg } from '../hooks/svg.js'
import { cleanKeep } from '../hooks/register.js'
import { layoutTerminal, shownWindows } from '../hooks/view.js'
import { cliAnswer } from './cli.js'
import type { Cli } from './cli.js'

const NOW = new Date(2026, 9, 5, 10, 0, 0).getTime()
const props = (bodyColumns: number) =>
  ({ hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns, scroll: { offset: 0, bodyRows: 10 }, view: {} }) as const
const band = (surface: 'terminal' | 'desktop', bodyColumns = 120) =>
  ({ plugin: 'limit-bars', component: 'AbovePrompt', requestId: 'above-prompt', props: props(bodyColumns), surface }) as const
const usage = (read: number, written: number, model = 'claude-opus-5-5') => ({ input_tokens: 2, output_tokens: 10, cache_read_input_tokens: read, cache_creation_input_tokens: written, model })
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9

// Die bisherigen Tests prüfen die deutschen Texte (Fynns Einstellung); Englisch: tests/i18n.test.ts
const DE = { options: { language: 'de' } } as const

// ---------- reine Logik ----------

test('Zustand: unbekannt, warm, gelb (letzte 5 min bzw. letzte Minute), kalt, warmgehalten', async () => {
  expect(cacheState(0, 60, NOW, false).kind).toBe('unknown')
  expect(cacheState(NOW - 10 * MIN, 60, NOW, false)).toEqual({ kind: 'warm', left: 50 * MIN })
  expect(cacheState(NOW - 56 * MIN, 60, NOW, false).kind).toBe('cooling')
  expect(cacheState(NOW - 3 * MIN, 5, NOW, false).kind).toBe('warm')
  expect(cacheState(NOW - 4.5 * MIN, 5, NOW, false).kind).toBe('cooling')
  expect(cacheState(NOW - 61 * MIN, 60, NOW, false)).toEqual({ kind: 'cold', left: -MIN })
  expect(cacheState(NOW - 56 * MIN, 60, NOW, true).kind).toBe('kept')
  // Warmhalten rettet keinen schon kalten Cache
  expect(cacheState(NOW - 61 * MIN, 60, NOW, true).kind).toBe('cold')
})

test('TTL-Messung: Treffer nach 6 min → 60, Neuschreiben nach 10 min → 5, nach Kompaktierung nichts', async () => {
  const base = { ...emptyMem(), lastActivity: NOW, ctx: 300000, ttl: 5 as const, ttlSource: 'Standard' as const }
  const hit = observeStep(base, usage(300000, 2000), NOW + 6 * MIN, false)
  expect(hit.mem.ttl).toBe(60)
  expect(hit.mem.ttlSource).toBe('gemessen')
  expect(hit.coldWritten).toBe(0)
  const start60 = { ...base, ttl: 60 as const }
  const miss = observeStep(start60, usage(20000, 280000), NOW + 10 * MIN, false)
  expect(miss.mem.ttl).toBe(5)
  expect(miss.coldWritten).toBe(280000)
  // Nach /compact schreibt die erste Anfrage den kürzeren Kontext neu: erwartet
  const compacted = observeStep(start60, usage(20000, 80000), NOW + 10 * MIN, true)
  expect(compacted.mem.ttl).toBe(60)
  expect(compacted.coldWritten).toBe(0)
  // Neuschreiben nach mehr als 60 min ist ein kalter Neustart, sagt aber nichts über die TTL
  const late = observeStep(start60, usage(20000, 280000), NOW + 70 * MIN, false)
  expect(late.mem.ttl).toBe(60)
  expect(late.coldWritten).toBe(280000)
  expect(late.mem.lastActivity).toBe(NOW + 70 * MIN)
  expect(late.mem.ctx).toBe(300002)
})

test('Kosten je Modell und TTL: Opus 5.5 400k neu = 3,20 $ (1 h) bzw. 2,00 $ (5 min), Lesen 0,08 $', async () => {
  expect(near(rewriteCost(400000, 'claude-opus-5-5', 60), 3.2)).toBe(true)
  expect(near(rewriteCost(400000, 'claude-opus-5-5', 5), 2)).toBe(true)
  expect(near(readCost(400000, 'claude-opus-5-5'), 0.08)).toBe(true)
  expect(near(rewriteCost(100000, 'claude-sonnet-5-5', 60), 0.4)).toBe(true)
  expect(priceFor('claude-haiku-4-5-20251001').id).toBe('haiku-4-5')
  expect(priceFor('opus[1m]').id).toBe('opus-5-5')
  expect(priceFor('claude-opus-5').id).toBe('opus-5')
  expect(parseTokens('150k')).toBe(150000)
  expect(parseTokens('1,5m')).toBe(1500000)
  expect(parseTokens('abc')).toBe(null)
})

test('Ring: gefüllte Segmente, Farben, Svg-Maße ≤ 56', async () => {
  expect(RING_SEGMENTS).toBe(28)
  expect(ringFilled(0)).toBe(0)
  expect(ringFilled(0.001)).toBe(1)
  expect(ringFilled(1)).toBe(28)
  expect(ringFilled(42 / 60)).toBe(20)
  const warm = ringFor(cacheState(NOW - 18 * MIN, 60, NOW, false), 60, 412000, true, 'de')
  expect(near(warm.fill, 42 / 60)).toBe(true)
  expect(warm.main).toBe('42m')
  expect(warm.sub).toBe('412k')
  expect(warm.alt).toBe('Cache warm, noch 42 min, Kontext 412k Tokens')
  const coldBig = ringFor(cacheState(NOW - 70 * MIN, 60, NOW, false), 60, 412000, true, 'de')
  expect(coldBig.fill).toBe(1)
  expect(coldBig.color).toBe('#C9594B')
  const coldSmall = ringFor(cacheState(NOW - 70 * MIN, 60, NOW, false), 60, 38000, false, 'de')
  expect(coldSmall.fill).toBe(0)
  expect(coldSmall.main).toBe('kalt')
  const pic = desktopSvg([], warm)
  expect(pic.height).toBe(RING_H)
  expect(pic.height <= 56).toBe(true)
  expect((pic.source.match(/<path /g) ?? []).length).toBe(28)
  expect((pic.source.match(/stroke="#6CC070"/g) ?? []).length).toBe(20)
})

test('Terminal-Block und Kürzung: der Block fällt als erste Stufe weg', async () => {
  expect(terminalBlock(cacheState(0, 60, NOW, false), false, 'de')).toBe(null)
  expect(terminalBlock(cacheState(NOW - 18 * MIN, 60, NOW, false), false, 'de')?.text).toBe('◔ 42m')
  expect(terminalBlock(cacheState(NOW - 70 * MIN, 60, NOW, false), true, 'de')).toEqual({ text: '○ kalt', color: '#C9594B' })
  const one = shownWindows([{ kind: 'five_hour', percentUsed: 30 }], NOW, { resetStyle: 'mixed', highlightAt: 90, onlyFiveHour: false, lang: 'de' })
  // Breit genug: Balken und Block
  expect(layoutTerminal(one, 120, '◔ 42m')?.extra).toBe('◔ 42m')
  // Ohne Fenster steht der Block allein
  expect(layoutTerminal([], 120, '◔ 42m')).toEqual({ blocks: [], width: 6, extra: '◔ 42m' })
  const two = shownWindows(
    [
      { kind: 'five_hour', percentUsed: 71, resetsAt: NOW + 134 * MIN },
      { kind: 'seven_day', percentUsed: 18, resetsAt: NOW + 3 * 1440 * MIN },
    ],
    NOW,
    { resetStyle: 'mixed', highlightAt: 90, onlyFiveHour: false, lang: 'de' },
  )
  // Beide Balken füllen die 44 Spalten: der Block weicht, die Balken bleiben in Langform
  const lay = layoutTerminal(two, 120, '◔ 42m')
  expect(lay?.extra).toBeUndefined()
  expect(lay?.blocks.length).toBe(2)
  expect(lay?.blocks[0]?.rest).toBe(' · in 2 h 14 min')
})

test('Ping schreibt statt zu lesen → verfehlt', async () => {
  expect(pingMissed(usage(400000, 300))).toBe(false)
  expect(pingMissed(usage(1000, 380000))).toBe(true)
})

// ---------- Hooks mit Stubs ----------

type U = ReturnType<typeof usage>
// Ausbau 0.14.0: sidekick als Nachbar. `level` = sidekick.status.level (undefined = kein Wert), `listed` = /sidekick in der Befehlsliste
type Side = { level?: 'off' | 'cache' | 'guide'; listed?: boolean; denyState?: boolean; denyList?: boolean; source?: string; handoff?: boolean | 'other' }
function world(on: On, o: { saved?: Map<string, unknown>; id?: string; inner?: string; clearFails?: boolean; submitFails?: boolean; settingsGetFails?: boolean; side?: Side } = {}) {
  const seen = { cols: -1 }
  const clock = mock.clock(on, { now: NOW })
  const saved = o.saved ?? new Map<string, unknown>()
  const cli: Cli = { writes: [], fail: '' }
  on('process.run', ($: unknown, e: any) => cliAnswer(e, cli) ?? { deny: 'kein Prozess im Test' })
  const toasts: string[] = []
  const asks: string[] = []
  let answer: string | null = 'Trotzdem senden'
  const sent: string[] = []
  const compacts: number[] = []
  const commands: string[] = []
  let forkUsage: U | null = usage(400000, 0)
  let forkValue: unknown = null // überschreibt die Antwort von model.fork
  let forks = 0
  let id = o.id ?? 'sess-1'
  let ctxTokens: number | undefined = undefined
  on('session.id', () => ({ value: id }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { tokens: ctxTokens, window: 1000000 }, rateLimits: [], cost: { usd: 1.5 } } }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('store.get', ($, e) => (o.settingsGetFails && e.key === 'settings' ? { deny: 'kaputt' } : { value: saved.get(e.key) }))
  on('store.set', ($, e) => {
    saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...saved.keys()] }))
  on('store.delete', ($, e) => {
    saved.delete(e.key)
    return { value: undefined }
  })
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  const registered: string[] = []
  on('command.register', (_$, e) => {
    registered.push(e.name)
    return { value: { command: e.name } }
  })
  const side = { ...(o.side ?? {}), stateReads: 0 }
  on('command.list', () =>
    side.denyList
      ? ({ deny: 'nein' } as never)
      : {
          value: [
            { name: 'limit-bars:cache', description: 'Cache', source: 'plugin' as const, plugin: 'limit-bars@fynn-mods' },
            ...(side.handoff === 'other' ? [{ name: 'handoff', description: 'fremd', source: 'plugin' as const, plugin: 'anderer-mod@fynn-mods' }] : []),
            ...(side.handoff === true ? [{ name: 'handoff', description: 'Übergabe', source: 'plugin' as const, plugin: 'sidekick@fynn-mods' }] : []),
            ...(side.listed ? [{ name: 'sidekick', description: 'sidekick', source: (side.source ?? 'plugin') as CommandSource, plugin: 'sidekick' }] : []),
          ],
        },
  )
  on('state.get', ($, e) => {
    const x = e as unknown as { plugin: string; key: string }
    if (x.plugin !== 'sidekick' || x.key !== 'status') return { value: { value: undefined, version: 0 } } as never
    side.stateReads++
    if (side.denyState) return { deny: 'nein' } as never
    return { value: { value: side.level === undefined ? undefined : { level: side.level, busy: false }, version: 1 } } as never
  })
  on('command.run', ($, e) => {
    commands.push(e.command)
    // Ein werfender Stub wird übersprungen (docs/raw/en/test.md:182); ohne weitere Antwort scheitert der Aufruf
    if (o.clearFails && e.command === 'clear') throw new Error('nicht jetzt')
    return { text: '' }
  })
  on('tool.call', ($, e) => {
    if (e.tool !== 'AskUserQuestion') return { result: '' }
    const q = (e as { questions: { question: string }[] }).questions[0]!.question
    asks.push(q)
    if (answer === null) return { deny: 'Dialog geschlossen' }
    return { result: { answers: { [q]: answer } } }
  })
  on('prompt.submit', ($, e) => {
    // Ein werfender Stub wird übersprungen; ohne weitere Antwort scheitert der Aufruf
    if (o.submitFails && e.origin.kind === 'plugin') throw new Error('nicht jetzt')
    sent.push(e.text)
    return { text: e.text }
  })
  on('session.compact', () => {
    compacts.push(1)
    return { messages: [{ role: 'user', text: 'Zusammenfassung', toolUses: [] }] }
  })
  on('model.fork', () => {
    forks += 1
    if (forkValue === 'deny') return { deny: 'kein Kontingent' }
    if (forkValue) return { value: forkValue } as never
    return { value: forkUsage ? { isAnswered: true, text: 'ok', usage: forkUsage } : { isAnswered: false, reason: 'nothing-to-fork' } } as never
  })
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', ($, e) => {
    seen.cols = 'bodyColumns' in e.props ? e.props.bodyColumns : -1
    return o.inner ? { type: 'Text', props: {}, children: [o.inner] } : { type: 'engine', ref: 0 }
  })
  let next: U = usage(0, 0)
  let turn = 0
  on('turn.step', async function* (_$, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: next }
  })
  async function step($: Engine, u: U, agentId?: string, complete = true) {
    next = u
    turn += 1
    const s = $.turn.step({ turnId: `t${turn}`, index: 0, model: u.model, messageCount: 3, ...(agentId ? { agentId } : {}) })
    let r = await s.next()
    while (r.done !== true) r = await s.next()
    // Turn-Ende der Hauptschleife (sonst gilt der Turn als laufend: kein Ping, kein /compact)
    if (!agentId && complete) await $.turn.complete({ turnId: `t${turn}`, answer: '', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    return `t${turn}`
  }
  return {
    clock,
    seen,
    saved,
    cli,
    toasts,
    asks,
    sent,
    compacts,
    commands,
    registered,
    step,
    get forks() {
      return forks
    },
    setAnswer: (a: string | null) => (answer = a),
    setForkUsage: (u: U | null) => (forkUsage = u),
    setForkValue: (v: unknown) => (forkValue = v),
    setId: (v: string) => (id = v),
    setCtx: (n: number | undefined) => (ctxTokens = n),
    side,
  }
}

const ringAlt = async (ui: { find: (q: { type: string }) => Promise<{ props: { alt?: unknown } } | undefined> }) => String((await ui.find({ type: 'Svg' }))?.props.alt)
const userPrompt = (text: string) => ({ text, wait: false, origin: { kind: 'composer' as const } })

test('turn.step: Hauptschleife zählt, Subagent wird ignoriert; Ring ohne Limits zeigt Restzeit und Kontext', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(300000, 5000), 'agent-7')
  const ui = await $.ui.mount(band('desktop'))
  expect(await ringAlt(ui)).toContain('Cache noch unbekannt')
  await w.step($, usage(300000, 5000))
  await ui.redraw()
  expect(await ringAlt(ui)).toContain('Cache warm, noch 60 min, Kontext 305k Tokens')
  expect(await ringAlt(ui)).toContain('5-Stunden-Limit noch unbekannt')
})

test('Restzeit läuft mit der Uhr ohne Turn weiter (Takt), wird gelb und kalt', { ...DE, timeoutMs: 30_000 }, async ($, on) => {
  const w = world(on)
  await w.step($, usage(300000, 5000))
  const ui = await $.ui.mount(band('desktop'))
  await w.clock.advance(20 * MIN)
  expect(await ringAlt(ui)).toContain('noch 40 min')
  await w.clock.advance(36 * MIN)
  expect(await ringAlt(ui)).toContain('Cache kühlt ab, noch 4 min')
  await w.clock.advance(5 * MIN)
  expect(await ringAlt(ui)).toContain('Cache kalt')
  await ui.unmount()
})

// Lange simulierte Zeit: unter Last knapp am 5-s-Standard des Test-Kits (Review Variante B, S2)
test('Vorwarnung: großer Chat in der gelben Phase → ein Hinweis mit /keepwarm, ohne /handoff, nur einmal', { ...DE, timeoutMs: 30_000 }, async ($, on) => {
  const w = world(on)
  await w.step($, usage(300000, 5000))
  const ui = await $.ui.mount(band('desktop'))
  await w.clock.advance(56 * MIN)
  await w.clock.advance(30000)
  const hints = w.toasts.filter((t) => t.startsWith('Cache läuft in'))
  expect(hints.length).toBe(1)
  expect(hints[0]).not.toContain('/handoff')
  expect(hints[0]).toContain('/keepwarm')
  await ui.unmount()
})

// Ausbau 0.15.0: Schlägt sidekick selbst vor, kommt kein Toast von limit-bars
for (const level of ['cache', 'guide'] as const)
  test(`0.15.0 Vorwarnung mit sidekick (Stufe ${level}, /sidekick geladen): kein Toast von limit-bars`, { ...DE, timeoutMs: 30_000 }, async ($, on) => {
    const w = world(on, { side: { level, listed: true } })
    await w.step($, usage(300000, 5000))
    const ui = await $.ui.mount(band('desktop'))
    await w.clock.advance(56 * MIN)
    await w.clock.advance(30000)
    expect(w.toasts.filter((t) => t.startsWith('Cache läuft in')).length).toBe(0)
    expect(w.side.stateReads).toBeGreaterThan(0)
    await ui.unmount()
  })

test('0.15.0 Vorwarnung: sidekick-Stufe off oder Lesefehler → Toast wie ohne sidekick, nur einmal', { ...DE, timeoutMs: 30_000 }, async ($, on) => {
  const w = world(on, { side: { level: 'guide', listed: true, denyState: true } })
  await w.step($, usage(300000, 5000))
  const ui = await $.ui.mount(band('desktop'))
  await w.clock.advance(56 * MIN)
  await w.clock.advance(30000)
  const hints = w.toasts.filter((t) => t.startsWith('Cache läuft in'))
  expect(hints.length).toBe(1)
  expect(hints[0]).not.toContain('/handoff')
  await ui.unmount()
})

test('0.15.0 Vorwarnung (en): Toast ohne /handoff, mit /keepwarm', { options: { language: 'en' }, timeoutMs: 30_000 }, async ($, on) => {
  const w = world(on)
  await w.step($, usage(300000, 5000))
  const ui = await $.ui.mount(band('desktop'))
  await w.clock.advance(56 * MIN)
  await w.clock.advance(30000)
  const hints = w.toasts.filter((t) => t.startsWith('Cache expires in'))
  expect(hints.length).toBe(1)
  expect(hints[0]).toContain('/keepwarm')
  expect(hints[0]).not.toContain('/handoff')
  await ui.unmount()
})

test('0.15.0 kein Befehl handoff registriert; die alten Übergaben im Store werden beim Start gelöscht', DE, async ($, on) => {
  const saved = new Map<string, unknown>([['handoffs', [{ at: NOW, session: 'alt', text: 'x'.repeat(300) }]]])
  const w = world(on, { saved })
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ cwd: '/work', surface: 'desktop', isInteractive: true })
  await w.clock.settle()
  expect(w.registered).toEqual(['cache', 'keepwarm', 'disk', 'bars'])
  expect(saved.has('handoffs')).toBe(false)
})

test('Persistenz: Stand in $.store, nach Neustart lädt session.start ihn; alte Einträge (> 7 Tage) werden aufgeräumt', DE, async ($, on) => {
  const saved = new Map<string, unknown>([
    ['cache:sess-1', { lastActivity: NOW - 10 * MIN, ttl: 60, ttlSource: 'gemessen', ctx: 412000, model: 'claude-opus-5-5', savedAt: NOW - 10 * MIN }],
    ['cache:alt', { lastActivity: NOW - 8 * 1440 * MIN, ttl: 60, ttlSource: 'Standard', ctx: 1000, model: '', savedAt: NOW - 8 * 1440 * MIN }],
  ])
  const w = world(on, { saved })
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ cwd: '/work', surface: 'desktop', isInteractive: true })
  await w.clock.settle()
  const ui = await $.ui.mount(band('desktop'))
  expect(await ringAlt(ui)).toContain('Cache warm, noch 50 min, Kontext 412k Tokens')
  expect(saved.has('cache:alt')).toBe(false)
  // Neue Anfrage speichert
  await w.step($, usage(412000, 1000))
  expect((saved.get('cache:sess-1') as { lastActivity: number }).lastActivity).toBe(NOW)
})

test('0.11.0 /keepwarm übersteht einen Reload: Stand in $.store, session.start nimmt ihn wieder auf', DE, async ($, on) => {
  // Nach `/… language` lädt die Engine limit-bars neu; die neue Instanz sieht nur noch $.store (SPEC Nachtrag 0.11.0)
  const saved = new Map<string, unknown>([
    ['cache:sess-1', { lastActivity: NOW - 10 * MIN, ttl: 60, ttlSource: 'gemessen', ctx: 412000, model: 'claude-opus-5-5', savedAt: NOW - 10 * MIN }],
    ['keep:sess-1', { until: NOW + 90 * MIN, pings: 2, usd: 0.16 }],
    ['keep:alt', { until: NOW - MIN, pings: 1, usd: 0.08 }],
    ['keep:kaputt', { until: 'morgen' }],
  ])
  const w = world(on, { saved })
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ cwd: '/work', surface: 'desktop', isInteractive: true })
  await w.clock.settle()
  // Abgelaufene und ungültige Stände räumt der Start auf, der eigene bleibt
  expect(saved.has('keep:alt')).toBe(false)
  expect(saved.has('keep:kaputt')).toBe(false)
  expect((await $.command.run({ command: 'cache', args: '' } as never)).text).toContain('| **Warmhalten** | an bis 11:30 · 2 Ping(s)')
  // Der Takt läuft wieder: kurz vor Ablauf (8 min vor 60 min) pingt er
  await w.clock.advance(43 * MIN)
  expect(w.forks).toBe(1)
  expect((saved.get('keep:sess-1') as { pings: number }).pings).toBe(3)
  // Aus: Eintrag weg
  expect((await $.command.run({ command: 'keepwarm', args: 'off' } as never)).text).toBe('Warmhalten aus.')
  expect(saved.has('keep:sess-1')).toBe(false)
})

test('0.11.0 /keepwarm speichert seinen Stand; abgelaufen wird er nach einem Reload nicht wieder aufgenommen', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  await $.command.run({ command: 'keepwarm', args: '1' } as never)
  expect(w.saved.get('keep:sess-1')).toEqual({ until: NOW + 60 * MIN, pings: 0, usd: 0 })
  expect(cleanKeep(w.saved.get('keep:sess-1'), NOW + 61 * MIN)).toBeNull()
  expect(cleanKeep({ until: NOW + 5 * 60 * MIN, pings: 0, usd: 0 }, NOW)).toBeNull() // länger als 4 h: ungültig
  expect(cleanKeep({ until: NOW + MIN, pings: 1, usd: 0.1 }, NOW)).toEqual({ until: NOW + MIN, pings: 1, usd: 0.1 })
})

test('0.11.0 /keepwarm beim Chatwechsel: Eintrag des alten Chats weg, kein Ping im neuen Chat (Review S2)', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  await $.command.run({ command: 'keepwarm', args: '2' } as never)
  expect(w.saved.has('keep:sess-1')).toBe(true)
  w.setId('sess-2')
  await w.step($, usage(0, 20000))
  expect(w.saved.has('keep:sess-1')).toBe(false)
  expect(w.saved.has('keep:sess-2')).toBe(false)
  expect(w.toasts.some((t) => t.startsWith('Warmhalten aus (neuer Chat'))).toBe(true)
  await w.clock.advance(120 * MIN)
  expect(w.forks).toBe(0)
})

test('Neuer Chat (/clear → neue Session-ID): Ring wieder unbekannt', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(300000, 5000))
  const ui = await $.ui.mount(band('desktop'))
  expect(await ringAlt(ui)).toContain('Cache warm')
  w.setId('sess-2')
  await w.clock.advance(10000)
  expect(await ringAlt(ui)).toContain('Cache noch unbekannt')
  await ui.unmount()
})

test('Warnung vor kaltem Senden: alle drei Antworten', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  // Trotzdem senden
  w.setAnswer('Trotzdem senden')
  expect(await $.prompt.submit(userPrompt('weiter bitte'))).toMatchObject({ text: 'weiter bitte' })
  expect(w.asks.length).toBe(1)
  expect(w.asks[0]).toContain('seit 15 min kalt')
  expect(w.asks[0]).toContain('405k Tokens neu')
  expect(w.asks[0]).toContain('≈ 3,24 $')
  // Erst komprimieren
  w.setAnswer('Erst komprimieren')
  // außerhalb des Hooks: zurückhalten, komprimieren, dann selbst senden
  expect((await $.prompt.submit(userPrompt('zwei'))).drop).toContain('nach dem Komprimieren')
  await w.clock.advance(1000)
  // Ohne Kern fehlen im Test-Kit die messages der Kompaktierung (es meldet das beim Weiterreichen): der Versuch zählt,
  // danach geht die Nachricht trotzdem raus (fail-open)
  expect(w.compacts.length >= 1 || w.toasts.some((t) => t.startsWith('Komprimieren ging nicht (test:'))).toBe(true)
  expect(w.sent).toEqual(['weiter bitte', 'zwei'])
  // Abbrechen
  w.setAnswer('Abbrechen')
  const r = await $.prompt.submit(userPrompt('drei'))
  expect(r.drop).toContain('abgebrochen')
  expect(w.sent).toEqual(['weiter bitte', 'zwei'])
  expect(w.toasts.some((t) => t.startsWith('Nicht gesendet.'))).toBe(true)
  expect(w.toasts.some((t) => t.includes('/handoff'))).toBe(false)
})

for (const [name, handoff, expected] of [
  ['mit sidekicks /handoff', true, true],
  ['ohne sidekick', undefined, false],
  ['/handoff eines anderen Plugins', 'other', false],
] as const)
  test(`0.15.0 Abbrechen der Kalt-Warnung ${name}: /handoff ${expected ? 'genannt' : 'nicht genannt'}`, DE, async ($, on) => {
    const w = world(on, { side: { handoff } })
    await w.step($, usage(400000, 5000))
    await w.clock.advance(75 * MIN)
    w.setAnswer('Abbrechen')
    await $.prompt.submit(userPrompt('drei'))
    const toast = w.toasts.find((t) => t.startsWith('Nicht gesendet.')) ?? ''
    expect(toast.includes('/handoff (sidekick)')).toBe(expected)
    expect(toast.includes('Gleiche Arbeit: einfach senden')).toBe(true)
  })

for (const [name, handoff, expected] of [
  ['mit sidekicks /handoff', true, true],
  ['ohne sidekick', undefined, false],
  ['/handoff eines anderen Plugins', 'other', false],
] as const)
  test(`0.15.0 /cache-Karte ${name}: Zeile /handoff ${expected ? 'da' : 'weg'}, nie "letzte"`, DE, async ($, on) => {
    const w = world(on, { side: { handoff } })
    await w.step($, usage(400000, 5000))
    const card = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
    expect(card.includes('`/handoff` (sidekick) schreibt eine Übergabe für einen frischen Chat')).toBe(expected)
    expect(card).not.toContain('letzte')
    expect(card).not.toContain('/handoff show')
  })

test('Warnung fail-open: abgelehnter Dialog lässt durch; kleiner Kontext, Slash-Befehl, laufender Turn, Plugin-Prompt fragen nicht', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  w.setAnswer(null)
  expect(await $.prompt.submit(userPrompt('eins'))).toMatchObject({ text: 'eins' })
  expect(w.asks.length).toBe(1)
  w.setAnswer('Abbrechen')
  await $.prompt.submit(userPrompt('/cache'))
  await $.prompt.submit({ ...userPrompt('mitten im Turn'), turnId: 't9' })
  await $.prompt.submit({ text: 'vom Plugin', wait: false, origin: { kind: 'plugin', name: 'x' } } as never)
  expect(w.asks.length).toBe(1)
  // Kleiner Kontext
  await w.step($, usage(30000, 5000))
  await w.clock.advance(75 * MIN)
  await $.prompt.submit(userPrompt('klein'))
  expect(w.asks.length).toBe(1)
  expect(w.sent).toEqual(['eins', '/cache', 'mitten im Turn', 'vom Plugin', 'klein'])
})

test('Warnung aus per /cache warnung aus; Einstellungen werden gespeichert und erscheinen im Bericht', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  const r1 = await $.command.run({ command: 'cache', args: 'warnung aus' } as never)
  expect(r1.text).toContain('Gespeichert.')
  expect(r1.text).toContain('Rückfrage vor kaltem Senden: **aus**')
  expect(w.cli.writes[0]).toMatchObject({ askBeforeColdSend: 'false' })
  expect(w.saved.get('settings')).toBeUndefined()
  const r2 = await $.command.run({ command: 'cache', args: 'gross 300k' } as never)
  expect(r2.text).toContain('ab 300k')
  const r3 = await $.command.run({ command: 'cache', args: 'ttl 5' } as never)
  expect(r3.text).toContain('| **Cache-Dauer** | 5 min (von dir gesetzt) |')
  const r4 = await $.command.run({ command: 'cache', args: 'quatsch' } as never)
  expect(r4.text).toContain('Unbekannt')
  await w.clock.advance(75 * MIN)
  await $.prompt.submit(userPrompt('ohne Frage'))
  expect(w.asks.length).toBe(0)
})

test('/cache Bericht: Zustand, Kosten in $, letzte Anfrage, Warmhalten, Einstellungen', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(395000, 5000))
  const r = await $.command.run({ command: 'cache', args: '' } as never)
  expect(r.text).toContain('### Prompt-Cache · warm')
  expect(r.text).toContain('| **Cache-Dauer** | 60 min (Standard) |')
  expect(r.text).toContain('400k Tokens · groß')
  expect(r.text).toContain('kalt (Neuschreiben) ≈ 3,20 $')
  expect(r.text).toContain('warm ≈ 0,08 $')
  expect(r.text).toContain('395k aus dem Cache gelesen, 5,0k neu geschrieben')
  expect(r.text).toContain('| **Warmhalten** | aus |')
  expect(r.text).toContain('/cache ttl 5|60|auto')
})

// ---------- 0.6.1: Preise Haiku 5.5 und Sonnet 5.5 (SPEC, Nachtrag 0.6.1) ----------

test('0.6.1 Preise: Haiku 5.5 neu, Alias haiku seit 0.7.2 Haiku 5.5, Sonnet 5.5 liest für 0,10 $', async () => {
  expect(priceFor('claude-haiku-5-5')).toEqual({ id: 'haiku-5-5', input: 0.1, read: 0.01 })
  // Alias `haiku` = Haiku 5.5 seit Claude Code 2.1.293 (SPEC Nachtrag 0.7.2); volle 4.5-IDs bleiben 4.5
  expect(priceFor('haiku')).toEqual({ id: 'haiku-5-5', input: 0.1, read: 0.01 })
  expect(priceFor('haiku[1m]').id).toBe('haiku-5-5')
  expect(priceFor('claude-haiku-4-5').id).toBe('haiku-4-5')
  expect(priceFor('claude-haiku-4-5-20251001')).toEqual({ id: 'haiku-4-5', input: 1, read: 0.1 })
  expect(priceFor('claude-sonnet-5-5').read).toBe(0.1)
  expect(priceFor('claude-sonnet-5-5').input).toBe(2)
  expect(priceFor('claude-sonnet-5').read).toBe(0.2)
  // Die Stufe gilt nur für Haiku 5.5
  expect(priceFor('claude-opus-5-5', 500_000)).toEqual({ id: 'opus-5-5', input: 4, read: 0.2 })
})

test('0.6.1 Stufe über 100k: Haiku 5.5 mit 120 000 Tokens fünffach, genau 100 000 normal', async () => {
  expect(near(rewriteCost(120_000, 'claude-haiku-5-5', 5), (120_000 * 0.5 * 1.25) / 1e6)).toBe(true)
  expect(near(rewriteCost(100_000, 'claude-haiku-5-5', 5), (100_000 * 0.1 * 1.25) / 1e6)).toBe(true)
  expect(near(readCost(120_000, 'claude-haiku-5-5'), (120_000 * 0.05) / 1e6)).toBe(true)
  expect(near(readCost(100_000, 'claude-haiku-5-5'), (100_000 * 0.01) / 1e6)).toBe(true)
  // Kalter Neustart: geschrieben werden 30k, der Prompt (Kontext) hat aber 150k → hohe Stufe
  expect(near(rewriteCost(30_000, 'claude-haiku-5-5', 60, 150_000), (30_000 * 0.5 * 2) / 1e6)).toBe(true)
  expect(near(rewriteCost(30_000, 'claude-haiku-5-5', 60), (30_000 * 0.1 * 2) / 1e6)).toBe(true)
})

test('0.6.1 Warmhalte-Ping: Stufe nach dem ganzen Prompt (Eingabe + Cache lesen + Cache schreiben)', async () => {
  // 95k gelesen + 4k geschrieben + 2k neu = 101k > 100k → alles zum fünffachen Preis
  const over = { input_tokens: 2_000, output_tokens: 1, cache_read_input_tokens: 95_000, cache_creation_input_tokens: 4_000, model: 'claude-haiku-5-5' }
  expect(near(inputCost(over, '', 5), (2_000 * 0.5 + 95_000 * 0.05 + 4_000 * 0.5 * 1.25) / 1e6)).toBe(true)
  const under = { ...over, cache_read_input_tokens: 90_000 }
  expect(near(inputCost(under, '', 5), (2_000 * 0.1 + 90_000 * 0.01 + 4_000 * 0.1 * 1.25) / 1e6)).toBe(true)
})

test('0.6.1 /cache für eine Haiku-5.5-Session: über 100k die hohe Stufe, darunter die normale', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(395000, 5000, 'claude-haiku-5-5'))
  const big = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
  expect(big).toContain('| **Modell** | haiku-5-5 |')
  // 400k Kontext, 1-h-Cache: neu 400k × 0,50 × 2 = 0,40 $, warm 400k × 0,05 = 0,02 $
  expect(big).toContain('kalt (Neuschreiben) ≈ 0,40 $')
  expect(big).toContain('warm ≈ 0,02 $')
  await w.step($, usage(75000, 5000, 'claude-haiku-5-5'))
  const small = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
  // 80k Kontext: neu 80k × 0,10 × 2 = 0,016 $ → 0,02 $, warm 80k × 0,01 = 0,0008 $
  expect(small).toContain('kalt (Neuschreiben) ≈ 0,02 $')
  expect(small).toContain('warm < 0,01 $')
})

test('0.6.1 Kalter Neustart (Hook): Stufe nach dem Kontext (150k), nicht nach dem neu geschriebenen Teil (90k)', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(0, 150000, 'claude-haiku-5-5'))
  await w.clock.advance(70 * MIN)
  // 60k gelesen, 90k neu geschrieben: > 50 % neu → kalter Neustart. Prompt 150k > 100k → 90k × 0,50 × 2 (1-h-Cache) = 0,09 $
  await w.step($, usage(60000, 90000, 'claude-haiku-5-5'))
  const text = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
  expect(text).toContain('| **Kalte Neustarts** | 1 · ≈ 0,09 $ in dieser Sitzung |')
})

test('/keepwarm: Standard aus; Ping kurz vor Ablauf hält warm; Selbstabschaltung, wenn der Ping neu schreibt', DE, async ($, on) => {
  const w = world(on)
  // ohne Anfrage nichts warmzuhalten
  expect((await $.command.run({ command: 'keepwarm', args: '' } as never)).text).toContain('Noch keine Anfrage')
  await w.step($, usage(400000, 5000))
  // Standard aus: ohne Befehl kein Ping
  await w.clock.advance(55 * MIN)
  expect(w.forks).toBe(0)
  const on1 = await $.command.run({ command: 'keepwarm', args: '2' } as never)
  expect(on1.text).toContain('Warmhalten an bis 12:55')
  expect(on1.text).toContain('≈ 0,08 $ API-Wert je Ping')
  await w.clock.advance(60000)
  expect(w.forks).toBe(1)
  const after = await $.command.run({ command: 'cache', args: '' } as never)
  expect(after.text).toContain('| **Warmhalten** | an bis 12:55 · 1 Ping(s)')
  expect(after.text).toContain('noch 59 min')
  // Der nächste Ping verfehlt den Cache: abschalten
  w.setForkUsage(usage(1000, 399000))
  await w.clock.advance(53 * MIN)
  expect(w.forks).toBe(2)
  expect(w.toasts.some((t) => t.startsWith('Warmhalten aus (der Ping schrieb'))).toBe(true)
  await w.clock.advance(60 * MIN)
  expect(w.forks).toBe(2)
})

test('/keepwarm aus und Höchstdauer 4 h', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  expect((await $.command.run({ command: 'keepwarm', args: '9' } as never)).text).toContain('höchstens 4 h')
  expect((await $.command.run({ command: 'keepwarm', args: 'aus' } as never)).text).toBe('Warmhalten aus.')
  expect((await $.command.run({ command: 'keepwarm', args: 'aus' } as never)).text).toBe('Warmhalten ist schon aus.')
  await w.clock.advance(120 * MIN)
  expect(w.forks).toBe(0)
})

test('Band 2, Desktop: eigene Zeile slot:10:limit-bars mit Ring im eigenen Bild, nichts Fremdes darin', DE, async ($, on) => {
  const w = world(on, { inner: 'clawd' })
  await w.step($, usage(300000, 5000))
  const d = await $.ui.mount(band('desktop'))
  // Der Mount zeichnet im Kit die ganze Liste: die Zeile des Test-Plugins (Stub) und die eigene
  const tree = await d.find({ key: 'slot:10:limit-bars' })
  expect(tree?.props).toMatchObject({ flexDirection: 'column', flexShrink: 0 })
  expect(await ringAlt(d)).toContain('Cache warm')
  expect(JSON.stringify(await d.drawn())).toContain('"part":{"plugin":"limit-bars"}')
  await d.unmount()
})

test('Band 2, Terminal: Balkenbox mit Cache-Block in der eigenen Zeile, bodyColumns nicht umgeschrieben', DE, async ($, on) => {
  const w = world(on, { inner: 'clawd' })
  await w.step($, usage(300000, 5000))
  const t = await $.ui.mount(band('terminal', 120))
  const tree = await t.find({ key: 'slot:10:limit-bars' })
  expect((tree?.props.width as number) <= 44).toBe(true)
  expect(await t.find({ type: 'Text', text: '◔ 60m' })).toBeDefined()
  // Seit 2.1.323 sieht jede Zeile die volle Breite; limit-bars gibt keine Breite mehr ab (docs/BAND.md)
  expect(w.seen.cols).toBe(120)
  // Clawd ist eine eigene Zeile (hier die des Test-Plugins)
  expect(await t.find({ type: 'Text', text: 'clawd' })).toBeDefined()
})

const MSG = [{ role: 'user', text: 'alles', toolUses: [] }]

test('session.compact: die erste Anfrage danach zählt nicht als kalter Neustart, die nächste schon; precompute zählt nicht', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(300000, 5000))
  await w.clock.advance(2 * MIN)
  await $.session.compact({ trigger: 'manual', messages: MSG } as never)
  await w.step($, usage(20000, 80000))
  expect((await $.command.run({ command: 'cache', args: '' } as never)).text).toContain('| **Kalte Neustarts** | 0 in dieser Sitzung |')
  await w.step($, usage(20000, 280000))
  expect((await $.command.run({ command: 'cache', args: '' } as never)).text).toContain('| **Kalte Neustarts** | 1 · ≈ 2,24 $ in dieser Sitzung |')
  // precompute installiert nichts: kein Freibrief für die nächste Anfrage
  await $.session.compact({ trigger: 'precompute', messages: MSG } as never)
  await w.step($, usage(20000, 280000))
  expect((await $.command.run({ command: 'cache', args: '' } as never)).text).toContain('| **Kalte Neustarts** | 2 ·')
})

test('/cache: Schreiben abgelehnt → Hinweis, der Wert gilt nicht', DE, async ($, on) => {
  const w = world(on)
  w.cli.fail = 'Speicher gesperrt'
  const r = await $.command.run({ command: 'cache', args: 'hinweise aus' } as never)
  expect(r.text).toContain('Nicht gespeichert: Speicher gesperrt.')
  expect(r.text).not.toContain('Gespeichert.')
  expect(r.text).toContain('Hinweis kurz vor Ablauf: **an**')
  expect(w.cli.writes.length).toBe(0)
})

test('/cache schreibt nur das genannte Feld (ein anderer Chat kann die übrigen geändert haben); die Änderungen gelten zusammen', DE, async ($, on) => {
  const w = world(on)
  await $.command.run({ command: 'cache', args: 'gross 300k' } as never)
  await $.command.run({ command: 'cache', args: 'warnung aus' } as never)
  const r = await $.command.run({ command: 'cache', args: 'hinweise aus' } as never)
  expect(w.cli.writes).toEqual([{ bigTokens: '300000' }, { askBeforeColdSend: 'false' }, { expiryNotice: 'false' }])
  expect(r.text).toContain('Rückfrage vor kaltem Senden: **aus** ab 300k')
})

test('/cache big unter 1000 Tokens: unbekanntes Argument, nichts geschrieben', DE, async ($, on) => {
  const w = world(on)
  const r = await $.command.run({ command: 'cache', args: 'big 500' } as never)
  expect(r.text).toContain('Unbekannt')
  expect(w.cli.writes).toEqual([])
})

const ZERO = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
for (const [name, value, why] of [
  ['nothing-to-fork', { isAnswered: false, reason: 'nothing-to-fork' }, 'bekam keine Antwort (nothing-to-fork)'],
  ['api-error mit Null-usage', { isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded_error', usage: ZERO }, 'bekam keine Antwort (api-error)'],
  ['Antwort ohne Cache-Lesen', { isAnswered: true, text: 'ok', usage: ZERO }, 'las nichts aus dem Cache'],
] as const) {
  test(`/keepwarm: Ping ${name} → Warmhalten aus, der Ring bleibt bei der alten Restzeit`, DE, async ($, on) => {
    const w = world(on)
    await w.step($, usage(400000, 5000))
    await w.clock.advance(53 * MIN)
    await $.command.run({ command: 'keepwarm', args: '1' } as never)
    w.setForkValue(value)
    await w.clock.advance(60000)
    expect(w.forks).toBe(1)
    expect(w.toasts.some((t) => t.startsWith(`Warmhalten aus (der Ping ${why}`))).toBe(true)
    const r = await $.command.run({ command: 'cache', args: '' } as never)
    expect(r.text).toContain('noch 6 min')
    expect(r.text).toContain('| **Warmhalten** | aus |')
  })
}

test('/keepwarm: abgelehnter Fork → Warmhalten aus mit Grund', DE, async ($, on) => {
  const w = world(on)
  w.setForkValue('deny')
  await w.step($, usage(400000, 5000))
  await w.clock.advance(53 * MIN)
  await $.command.run({ command: 'keepwarm', args: '1' } as never)
  await w.clock.advance(60000)
  expect(w.toasts.some((t) => t.startsWith('Warmhalten aus (') && !t.includes('abgelaufen'))).toBe(true)
})

test('Erst komprimieren fehlt bei @datei im Text', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  w.setAnswer('Erst komprimieren')
  // Die Antwort ist keine der angebotenen Optionen mehr: so behandelt wie freier Text → senden
  expect(await $.prompt.submit(userPrompt('schau in @src/app.ts'))).toMatchObject({ text: 'schau in @src/app.ts' })
  await w.clock.advance(1000)
  expect(w.compacts.length).toBe(0)
})

test('/cache-Balken: gleich hohe Linienzeichen, Breite fest', async () => {
  expect(textBar(0.25, 8)).toBe('`━━──────`')
  expect(textBar(0, 4)).toBe('`────`')
  expect(textBar(1, 4)).toBe('`━━━━`')
})

test('0.2.1 Kontextzahl unter dem Ring: grau unter 80k, orange ab 80k, rot ab „groß“; der Ring bleibt beim Cache-Zustand', async () => {
  const warm = cacheState(NOW - 10 * MIN, 60, NOW, false)
  const small = ringFor(warm, 60, 50000, false, 'de')
  const mid = ringFor(warm, 60, 100000, false, 'de')
  const big = ringFor(warm, 60, 200000, true, 'de')
  expect(small.subColor).toBe('#9A9A9A')
  expect(mid.subColor).toBe('#D77757')
  expect(big.subColor).toBe('#C9594B')
  // Der Ring selbst ändert sich nicht mit dem Kontext
  expect([small.color, mid.color, big.color]).toEqual(['#6CC070', '#6CC070', '#6CC070'])
  // Grenze 80k genau, und „groß“ hängt an bigTokens (hier 300k gesetzt: 200k ist dann orange)
  expect(ringFor(warm, 60, 80000, false, 'de').subColor).toBe('#D77757')
  expect(ringFor(warm, 60, 79999, false, 'de').subColor).toBe('#9A9A9A')
  expect(ringFor(warm, 60, 200000, 200000 >= 300000, 'de').subColor).toBe('#D77757')
  // Im Bild trägt die Kontextzahl die Farbe
  expect(desktopSvg([], mid).source).toMatch(/font-size="8" fill="#D77757">100k</)
})

test('0.2.1 /cache warnung aus gilt sofort im selben Chat, ohne Neustart', DE, async ($, on) => {
  const w = world(on)
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  // Rückfrage ist an: einmal fragen
  w.setAnswer('Trotzdem senden')
  await $.prompt.submit(userPrompt('eins'))
  expect(w.asks.length).toBe(1)
  // Die Warnung wird in diesem Chat ausgeschaltet (CLI-Schreiben, die Mod zieht den Wert selbst nach)
  await $.command.run({ command: 'cache', args: 'warnung aus' } as never)
  expect(w.cli.writes.length).toBe(1)
  await $.prompt.submit(userPrompt('zwei'))
  expect(w.asks.length).toBe(1)
  expect(w.sent).toEqual(['eins', 'zwei'])
})

test('0.16.0 Umzug: Store nicht lesbar → nichts geschrieben, die Rückfrage arbeitet mit den Einstellungen; abgelehnter Dialog lässt durch', DE, async ($, on) => {
  const w = world(on, { settingsGetFails: true, saved: new Map<string, unknown>([['settings', { guard: false }]]) })
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  expect(w.cli.writes).toEqual([])
  w.setAnswer(null)
  expect(await $.prompt.submit(userPrompt('drei'))).toMatchObject({ text: 'drei' })
})

// ---------- Ausbau 0.14.0: Cache-Wache überlässt sidekick die Frage ----------

for (const level of ['cache', 'guide'] as const)
  test(`0.14.0 sidekick auf ${level} (geladen): limit-bars fragt nicht, die Nachricht geht durch; /cache und /bars help sagen es`, { ...DE, }, async ($, on) => {
    const w = world(on, { side: { level, listed: true } })
    await w.step($, usage(400000, 5000))
    await w.clock.advance(75 * MIN)
    expect(await $.prompt.submit(userPrompt('weiter bitte'))).toMatchObject({ text: 'weiter bitte' })
    expect(w.asks.length).toBe(0)
    expect(w.side.stateReads).toBe(1)
    const card = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
    expect(card).toMatch(/Rückfrage vor kaltem Senden: \*\*an \(übernimmt gerade sidekick\)\*\* ab 150k/)
    const help = (await $.command.run({ command: 'bars', args: 'help' } as never)).text as string
    expect(help).toMatch(/Rückfrage vor kaltem Senden ● an \(übernimmt gerade sidekick\)/)
  })

for (const [name, side] of [
  ['sidekick auf off', { level: 'off', listed: true }],
  ['kein Wert von sidekick', { listed: false }],
  ['Lesefehler', { level: 'guide', listed: true, denyState: true }],
  ['Befehlsliste abgelehnt', { level: 'guide', listed: true, denyList: true }],
] as const)
  test(`0.14.0 ${name}: limit-bars fragt wie bisher (im Zweifel lieber selbst)`, DE, async ($, on) => {
    const w = world(on, { side: side as Side })
    await w.step($, usage(400000, 5000))
    await w.clock.advance(75 * MIN)
    w.setAnswer('Trotzdem senden')
    expect(await $.prompt.submit(userPrompt('weiter bitte'))).toMatchObject({ text: 'weiter bitte' })
    expect(w.asks.length).toBe(1)
    const card = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
    expect(card).toMatch(/Rückfrage vor kaltem Senden: \*\*an\*\* ab 150k/)
  })

test('0.14.0 Entlade-Fall: sidekick.status steht noch auf guide, aber /sidekick ist nicht mehr in der Befehlsliste → limit-bars fragt', DE, async ($, on) => {
  const w = world(on, { side: { level: 'guide', listed: false } })
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  await $.prompt.submit(userPrompt('weiter bitte'))
  expect(w.asks.length).toBe(1)
})

test('0.14.0 eigene Einstellung aus: bleibt aus, auch wenn sidekick aus ist; die Automatik schaltet nie ein und schreibt nichts', DE, async ($, on) => {
  const w = world(on, { side: { level: 'off', listed: true } })
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  await $.command.run({ command: 'cache', args: 'warn off' } as never)
  const before = JSON.stringify(w.saved.get('settings'))
  await $.prompt.submit(userPrompt('weiter bitte'))
  expect(w.asks.length).toBe(0)
  w.side.level = 'guide'
  await $.prompt.submit(userPrompt('noch mal'))
  w.side.level = 'off'
  await $.prompt.submit(userPrompt('und noch mal'))
  expect(w.asks.length).toBe(0)
  expect(JSON.stringify(w.saved.get('settings'))).toBe(before)
  const card = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
  expect(card).toMatch(/Rückfrage vor kaltem Senden: \*\*aus\*\*/)
})

test('0.14.0 kleiner Chat: sidekick wird gar nicht erst gefragt (nur, wenn limit-bars sonst fragen würde)', DE, async ($, on) => {
  const w = world(on, { side: { level: 'guide', listed: true } })
  await w.step($, usage(40000, 500))
  await w.clock.advance(75 * MIN)
  await $.prompt.submit(userPrompt('weiter bitte'))
  expect(w.asks.length).toBe(0)
  expect(w.side.stateReads).toBe(0)
})

test('0.14.0 /sidekick nur als Skill (source nicht plugin): zählt nicht, limit-bars fragt', DE, async ($, on) => {
  const w = world(on, { side: { level: 'guide', listed: true, source: 'skill' } })
  await w.step($, usage(400000, 5000))
  await w.clock.advance(75 * MIN)
  w.setAnswer('Trotzdem senden')
  await $.prompt.submit(userPrompt('weiter bitte'))
  expect(w.asks.length).toBe(1)
})

test('0.14.0 englischer Text in /cache und /bars help', { options: { language: 'en' } }, async ($, on) => {
  const w = world(on, { side: { level: 'cache', listed: true } })
  await w.step($, usage(400000, 5000))
  const card = (await $.command.run({ command: 'cache', args: '' } as never)).text as string
  expect(card).toMatch(/Question before a cold send: \*\*on \(sidekick is asking right now\)\*\*/)
  const help = (await $.command.run({ command: 'bars', args: 'help' } as never)).text as string
  expect(help).toMatch(/on \(sidekick is asking right now\)/)
})

test('0.17.6: Preise 5.6 und 5.2; unbekannte Version wie die Familie, `opus-5` bleibt', () => {
  const p = (m: string) => { const { input, read } = priceFor(m); return [input, read] }
  for (const m of ['claude-opus-5-6', 'claude-opus-5-6[1m]', 'claude-opus-5-5', 'opus', 'claude-opus-5-7']) expect(p(m)).toEqual([4, 0.2])
  for (const m of ['claude-sonnet-5-6', 'claude-sonnet-5-5', 'sonnet', 'claude-sonnet-5-7']) expect(p(m)).toEqual([2, 0.1])
  for (const m of ['claude-fable-5-2', 'claude-mythos-5-2', 'fable']) expect(p(m)).toEqual([8, 0.2])
  expect(p('claude-fable-5-1')).toEqual([10, 0.25])
  expect(p('claude-mythos-5')).toEqual([10, 1])
  expect(p('claude-opus-5')).toEqual([5, 0.5])
  expect(p('claude-opus-5-20260401')).toEqual([5, 0.5])
  expect(priceFor('claude-opus-5-6').id).toBe('opus-5-6')
  expect(Math.abs(rewriteCost(300_000, 'claude-opus-5-6', 60) - 2.4) < 1e-9).toBe(true)
})
