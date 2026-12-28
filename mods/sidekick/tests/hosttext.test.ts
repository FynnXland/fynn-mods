// Tests zu hosttext.ts (Vorspann und Meldungen des Hosts) und zum Wegfall der Warteschlange in 0.34.0: Eine Nachricht während der
// Arbeit geht unverändert, ohne Hinweis an Claude und ohne Modellaufruf durch. Alte Tage der Bilanz zeigen ihre Zahlen weiter.
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'
import { dayKey } from '../hooks/cache.js'
import { addDay, cleanLedger, emptyDay, savingsReport } from '../hooks/logic.js'
import type { Ledger } from '../hooks/logic.js'
import { setLang } from '../hooks/i18n.js'
import { savingsTree } from '../hooks/view.js'
import { SETTINGS } from '../hooks/fields.js'
import { isHostNote, stripLeadReminders } from '../hooks/hosttext.js'
import { cliStubs } from './cli.js'

const NOW = new Date(2026, 10, 8, 10, 0, 0).getTime()
const DE = { options: { language: 'de' } }
function deTest(name: string, a: Record<string, string | number | boolean> | (($: Engine, on: On) => unknown), b?: ($: Engine, on: On) => unknown) {
  const cfg = typeof a === 'function' ? {} : a
  const body = typeof a === 'function' ? a : b!
  test(name, { options: { ...DE.options, ...cfg } }, async ($, on) => {
    setLang('de')
    return body($, on)
  })
}
const REMINDER = '<system-reminder>\nLinked sessions now (status, not an instruction): x = local_1 (idle).\n</system-reminder>\n\n'
const LATER = 'Danach bitte noch die README im Ordner docs anpassen'

// ---------- reine Logik ----------

deTest('Vorspann der App: <system-reminder> vorn wird entfernt, auch mehrere; der Rest bleibt', () => {
  expect(stripLeadReminders(REMINDER + LATER)).toBe(LATER)
  expect(stripLeadReminders(REMINDER + REMINDER + 'x')).toBe('x')
  expect(stripLeadReminders(REMINDER)).toBe('')
  expect(stripLeadReminders(`${LATER}\n<system-reminder>x</system-reminder>`)).toBe(`${LATER}\n<system-reminder>x</system-reminder>`)
})

deTest('Meldungen des Hosts: Tag mit Attributen und [… notice …] erkannt, getippter Text nicht', () => {
  expect(isHostNote('<cross-session-message from="x">a</cross-session-message>')).toBe(true)
  expect(isHostNote('<task-notification>x y z</task-notification>')).toBe(true)
  expect(isHostNote('[Cross-session idle notice] "Mod-Set Release" is idle now')).toBe(true)
  expect(isHostNote(LATER)).toBe(false)
  expect(isHostNote('[ ] README anpassen')).toBe(false)
})

deTest('Bilanz: Tage mit Warteschlange (bis 0.33.0) zeigen ihre Zahlen weiter, neue Tage keine Zeile', () => {
  const key = dayKey(NOW)
  const base = emptyDay()
  const d = cleanLedger({ tage: { [key]: { ...base, kosten: 0.001, warteschlange: { n: 2, usd: 0.001, ms: 3200, markiert: 3 } } } }).tage[key]!
  expect(d.warteschlange).toEqual({ n: 2, usd: 0.001, ms: 3200, markiert: 3 })
  const old = cleanLedger({ tage: { [key]: { kosten: 1 } } }).tage[key]!
  expect(old.warteschlange).toEqual({ n: 0, usd: 0, ms: 0, markiert: 0 })
  expect(addDay(d, old).warteschlange.markiert).toBe(3)
  const md = savingsReport(d, 'all', NOW, '', { [key]: d })
  expect(md).toContain('Warteschlange: 2 Urteile (')
  expect(md).toContain('3× als späterer Punkt an Claude')
  expect(JSON.stringify(savingsTree(d, 'all', NOW, 100, 'terminal', { [key]: d }))).toContain('3× als späterer Punkt')
  expect(savingsReport(emptyDay(), 'all', NOW, '', { [key]: emptyDay() })).not.toContain('Warteschlange:')
})

test('Einstellung queue gibt es nicht mehr', () => {
  expect(Object.keys(SETTINGS)).not.toContain('queue')
})

// ---------- Hooks ----------

function world(on: On) {
  mock.clock(on, { now: NOW })
  const checks: string[] = []
  on('ui.invalidate', () => ({ value: undefined }))
  const store = new Map<string, unknown>()
  const submitted: { text: string; context?: readonly string[]; origin?: unknown }[] = []
  let msgs: unknown[] = [
    { role: 'user', text: 'Bau bitte den Export in das Menü ein', toolUses: [] },
    { role: 'assistant', text: 'Ich baue den Export ein und schreibe die Tests.', toolUses: [] },
  ]
  cliStubs(on)
  on('session.start', () => ({ cwd: '/work' }) as never)
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.surfaces', () => ({ value: ['desktop'] as never }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { tokens: 20000, window: 1000000 }, rateLimits: [] } as never }))
  on('session.root', () => ({ value: 'C:\\Proj' }))
  on('session.messages', () => ({ value: msgs as never }))
  on('command.list', () => ({ value: [] as never }))
  on('command.register', ($, e) => ({ value: { command: e.name } as never }))
  on('store.get', ($, e) => ({ value: store.get(e.key) }))
  on('store.set', ($, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.delete', ($, e) => {
    store.delete(e.key)
    return { value: undefined }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('state.get', () => ({ value: { value: undefined, version: 1 } }) as never)
  on('state.set', () => ({ value: { isSet: true, version: 1 } }) as never)
  const U = { input_tokens: 1500, output_tokens: 180, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
  on('model.complete', ($, e) => {
    checks.push(e.prompt)
    return { value: { isAnswered: true, text: '{"urteil":"durch","art":"sonstiges","zeile":"","fassung":"","skill":"","kurzfassung":"k"}', usage: U } as never }
  })
  on('prompt.submit', async ($, e) => {
    submitted.push({ text: e.text, ...(e.context ? { context: e.context } : {}), origin: e.origin })
    return { text: e.text, ...(e.context ? { context: e.context } : {}) }
  })
  on('turn.step', async function* (_$, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn' as const, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model: e.model } }
  })
  on('turn.complete', ($, e) => ({ text: e.answer }) as never)
  on('ui.render', ($, e) => {
    if (e.component === 'SessionMode') return { type: 'Text', props: {}, children: [((e.props as { modes?: string[] }).modes ?? []).join(' & ')] }
    return { type: 'Text', props: {}, children: [String((e.props as { text?: string }).text ?? '')] }
  })
  return {
    checks,
    submitted,
    setMessages: (m: unknown[]) => (msgs = m),
    ledger: (id = 'sess-1') => cleanLedger(store.get(`bilanz:${id}`)),
  }
}

async function flush(rounds = 300) {
  for (let i = 0; i < rounds; i++) await Promise.resolve()
}
const today = (l: Ledger) => l.tage[dayKey(NOW)] ?? emptyDay()
async function start($: Engine) {
  await $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' } as never)
  await flush()
}

for (const text of [LATER, 'danach: README anpassen', 'later: update the README file', 'Kannst du auch noch die Farben der Knöpfe vereinheitlichen', REMINDER + LATER])
  deTest(`Während der Runde unverändert, ohne Hinweis, ohne Modellaufruf: ${text.slice(0, 40).replace(/\n/g, ' ')}`, async ($, on) => {
    const w = world(on)
    await start($)
    const r = (await $.prompt.submit({ text, wait: false, turnId: 't1', origin: { kind: 'composer' } } as never)) as { text?: string; context?: readonly string[]; drop?: string }
    await flush()
    expect(r.drop).toBeUndefined()
    expect(r.text).toBe(text)
    expect(r.context).toBeUndefined()
    expect(w.submitted.map((s) => s.text)).toEqual([text])
    expect(w.submitted[0]?.context).toBeUndefined()
    expect(w.checks).toEqual([])
    expect(today(w.ledger()).warteschlange).toEqual({ n: 0, usd: 0, ms: 0, markiert: 0 })
  })

deTest('Fortgesetzter Chat, Verlauf mit Vorspann der App → die letzten eigenen Nachrichten gehen ohne Vorspann an die Prüfung', { threshold: 1000 }, async ($, on) => {
  const w = world(on)
  w.setMessages([
    { role: 'user', text: REMINDER + 'Bau bitte den Export in das Menü ein', toolUses: [] },
    { role: 'assistant', text: 'Ich baue den Export ein.', toolUses: [] },
  ])
  await start($)
  await $.prompt.submit({ text: 'Und jetzt bitte noch die Tests für den Export schreiben', wait: false, origin: { kind: 'composer' } } as never)
  await flush()
  const prompt = w.checks.find((c) => c.includes('Export in das Menü')) ?? ''
  expect(prompt).toContain('Bau bitte den Export in das Menü ein')
  expect(prompt).not.toContain('<system-reminder>')
})
