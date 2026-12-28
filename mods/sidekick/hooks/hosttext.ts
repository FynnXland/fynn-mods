// sidekick: erkennt, was der Host und nicht der Nutzer geschrieben hat. Reine Logik ohne `$`. Bis 0.33.0 Teil von queue.ts; die
// Warteschlange selbst entfiel mit 0.34.0 (Claude Code reicht Nachrichten während der Arbeit selbst an Claude weiter).

import { isHostText } from './logic.js'

/**
 * Meldung des Hosts am Anfang: in eckigen Klammern (`[Cross-session idle notice]`) oder als Tag mit Attributen
 * (`<cross-session-message from="…">`; `isHostText` erkennt nur Tags ohne Attribute).
 */
const HOST_NOTICE = /^(\[[^\]\n]{0,60}\b(cross-session|notice|notification|message|reminder)\b[^\]\n]{0,60}\]|<[a-z][\w-]*[\s>])/i

/** Vom Host eingefügt, nicht getippt: Tag am Anfang (auch mit Attributen) oder `[… notice …]`. Für die Prüfung. */
export const isHostNote = (text: string) => {
  const s = String(text ?? '').trim()
  return isHostText(s) || HOST_NOTICE.test(s)
}

/**
 * Ohne die `<system-reminder>`-Blöcke, die die Desktop-App vor einen getippten Prompt setzt (Probe P1, 2026-11-08: origin `composer`,
 * Text beginnt mit „<system-reminder>\nLinked sessions now …“). Nur vorn; der Rest bleibt, wie er getippt wurde.
 */
export function stripLeadReminders(text: string): string {
  let s = String(text ?? '')
  for (let i = 0; i < 20; i++) {
    const m = /^\s*<system-reminder>[\s\S]*?<\/system-reminder>/.exec(s)
    if (!m) break
    s = s.slice(m[0].length)
  }
  return s.replace(/^\s+/, '')
}
