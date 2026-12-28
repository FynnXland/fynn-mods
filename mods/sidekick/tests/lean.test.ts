// Tests zu 0.35.0: entfernte Funktionen („Gut zu wissen“, Vorschlag vor Cache-Ablauf, Korrektur-Schleife, Skill-Vorschläge der
// Prüfung, Prompt-Erkennung). Geprüft wird, dass nichts davon mehr läuft und alte Bilanzen lesbar bleiben.
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'
import { MIN, dayKey } from '../hooks/cache.js'
import { DEFAULT_SETTINGS, addDay, applySetting, bookModel, checkSystem, cleanLedger, emptyDay, handoffSystem, parseVerdict, savingsReport } from '../hooks/logic.js'
import { SETTINGS } from '../hooks/fields.js'
import { setLang } from '../hooks/i18n.js'
import { savingsTree } from '../hooks/view.js'
import { cliStubs } from './cli.js'

const NOW = new Date(2026, 11, 22, 10, 0, 0).getTime()
const DE = { options: { language: 'de' } }
const OPUS = 'claude-opus-5-5'
const USAGE = { input_tokens: 3000, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const STEP_U = { input_tokens: 2, output_tokens: 10, cache_read_input_tokens: 150000, cache_creation_input_tokens: 0, model: OPUS }
const verdict = (o: Record<string, string>) => JSON.stringify({ urteil: 'durch', art: 'sonstiges', zeile: '', fassung: '', kurzfassung: 'Kurz.', ...o })

function world(on: On, saved = new Map<string, unknown>(), ctx = 150000) {
  const clock = mock.clock(on, { now: NOW })
  cliStubs(on)
  const forks: string[] = []
  const models: string[] = []
  const asks: string[] = []
  const sent: { text: string; context?: readonly string[] }[] = []
  on('session.start', () => ({ cwd: '/work' }) as never)
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.model', () => ({ value: OPUS }))
  on('session.surfaces', () => ({ value: ['terminal'] as never }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { tokens: ctx, window: 1000000 }, rateLimits: [] } as never }))
  on('session.root', () => ({ value: 'C:\\Proj' }))
  on('session.messages', () => ({ value: [{ role: 'assistant', text: 'vorher', toolUses: [] }] as never }))
  on('command.list', () => ({ value: [{ name: 'keepwarm', description: '', source: 'plugin', plugin: 'limit-bars' }] as never }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('store.get', (_$, e) => ({ value: saved.get(e.key) }))
  on('store.set', (_$, e) => {
    saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...saved.keys()] }))
  on('store.delete', (_$, e) => {
    saved.delete(e.key)
    return { value: undefined }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('model.fork', (_$, e) => {
    forks.push(e.prompt)
    return { value: { isAnswered: true, text: '{"thema": null}', usage: USAGE } as never }
  })
  on('model.complete', (_$, e) => {
    models.push(String(e.model))
    return { value: { isAnswered: true, text: verdict({}), usage: USAGE } as never }
  })
  on('tool.call', (_$, e) => {
    if (e.tool === 'AskUserQuestion') {
      const q = (e as unknown as { questions: { question: string }[] }).questions[0]!.question
      asks.push(q)
      return { result: { answers: { [q]: 'Trotzdem senden' } } }
    }
    return { result: 'ok' }
  })
  on('prompt.submit', (_$, e) => {
    sent.push({ text: e.text, ...(e.context ? { context: e.context } : {}) })
    return { text: e.text }
  })
  on('turn.complete', () => ({ text: '' }) as never)
  on('turn.step', async function* (_$, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: STEP_U }
  })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['unten'] }) as never)
  return { clock, saved, forks, models, asks, sent }
}
async function flush(rounds = 300) {
  for (let i = 0; i < rounds; i++) await Promise.resolve()
}
async function step($: Engine, turnId: string, index: number) {
  const s = $.turn.step({ turnId, index, model: OPUS, messageCount: 3 })
  let r = await s.next()
  while (r.done !== true) r = await s.next()
  await flush()
}
const say = ($: Engine, text: string) => $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } } as never)
const run = async ($: Engine, args: string) => String((await $.command.run({ command: 'sidekick', args, origin: { kind: 'composer' } } as never)).text)

test('0.35.0: ein langer Zug und ein ablaufender Cache lösen nichts mehr aus (kein Fork, keine Zeile im Band)', DE, async ($, on) => {
  setLang('de')
  const w = world(on)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' } as never)
  await say($, 'Baue den Balken unten rechts ein')
  for (let i = 0; i < 14; i++) await step($, 't1', i)
  await $.turn.complete({ turnId: 't1', answer: 'fertig', reason: 'answer', durationMs: 10, isAborted: false, usage: null } as never)
  // Bis 0.34.0: „Gut zu wissen“ alle 6 Schritte, Vorschlag in den letzten 5 min des 60-min-Caches
  await w.clock.advance(56 * MIN)
  await flush()
  expect(w.forks).toEqual([])
  const band = await $.ui.mount({ plugin: 'sidekick', component: 'AbovePrompt', requestId: 'ab', surface: 'terminal', props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 120, scroll: { offset: 0, bodyRows: 10 }, view: {} } } as never)
  expect(JSON.stringify(await band.drawn())).not.toContain('sidekick')
  await band.unmount()
})

test('0.35.0: drei Korrekturen in Folge und dieselbe Absicht: keine Frage, kein Zusatztext, kein Haiku-Aufruf', DE, async ($, on) => {
  setLang('de')
  const w = world(on, undefined, 20000)
  await say($, 'Baue den Balken unten rechts ein')
  for (const t of ['Das flackert immer noch, der Balken springt', 'Geht immer noch nicht, gleiche Stelle', 'Funktioniert nicht, der Balken ist wieder weg']) await say($, t)
  await flush()
  expect(w.asks).toEqual([])
  expect(w.sent.length).toBe(4)
  expect(w.sent.every((s) => s.context === undefined)).toBe(true)
  expect([...w.saved.keys()].some((k) => k.startsWith('prompts:') || k.startsWith('notes:'))).toBe(false)
  // Jede Nachricht hat höchstens die Prüfung selbst
  expect(w.models.length <= 4).toBe(true)
})

test('0.35.0: fremde Werkzeuge gehen unverändert durch', DE, async ($, on) => {
  world(on)
  expect(await $.tool.call({ tool: 'Read', file_path: 'a.ts' } as never)).toEqual({ result: 'ok' })
})

test('0.35.0: die Prüfung kennt keine Skill-Vorschläge mehr; die Übergabe keinen Schleifen-Abschnitt', DE, async () => {
  setLang('de')
  expect(checkSystem()).not.toContain('"skill"')
  expect(checkSystem(true)).not.toContain('"skill"')
  expect(parseVerdict(verdict({ urteil: 'hinweis', art: 'skill', zeile: 'Diff prüfen?' }), 'b')?.urteil).toBe('durch')
  expect(handoffSystem()).not.toContain('Was nicht funktioniert hat')
})

test('0.35.0: Schalter und Befehle sind weg, ein alter Aufruf nennt die Hilfe', DE, async ($, on) => {
  setLang('de')
  world(on)
  for (const k of ['notes', 'retryLoop', 'skills']) expect(Object.keys(SETTINGS), k).not.toContain(k)
  expect(applySetting(DEFAULT_SETTINGS, 'skills off')).toBe(null)
  for (const a of ['notes on', 'loop off', 'skills off', 'save x y', 'prompts', 'forget x', 'buttons on']) expect(await run($, a), a).toContain('Alle Befehle: `/sidekick help`')
})

test('0.35.0: housekeeping löscht Werte, die nichts mehr liest; Sicherung und Themenliste bleiben', DE, async ($, on) => {
  const gone = ['prompts:recent', 'prompts:seen', 'prompts:budget', 'prompts:budget-intent', 'notes:seen', 'notes:skip', 'notes:ignored']
  const kept = ['prompts:saved', 'prompts:moved', 'notes:known']
  const w = world(on, new Map<string, unknown>([...gone, ...kept].map((k) => [k, ['x']])))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' } as never)
  await w.clock.advance(5000)
  await flush()
  for (const k of gone) expect(w.saved.has(k), k).toBe(false)
  for (const k of kept) expect(w.saved.has(k), k).toBe(true)
})

// Aus tests/prompts.test.ts (bis 0.34.0)
test('/savings: alte Tage mit Prompt-Erkennung zeigen ihre Zahlen weiter; Tage ohne Feld bleiben leer', DE, async () => {
  setLang('de')
  const old = cleanLedger({ tage: { [dayKey(NOW)]: { kosten: 1 } }, upd: NOW }).tage[dayKey(NOW)]!
  expect(old.prompts).toEqual({ n: 0, usd: 0, ms: 0, angeboten: 0, gespeichert: 0, abgelehnt: 0, gesendet: 0 })
  const d = emptyDay()
  d.kosten = 0.002
  d.prompts = { n: 3, usd: 0.002, ms: 4500, angeboten: 1, gespeichert: 1, abgelehnt: 0, gesendet: 2 }
  for (let i = 0; i < 3; i++) bookModel(d, 'claude-haiku-5-5', 'prompts', 0.002 / 3, 1500, USAGE)
  expect(addDay(d, old).prompts.gesendet).toBe(2)
  const short = savingsReport(d, 'all', NOW)
  expect(short).toContain('*Prompts: 3 Prüfungen')
  expect(short).toContain('1 angeboten · 1 gespeichert*')
  const md = savingsReport(d, 'all', NOW, '', { [dayKey(NOW)]: d })
  expect(md).toContain('| Haiku 5.5 | Prompts | 3 |')
  expect(md).toContain('2× gesendet')
  expect(JSON.stringify(savingsTree(d, 'all', NOW, 100, 'terminal'))).toContain('Prompts: 3 Prüfungen')
  expect(savingsReport(emptyDay(), 'all', NOW)).not.toContain('Prompts')
})

// ---------- Befunde des Reviews 0.35.0 ----------

function gateWorld(on: On, saved: Map<string, unknown>) {
  mock.clock(on, { now: NOW })
  cliStubs(on)
  const lists: number[] = []
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.model', () => ({ value: OPUS }))
  on('session.surfaces', () => ({ value: ['terminal'] as never }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { tokens: 120000, window: 1000000, breakdown: { skills: { totalSkills: 1, includedSkills: 1, tokens: 10, skillFrontmatter: [] }, memoryFiles: [] } }, rateLimits: [] } as never }))
  on('session.root', () => ({ value: 'C:\\Proj' }))
  on('session.messages', () => ({ value: [{ role: 'user', text: 'hallo', toolUses: [] }, { role: 'assistant', text: 'vorher', toolUses: [] }] as never }))
  on('command.list', () => { lists.push(1); return { value: [{ name: 'mod-review', description: 'x', source: 'user' }] as never } })
  on('store.get', (_$, e) => ({ value: saved.get(e.key) }))
  on('store.set', (_$, e) => { saved.set(e.key, e.value); return { value: undefined } })
  on('store.keys', () => ({ value: [...saved.keys()] }))
  on('store.delete', (_$, e) => { saved.delete(e.key); return { value: undefined } })
  on('ui.toast', () => ({ value: undefined }))
  on('model.complete', () => ({ value: { isAnswered: true, text: JSON.stringify({ urteil: 'hinweis', art: 'sonstiges', zeile: 'Für den Mod passt /mod-review.', fassung: '', kurzfassung: 'k' }), usage: USAGE } as never }))
  on('prompt.submit', (_$, e) => ({ text: e.text }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['unten'] }) as never)
  return { saved, lists }
}

for (const reloaded of [false, true]) test(`0.35.0 Review S1: Button für den Befehl in der Zeile, ${reloaded ? "auch nach Reload oder Resume" : "im frischen Chat"}`, DE, async ($, on) => {
  const saved = new Map<string, unknown>([['cache:sess-1', { lastActivity: NOW - 60000, ttl: 60, ttlSource: 'gemessen', ctx: 120000, model: OPUS, savedAt: NOW - 60000 }]])
  if (reloaded) saved.set('sitzung:sess-1', { summary: 'k', recent: ['a'], own: 5, hints: [], wartung: true, ownAt: NOW - 60000, savedAt: NOW - 60000 })
  const w = gateWorld(on, saved)
  await ($ as Engine).prompt.submit({ text: 'prüf mal den mod bitte', wait: false, origin: { kind: 'composer' } } as never)
  const ui = await $.ui.mount({ plugin: 'sidekick', component: 'UserMessage', requestId: 'r1', surface: 'terminal', props: { text: 'prüf mal den mod bitte', origin: { kind: 'composer' }, isExpanded: true } } as never)
  const line = JSON.stringify(await ui.find({ key: 'sidekick-line' }))
  expect(line).toContain('Für den Mod passt /mod-review.')
  expect(line).toContain('/mod-review ausführen')
  await ui.unmount()
})

test('0.35.0: Sitzung aus 0.34.0 (note, korr, worse, offer, alter Skill-Hinweis) und runtime.loop laufen ohne Fehler; die Angebots-Zeile ist weg', { options: { language: 'de', notes: true, skills: false, retryLoop: false } as never }, async ($, on) => {
  const saved = new Map<string, unknown>([
    ['cache:sess-1', { lastActivity: NOW - 60000, ttl: 60, ttlSource: 'gemessen', ctx: 120000, model: OPUS, savedAt: NOW - 60000 }],
    ['runtime', { lastOn: 'guide', tips: { declined: 1, restUntil: 0 }, loop: { declined: 2, restUntil: 5 } }],
    ['sitzung:sess-1', { summary: 'k', recent: ['a'], own: 5, wartung: true, ownAt: NOW - 60000, savedAt: NOW - 60000, korr: 2, korrAsked: true, worse: ['x'], note: { thema: 't', titel: 'a' },
      open: { art: 'skill', skill: 'mod-review', ctx: 1000 }, last: { line: 'x', art: 'skill', at: 1 },
      hints: [{ id: 'old1', line: 'Das schickst du öfter. Als /p tidy speichern?', offer: { name: 'tidy', text: 'T', ids: ['1'] } }] }],
  ])
  gateWorld(on, saved)
  await ($ as Engine).prompt.submit({ text: 'prüf mal den mod bitte', wait: false, origin: { kind: 'composer' } } as never)
  for (let i = 0; i < 300; i++) await Promise.resolve()
  const s = saved.get('sitzung:sess-1') as { hints: { line: string }[]; open: { art: string } }
  expect(s.open.art).toBe('sonstiges')
  expect(JSON.stringify(s.hints)).not.toContain('Das schickst du öfter')
})
