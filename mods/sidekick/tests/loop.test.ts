// Tests zum Ausbau 0.19.0 (SPEC „Tests (geplant)“ ohne den Effort-Tipp, den Fynn nach Probe P2 abgewählt hat): Zusammenfassungs-Zähler und B2 (Kalt-Cache-Frage nach einer Compaction). Eigene, kleine Welt mit Stubs.
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'
import { MIN, dayKey } from '../hooks/cache.js'
import { cliStubs, settingsNow } from './cli.js'
import {
  addDay,
  cleanLedger,
  emptyDay,
  parseVerdict,
  savingsReport,
} from '../hooks/logic.js'
import type { Ledger } from '../hooks/logic.js'
import { setLang } from '../hooks/i18n.js'
import { savingsTree } from '../hooks/view.js'

const NOW = new Date(2026, 10, 6, 10, 0, 0).getTime()
const DE = { options: { language: 'de' } }
/** Deutscher Test; `cfg`: weitere userConfig-Felder (seit 0.23.0 die einzige Quelle der Einstellungen). */
function deTest(name: string, a: Record<string, string | number | boolean> | (($: Engine, on: On) => unknown), b?: ($: Engine, on: On) => unknown) {
  const cfg = typeof a === 'function' ? {} : a
  const body = typeof a === 'function' ? a : b!
  test(name, { options: { ...DE.options, ...cfg } }, async ($, on) => {
    setLang('de')
    return body($, on)
  })
}
const USAGE = { input_tokens: 3000, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const verdict = (o: Record<string, string> = {}) => JSON.stringify({ urteil: 'durch', art: 'sonstiges', zeile: '', fassung: '', skill: '', kurzfassung: 'Kurz.', ...o })
const HANDOFF = '# Übergabe: Test\n\n> **Stand:** drei Versuche\n> **Weiter mit:** neu ansetzen\n\n## Offen\n- Versuch 4 am Balken.'
// Eine Compaction lässt mindestens eine Nachricht stehen (das Test-Kit lehnt eine leere Liste ab)
const SUMMARY = [{ role: 'user', text: 'Zusammenfassung des bisherigen Chats', toolUses: [] }]

// ---------- reine Logik ----------

deTest('Die Prüfung vergibt die neuen Arten nicht; alte Tage ohne die neuen Felder', () => {
  // `schleife`/`verdichtet` setzt nur sidekick; von der Prüfung gelten sie als „sonstiges“
  expect(parseVerdict(verdict({ urteil: 'hinweis', art: 'schleife', zeile: 'Dritte Korrektur in Folge erkannt' }), 'b', 'geht immer noch nicht hier')?.art).toBe('sonstiges')
  const old = cleanLedger({ tage: { [dayKey(NOW)]: { kosten: 1 } }, upd: NOW }).tage[dayKey(NOW)]!
  expect(old.schleife).toEqual({ denkanstoss: 0, wieder: 0 })
  const d = emptyDay()
  d.schleife = { denkanstoss: 2, wieder: 1 }
  expect(addDay(d, old).schleife).toEqual({ denkanstoss: 2, wieder: 1 })
})

deTest('/savings detail: Schleife und Zusammenfassung in den Hinweisen, Denkanstöße mit Gegenprobe; ohne Denkanstoß keine Zeile', () => {
  const d = emptyDay()
  d.kosten = 0.01
  d.hinweise.schleife = { gezeigt: 3, angenommen: 2, ignoriert: 1, abgebrochen: 0 }
  d.hinweise.verdichtet = { gezeigt: 2, angenommen: 1, ignoriert: 1, abgebrochen: 0 }
  d.schleife = { denkanstoss: 1, wieder: 1 }
  const md = savingsReport(d, 'all', NOW, '', { [dayKey(NOW)]: d })
  expect(md).toContain('| Korrektur-Schleife | 3 | 2 | 1 | 0 |')
  expect(md).toContain('| Zusammengefasst | 2 | 1 | 1 | 0 |')
  expect(md).toContain('Denkanstöße: **1** · danach wieder eine Korrektur: **1**')
  expect(savingsReport(emptyDay(), 'all', NOW, '', {})).not.toContain('Denkanstöße')
  const tree = JSON.stringify(savingsTree(d, 'all', NOW, 100, 'terminal', { [dayKey(NOW)]: d }))
  expect(tree).toContain('Korrektur-Schleife')
  expect(tree).toContain('Denkanstöße: 1')
})

// ---------- Hooks ----------

type StepU = { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number; model: string }
const stepUsage = (read: number, written: number): StepU => ({ input_tokens: 2, output_tokens: 10, cache_read_input_tokens: read, cache_creation_input_tokens: written, model: 'claude-opus-5-5' })

// Schalter kommen seit 0.23.0 als userConfig (Test-Optionen); Befehle schreiben über den CLI-Stub (tests/cli.ts)
function world(on: On, o: { compactAfter?: number } = {}) {
  const clock = mock.clock(on, { now: NOW })
  const saved = new Map<string, unknown>()
  const cli = cliStubs(on)
  const asks: { question: string; options: string[] }[] = []
  const sent: { text: string; context?: readonly string[] }[] = []
  const toasts: string[] = []
  const checks: string[] = []
  const handoffSystems: string[] = []
  const commands: string[] = []
  let answer: string | null = 'Trotzdem senden'
  let reply: unknown = { isAnswered: true, text: verdict(), usage: USAGE }
  let id = 'sess-1'
  let ctx: number | undefined = 20000
  let compactSkip = false
  on('session.id', () => ({ value: id }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.surfaces', () => ({ value: ['terminal'] as never }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { tokens: ctx, window: 1000000 }, rateLimits: [] } as never }))
  on('session.root', () => ({ value: 'C:\\Proj' }))
  on('session.messages', () => ({ value: [{ role: 'assistant', text: 'vorher', toolUses: [] }] as never }))
  on('command.list', () => ({ value: [] }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('store.get', ($, e) => ({ value: saved.get(e.key) }))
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
  on('model.complete', async ($, e) => {
    if (e.system?.includes('Schreibe eine Übergabe')) {
      handoffSystems.push(e.system)
      return { value: { isAnswered: true, text: HANDOFF, usage: USAGE } as never }
    }
    checks.push(e.system ?? '')
    return { value: reply as never }
  })
  on('command.run', ($, e) => {
    commands.push(e.command)
    if (e.command === 'clear') id = 'sess-2'
    return { text: '' }
  })
  on('tool.call', ($, e) => {
    if (e.tool === 'Bash') return { result: { stdout: '', stderr: '', interrupted: false, isImage: false, gitOperation: { commit: { sha: 'abc1234', kind: 'committed', branch: 'main' } } } }
    if (e.tool !== 'AskUserQuestion') return { result: '' }
    const q = (e as unknown as { questions: { question: string; options: { label: string }[] }[] }).questions[0]!
    asks.push({ question: q.question, options: q.options.map((x) => x.label) })
    if (answer === null) return { deny: 'Dialog geschlossen' }
    return { result: { answers: { [q.question]: answer } } }
  })
  on('prompt.submit', ($, e) => {
    sent.push({ text: e.text, ...(e.context ? { context: e.context } : {}) })
    return { text: e.text }
  })
  on('session.compact', () => (compactSkip ? { skip: 'nein' } : { messages: SUMMARY, tokensBefore: 300000, tokensAfter: o.compactAfter ?? 25000 }) as never)
  let next: StepU = stepUsage(0, 0)
  let turn = 0
  on('turn.step', async function* (_$, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: next }
  })
  async function step($: Engine, u: StepU) {
    next = u
    turn += 1
    const s = $.turn.step({ turnId: `t${turn}`, index: 0, model: u.model, messageCount: 3 })
    let r = await s.next()
    while (r.done !== true) r = await s.next()
    await flush()
  }
  return {
    clock,
    saved,
    asks,
    sent,
    toasts,
    checks,
    handoffSystems,
    commands,
    step,
    setAnswer: (a: string | null) => (answer = a),
    setReply: (r: unknown) => (reply = r),
    setCtx: (n: number | undefined) => (ctx = n),
    setCompactSkip: (b: boolean) => (compactSkip = b),
    ledger: (sid = 'sess-1') => cleanLedger(saved.get(`bilanz:${sid}`)),
    cli,
    settings: () => settingsNow(cli, saved),
  }
}

async function flush(rounds = 300) {
  for (let i = 0; i < rounds; i++) await Promise.resolve()
}
const userPrompt = (text: string, extra: Record<string, unknown> = {}) => ({ text, wait: false, origin: { kind: 'composer' as const }, ...extra })
const today = (l: Ledger) => l.tage[dayKey(NOW)] ?? emptyDay()

deTest('Zähler: mit Anhang oder @datei wartet die Marke auf die nächste Nachricht ohne (Review 0.19.0 K5)', async ($, on) => {
  const w = world(on)
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.prompt.submit(userPrompt('Schau dir bitte @hooks/view.ts genau an'))
  await $.prompt.submit(userPrompt('Und hier der Screenshot vom Balken', { attachments: [{ kind: 'image' }] }))
  expect(w.asks.length).toBe(0)
  w.setAnswer('Trotzdem senden')
  await $.prompt.submit(userPrompt('Weiter mit der Liste unten bitte'))
  expect(w.asks.length).toBe(1)
  expect(w.asks[0]!.question).toContain('2× zusammengefasst')
})

deTest('Zähler: precompute, plugin, Subagent und skip zählen nicht; Frage bei der 2. und 4. Compaction, nicht bei der 3.', async ($, on) => {
  const w = world(on, { compactAfter: 30000 })
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  await $.session.compact({ trigger: 'precompute', messages: SUMMARY } as never)
  await $.session.compact({ trigger: 'plugin', messages: SUMMARY } as never)
  await $.session.compact({ trigger: 'manual', agentId: 'ag1', messages: SUMMARY } as never)
  w.setCompactSkip(true)
  await $.session.compact({ trigger: 'auto', messages: SUMMARY } as never)
  w.setCompactSkip(false)
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.prompt.submit(userPrompt('Weiter mit der Liste unten bitte'))
  expect(w.asks.length).toBe(0)
  await $.session.compact({ trigger: 'auto', messages: SUMMARY } as never)
  // Unter 4 Wörtern: Marke wartet
  await $.prompt.submit(userPrompt('ok weiter'))
  expect(w.asks.length).toBe(0)
  w.setAnswer('Trotzdem senden')
  const r = await $.prompt.submit(userPrompt('Weiter mit der Liste unten bitte'))
  expect(w.asks.length).toBe(1)
  expect(w.asks[0]!.question).toBe('Dieser Chat wurde schon 2× zusammengefasst; dabei gehen jedes Mal Details verloren. Wie weiter?')
  expect(w.asks[0]!.options[0]).toBe('Neuer Chat mit Übergabe (empfohlen)')
  expect(r).toMatchObject({ text: 'Weiter mit der Liste unten bitte' })
  // Senden löscht die Marke
  await $.prompt.submit(userPrompt('Und noch die zweite Liste bitte'))
  expect(w.asks.length).toBe(1)
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.prompt.submit(userPrompt('Und noch die dritte Liste bitte'))
  expect(w.asks.length).toBe(1)
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.prompt.submit(userPrompt('Und noch die vierte Liste bitte'))
  expect(w.asks.length).toBe(2)
  expect(w.asks[1]!.question).toContain('4× zusammengefasst')
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.prompt.submit(userPrompt('Und noch die fünfte Liste bitte'))
  expect(w.asks.length).toBe(2)
  await flush()
  expect(today(w.ledger()).hinweise.verdichtet).toEqual({ gezeigt: 2, angenommen: 0, ignoriert: 2, abgebrochen: 0 })
})

deTest('Zähler: neuer Chat bucht mit dem aktuellen, kleinen Kontext und Grund verdichtet; /clear setzt zurück', async ($, on) => {
  const w = world(on, { compactAfter: 30000 })
  w.setCtx(undefined)
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  await w.step($, stepUsage(0, 300000))
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.session.compact({ trigger: 'auto', messages: SUMMARY } as never)
  w.setAnswer('Neuer Chat mit Übergabe (empfohlen)')
  const r = await $.prompt.submit(userPrompt('Weiter mit der Liste unten bitte'))
  expect(r.drop).toContain('neuer Chat')
  await w.clock.advance(400)
  await flush()
  expect(w.ledger('sess-2').offen).toMatchObject({ kind: 'warm', oldCtx: 30000, grund: 'verdichtet' })
  // Neue Session: Zähler bei 0, eine Compaction fragt nicht
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.prompt.submit(userPrompt('Und jetzt die nächste Liste bitte'))
  expect(w.asks.length).toBe(1)
})

/** Ausbau 0.20.0: jede von sidekick geschriebene `sidekick.buddy`-Änderung. */
function buddyLog(on: On): unknown[] {
  const vals: unknown[] = []
  on('state.set', ($: unknown, e: any) => {
    if (e.plugin === 'sidekick' && e.key === 'buddy') vals.push(e.value)
    return { value: { isSet: true, version: vals.length } }
  })
  return vals
}
const stopsOf = (vals: unknown[]) => vals.filter((v) => (v as { kind?: string } | null)?.kind === 'stop')

deTest('0.20.0: Frage „verdichtet“ meldet stop ohne Grund', async ($, on) => {
  const w = world(on)
  const vals = buddyLog(on)
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  // Zusammenfassungs-Frage nach der 2. Compaction
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  await $.session.compact({ trigger: 'manual', messages: SUMMARY } as never)
  w.setAnswer('Trotzdem senden')
  await $.prompt.submit(userPrompt('Weiter mit der Liste unten bitte'))
  expect(w.asks.length).toBe(1)
  expect(w.asks[0]!.question).toContain('2× zusammengefasst')
  expect(stopsOf(vals)).toEqual([{ kind: 'stop', at: NOW }])
})

deTest('Zähler: geschrumpfter Kontext ohne Hook (/rewind) zählt nicht', async ($, on) => {
  const w = world(on)
  w.setCtx(undefined)
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  await w.step($, stepUsage(0, 300000))
  await w.step($, stepUsage(20000, 0))
  await w.step($, stepUsage(300000, 0))
  await w.step($, stepUsage(20000, 0))
  await $.prompt.submit(userPrompt('Weiter mit der Liste unten bitte'))
  expect(w.asks.length).toBe(0)
})

deTest('B2: nach einer Compaction (auch im Leerlauf, trigger auto) keine Kalt-Cache-Frage mit der alten Größe, kein Kaltstart gebucht', async ($, on) => {
  const w = world(on, { compactAfter: 25000 })
  w.setCtx(undefined)
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  await w.step($, stepUsage(0, 300000))
  // ~1 h Leerlauf, dann fasst Claude Code zusammen; der Nutzer schreibt später
  await w.clock.advance(58 * MIN)
  await $.session.compact({ trigger: 'auto', messages: SUMMARY } as never)
  await w.clock.advance(30 * MIN)
  const r = await $.prompt.submit(userPrompt('Weiter mit dem Balken, bitte'))
  expect(w.asks.length).toBe(0)
  expect(r).toMatchObject({ text: 'Weiter mit dem Balken, bitte' })
  // Die erste Anfrage danach schreibt die Zusammenfassung (0,7 der alten Größe wäre über der Schrumpf-Grenze): kein Kaltstart
  await w.step($, stepUsage(10000, 200000))
  expect(today(w.ledger()).kaltOhne.n).toBe(0)
  // Danach gilt wieder die normale Erkennung
  await w.clock.advance(70 * MIN)
  await w.step($, stepUsage(0, 210000))
  expect(today(w.ledger()).kaltOhne.n).toBe(1)
})

deTest('B2: ohne Compaction kommt die Kalt-Cache-Frage weiter', async ($, on) => {
  const w = world(on)
  w.setCtx(undefined)
  await $.prompt.submit(userPrompt('Baue den Balken unten rechts ein'))
  await w.step($, stepUsage(0, 300000))
  await w.clock.advance(88 * MIN)
  w.setAnswer('Trotzdem senden')
  await $.prompt.submit(userPrompt('Weiter mit dem Balken, bitte'))
  expect(w.asks.length).toBe(1)
  expect(w.asks[0]!.question).toContain('300k Kontext')
})

deTest('Review 0.19.0 S1: ein abgelehnter Wert für das Label wird beim nächsten Mal erneut geschrieben', async ($, on) => {
  world(on)
  let refuse = true
  const written: string[] = []
  on('state.set', ($: unknown, e: any) => {
    if (e.plugin !== 'sidekick' || e.key !== 'status') return { value: { isSet: true, version: 1 } }
    // `deny` lässt genau diesen Aufruf scheitern (docs/raw/en/test.md:182), wie ein Schreiben aus einem `ui.render` heraus
    if (refuse) return { deny: 'refused while drawing' }
    written.push(e.value.level)
    return { value: { isSet: true, version: 2 } }
  })
  await $.command.run({ command: 'sidekick', args: 'cache' } as never)
  await flush()
  expect(written).toEqual([])
  refuse = false
  // Gleicher Wert wie eben: bis 0.18.1 galt er als geschrieben und blieb aus
  await $.prompt.submit(userPrompt('weiter so'))
  await flush()
  expect(written).toEqual(['cache'])
})
