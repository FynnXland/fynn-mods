// sidekick: welches Modell welche Rolle übernimmt (SPEC Nachtrag 0.4.0). Eine Konstante je Rolle; Aufruf, Kostenbuchung,
// Kostenschätzung und die sichtbaren Namen („Sonnets Fassung“) folgen ihr.
import { priceFor } from './cache.js'

/**
 * Das aktuelle Sonnet und Haiku, einzige Stelle im Code: Kommt eine neue Version, hier die ID und in `cache.ts` den Preis (TABLE und
 * FAMILY) ändern; Rollen, Modell-Tipp, Leitsatz, Prüf-Prompt und alle Namen folgen. Volle ID statt Alias, weil der Alias `sonnet` in
 * Claude Code 2.1.331 noch Sonnet 5.5 ist (Probe 2026-12, Nachtrag 0.35.2).
 */
export const SONNET = 'claude-sonnet-5-6'
export const HAIKU = 'claude-haiku-5-5'

/**
 * Prüfung vor dem Senden: Haiku 5.5, effort `medium` (Nachtrag 0.11.0, Probe 2026-10-07, Claude Code 2.1.291, 13 Fälle × 2).
 * Ohne den Autonom-Fall (Stufe seit 0.15.0 entfernt) 24/24 in ≤ 6 s (Median 3,1 s), JSON 26/26, Urteil wie Sonnet in 91 %, ≈ 0,0009 $ je Prüfung (Sonnet
 * 0,012 $). Volle ID: der Alias `haiku` war in 2.1.291 noch Haiku 4.5 (seit 2.1.293 Haiku 5.5, Nachtrag 0.14.1); die volle ID bleibt
 * eindeutig, egal wie eine Version den Alias auflöst. Haiku 5.5 denkt immer, das zählt gegen `maxTokens`
 * (bis ≈ 1 200 Ausgabe-Tokens gemessen), daher 2000. `high` lag bei 21/26 in ≤ 6 s, `low` urteilte gleich gut, aber `medium`
 * ist die im Nachtrag bevorzugte Stufe.
 */
export const CHECK = { model: HAIKU, effort: 'medium', maxTokens: 2000, timeoutMs: 6000 } as const

/**
 * Modell-Tipp (Ausbau 0.18.0, Verhalten 3 und 4): Urteil über einen Auftrag an einen Subagenten oder einen neuen Chat, ob er auf
 * einem günstigeren Modell laufen kann. Haiku 5.5 wie CHECK, effort nach Probe P1 (Bau 0.18.0 in SPEC.md).
 */
export const RATE = { model: HAIKU, effort: 'low', maxTokens: 800, timeoutMs: 6000 } as const

/**
 * Skill-Katalog (Ausbau 0.25.0, Verhalten 2): passt ein Katalog-Eintrag, den der Stichwort-Vorfilter fand, zur Nachricht? Haiku 5.5,
 * effort `low`, 4 s. Probe P2 (2026-11-09, 117 Aufrufe): Ausgabe samt Denken bis 667 Tokens, daher 1000; Dauer Median ≈ 1,3 s, max 4,8 s
 * (1 von 60 über 4 s, dann ohne Vorschlag) (SPEC „Bau 0.25.0“).
 */
export const CATALOG = { model: HAIKU, effort: 'low', maxTokens: 1000, timeoutMs: 4000 } as const

/**
 * sidekick-Chat im Seitenfenster (Ausbau 0.30.0, E3, Verhalten 3): SONNET, effort `low`, 1500 Tokens, 60 s, abbrechbar über `signal`.
 * Eine einzelne Anfrage ohne Werkzeuge (E8).
 */
export const CHAT = { model: SONNET, effort: 'low', maxTokens: 1500, timeoutMs: 60000 } as const

/** Zielmodelle des Modell-Tipps (E3): volle ID für `turn.step`, `start_session` und `agent.spawn` (nimmt Alias oder volle ID, 2.1.331 types:627). */
export const TIP_TARGETS = {
  haiku: { id: HAIKU },
  sonnet: { id: SONNET },
} as const
export type TipTarget = keyof typeof TIP_TARGETS

/** Übergabe für „Neuer Chat mit Übergabe“ (Probe 2026-10-06: 8 s, 781 Ausgabe-Tokens). */
export const HANDOFF = { model: SONNET, effort: 'medium', maxTokens: 3000, timeoutMs: 45000 } as const

const NAMES: readonly [string, string][] = [
  ['fable', 'Fable'],
  ['mythos', 'Mythos'],
  ['opus', 'Opus'],
  ['sonnet', 'Sonnet'],
  ['haiku', 'Haiku'],
]

/** Kurzer Name für Texte: `claude-sonnet-5-5` → `Sonnet`. */
export function modelName(model: string): string {
  const id = priceFor(model).id
  return NAMES.find(([k]) => id.startsWith(k))?.[1] ?? id
}

/** Name mit Version für /savings: `claude-sonnet-5-5` → `Sonnet 5.5`, `claude-haiku-4-5-20251001` → `Haiku 4.5`. */
// Aus der ID selbst, nicht aus der Preistabelle: Ein neues Modell (z. B. `claude-haiku-5`) soll nicht als „Haiku 4.5“ erscheinen.
export function modelLabel(model: string): string {
  const id = String(model || '').toLowerCase().trim().replace(/^claude-/, '').replace(/\[.*?\]/g, '').replace(/-\d{8}$/, '')
  const [fam = '', ...ver] = id.split('-')
  const name = NAMES.find(([k]) => k === fam)?.[1] ?? (fam ? fam[0]!.toUpperCase() + fam.slice(1) : '?')
  return ver.length && ver.every((x) => /^\d+$/.test(x)) ? `${name} ${ver.join('.')}` : [name, ...ver].join(' ')
}

/** Deutscher Genitiv: „Sonnets“, aber „Opus’“. */
export const genitiveDe = (name: string) => (/[sßxz]$/i.test(name) ? `${name}’` : `${name}s`)

export const CHECK_NAME = modelName(CHECK.model)
export const HANDOFF_NAME = modelName(HANDOFF.model)
