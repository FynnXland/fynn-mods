// Texte von prompt-deck, en (Standard) und de (userConfig `language`, release/I18N.md). Wortgleich aus sidekick 0.28.1 übernommen
// (hooks/i18n.ts `pr`, `bt`, `q.btn`, Hilfe), wo sie passen; „sidekick:“ heißt hier „prompt-deck:“, `/sidekick save|prompts|forget|buttons`
// heißen `/deck save|list|forget|buttons`.
export type Lang = 'en' | 'de'

let LANG: Lang = 'en'

/** Sprache aus userConfig setzen; Unbekanntes wird en. */
export function setLang(v: unknown): Lang {
  LANG = v === 'de' ? 'de' : 'en'
  return LANG
}

export const lang = (): Lang => LANG

const P = '/p '

const de = {
  cmdDeck: 'prompt-deck: gespeicherte Prompts und Knöpfe über dem Eingabefeld',
  unknownArg: (a: string) => `Unbekannt: „${a}“. Alle Befehle: \`/deck help\``,
  pr: {
    saveUsage: 'So geht es: `/deck save <name>` speichert deine letzte Nachricht in diesem Chat, `/deck save <name> <text>` den Text.',
    nameInvalid: (n: string, s: string) => `„${n}“ geht nicht als Name: nur a–z, 0–9 und -, höchstens 24 Zeichen.${s ? ` Vorschlag: \`${s}\`` : ''}`,
    nameOwn: (n: string, s: string) => `${P}${n} gibt es schon.${s ? ` Frei wäre: \`${s}\`` : ''}`,
    full: (max: number) => `Schon ${max} gespeicherte Prompts. Erst einen löschen: \`/deck forget <name>\``,
    noLast: 'In diesem Chat finde ich keine eigene Nachricht zum Speichern. Mit Text: `/deck save <name> <text>`',
    savedCmd: (name: string, replaced: boolean, button: boolean) =>
      `${replaced ? `✓ ${P}${name} überschrieben.` : `✓ Gespeichert als ${P}${name}.`} ${button ? 'Mit Knopf.' : 'Nur als Befehl (höchstens 4 Knöpfe).'} Ansehen und ändern: \`/deck list\``,
    savedFrom: (name: string, button: boolean) => `Gespeichert als ${P}${name}${button ? ', mit Knopf' : ', ohne Knopf'}. Ansehen und ändern: \`/deck list\``,
    forgotten: (name: string) => `✓ ${P}${name} gelöscht.`,
    cmdP: 'prompt-deck: gespeicherten Prompt senden (/p <name>)',
    pUsage: (names: readonly string[]) => (names.length ? `Senden: \`/p <name>\` · gespeichert: ${names.map((n) => `\`${n}\``).join(', ')} · Liste: \`/deck list\`` : 'Noch keine gespeicherten Prompts. Speichern: `/deck save <name>`'),
    unknownName: (name: string) => `Keinen gespeicherten Prompt „${name}“. Alle: \`/deck list\``,
    listEmpty: 'Noch keine gespeicherten Prompts. Speichern: `/deck save <name>` (deine letzte Nachricht) oder `/deck save <name> <text>`.',
    listHead: (n: number, max: number) => `**Gespeicherte Prompts** · ${n} von ${max}`,
    listCols: '| Befehl | Anfang | Knopf |',
    listFoot: 'Senden: `/p <name>` · ganzer Text: `/deck show <name>` · Knopf: `/deck <name> on` bzw. `off` · löschen: `/deck forget <name>`',
    on: 'an',
    off: 'aus',
    detail: (name: string, button: boolean, from: 'auto' | 'manual') => `**${P}${name}** · Knopf ${button ? 'an' : 'aus'} · ${from === 'auto' ? 'von sidekick vorgeschlagen' : 'selbst gespeichert'}`,
    buttonSet: (name: string, on: boolean, shown: boolean) => (on ? (shown ? `✓ ${P}${name} hat jetzt einen Knopf.` : `✓ Knopf für ${P}${name} an. Sichtbar sind nur die ersten 4.`) : `✓ ${P}${name} ohne Knopf, nur als Befehl.`),
    sent: (name: string) => `${P}${name} gesendet`,
    queued: (name: string) => `${P}${name} kommt nach der aktuellen Antwort`,
    already: (name: string) => `${P}${name} ist schon unterwegs`,
    deleted: (name: string) => `${P}${name} wurde gelöscht. Neu speichern: \`/deck save ${name}\``,
    notByPlugin: 'prompt-deck: `/p` sendet nur, wenn du es selbst tippst oder klickst. Nichts gesendet.',
    refusedPlugin: (who: string) => `prompt-deck nimmt Befehle von anderen Plugins nur von sidekick an (\`save\`), nicht von ${who}. Nichts geändert.`,
    noSession: (name: string) => `${P}${name} geht nur in einer laufenden Session (Terminal oder Desktop), nicht mit \`-p\`. Nichts gesendet.`,
    submitFailed: (name: string, err: string) => `${P}${name} nicht gesendet: ${err}`,
    btnSend: 'Senden',
    btnButtonOn: 'Knopf an',
    btnButtonOff: 'Knopf aus',
    btnDelete: 'Löschen',
    showUsage: 'So geht es: `/deck show <name>`',
  },
  bt: {
    head: '**Knöpfe über dem Eingabefeld** · Desktop, direkt über limit-bars und Clawd',
    cols: '| Knopf | Schalter | Zustand |',
    on: 'an',
    off: 'aus',
    promptsOn: (n: number, max: number) => `an · ${n} von ${max} Plätzen belegt`,
    visible: 'sichtbar',
    hiddenFull: (max: number) => `nicht sichtbar (nur ${max} Plätze)`,
    hiddenAll: 'nicht sichtbar (Prompt-Knöpfe aus)',
    promptsOffNote: 'Sichtbar erst mit `/deck buttons prompts on`.',
    noPrompts: 'Noch keine gespeicherten Prompts. `/deck save <name>` legt einen an; er steht dann sofort hier und bekommt einen Knopf.',
    foot: 'Umschalten: `/deck buttons prompts on|off` · `<name> on|off` · Einstellungsseite: Prompt-Knöpfe (gilt erst in neuen Chats)',
    footTree: 'Befehle: /deck buttons prompts on|off · <name> on|off · Einstellungsseite gilt erst in neuen Chats',
    btnOn: 'An',
    btnOff: 'Aus',
    already: (title: string, on: boolean) => `${title} ist schon ${on ? 'an' : 'aus'}.`,
    set: (title: string, on: boolean) => `✓ ${title} ${on ? 'an' : 'aus'}.`,
    promptsHint: (on: boolean): string => (on ? 'Die Knöpfe je Prompt gelten wieder wie vorher.' : 'Die Einstellung je Prompt bleibt erhalten.'),
    unknown: (name: string, ids: string) => `Keinen Knopf „${name}“. Vorhanden: ${ids} und die Namen gespeicherter Prompts. Alle: \`/deck buttons\``,
    usage: 'Aufruf: `/deck buttons` · `prompts on|off` · `<name> on|off`',
  },
  help: {
    intro: 'Speichert Prompts, die du immer wieder schickst, und legt sie als Knöpfe über das Eingabefeld: ein Klick sendet.',
    list: 'gespeicherte Prompts als Tabelle mit Senden, Knopf an/aus, Löschen',
    save: 'deine letzte Nachricht in diesem Chat speichern, senden mit /p <name>; mit Text: genau diesen',
    show: 'der ganze Text eines Prompts',
    forget: 'gespeicherten Prompt löschen',
    button: 'Knopf für diesen Prompt an oder aus (höchstens 4 sichtbar)',
    bList: 'Knöpfe über dem Eingabefeld (Desktop): Prompt-Knöpfe und jeder gespeicherte Prompt mit Zustand; Knöpfe An/Aus',
    bSet: 'einen Knopf über dem Eingabefeld an- oder ausschalten (prompts oder der Name eines Prompts); gilt sofort',
    run: 'gespeicherten Prompt sofort als deine Nachricht senden (während einer Antwort danach)',
    help: 'diese Hilfe',
    aliases: 'Auch: /deck ? · /deck prompts (= list)',
    cPromptBtn: '<name>',
    cPromptBtnDoes: 'Knopf eines gespeicherten Prompts (Desktop: über dem Eingabefeld): sendet ihn sofort',
    cButtons: 'Knöpfe über dem Eingabefeld',
    cButtonsDoes: 'welche an sind und warum einer fehlt: /deck buttons; Schalter auch auf der Einstellungsseite (Prompt-Knöpfe)',
    fPrompts: 'Gespeicherte Prompts',
    promptsState: (n: number, b: number) => `${n} gespeichert · ${b} mit Knopf`,
    settings: {
      promptButtons: 'Prompt-Knöpfe',
      language: 'Sprache',
    },
    footerTerminal: 'Einstellungen ändern: /plugin configure prompt-deck · Mod abschalten: /plugin disable prompt-deck',
    footerDesktop: 'Einstellungen ändern: Einstellungen → Plugins → prompt-deck → Einstellungen · Mod abschalten: + → Plugins → Manage plugins',
  },
}

type Texts = typeof de

const en: Texts = {
  cmdDeck: 'prompt-deck: saved prompts and buttons above the prompt',
  unknownArg: (a) => `Unknown: "${a}". All commands: \`/deck help\``,
  pr: {
    saveUsage: 'Usage: `/deck save <name>` saves your last message in this chat, `/deck save <name> <text>` saves the text.',
    nameInvalid: (n, s) => `"${n}" can't be a name: only a–z, 0–9 and -, at most 24 characters.${s ? ` Suggestion: \`${s}\`` : ''}`,
    nameOwn: (n, s) => `${P}${n} already exists.${s ? ` Free: \`${s}\`` : ''}`,
    full: (max) => `Already ${max} saved prompts. Delete one first: \`/deck forget <name>\``,
    noLast: 'No message of yours in this chat to save. With text: `/deck save <name> <text>`',
    savedCmd: (name, replaced, button) =>
      `${replaced ? `✓ ${P}${name} replaced.` : `✓ Saved as ${P}${name}.`} ${button ? 'With a button.' : 'Command only (at most 4 buttons).'} View and change: \`/deck list\``,
    savedFrom: (name, button) => `Saved as ${P}${name}${button ? ', with a button' : ', without a button'}. View and change: \`/deck list\``,
    forgotten: (name) => `✓ ${P}${name} deleted.`,
    cmdP: 'prompt-deck: send a saved prompt (/p <name>)',
    pUsage: (names) => (names.length ? `Send: \`/p <name>\` · saved: ${names.map((n) => `\`${n}\``).join(', ')} · list: \`/deck list\`` : 'No saved prompts yet. Save one: `/deck save <name>`'),
    unknownName: (name) => `No saved prompt "${name}". All: \`/deck list\``,
    listEmpty: 'No saved prompts yet. Save one: `/deck save <name>` (your last message) or `/deck save <name> <text>`.',
    listHead: (n, max) => `**Saved prompts** · ${n} of ${max}`,
    listCols: '| Command | Start | Button |',
    listFoot: 'Send: `/p <name>` · full text: `/deck show <name>` · button: `/deck <name> on` or `off` · delete: `/deck forget <name>`',
    on: 'on',
    off: 'off',
    detail: (name, button, from) => `**${P}${name}** · button ${button ? 'on' : 'off'} · ${from === 'auto' ? 'suggested by sidekick' : 'saved by you'}`,
    buttonSet: (name, on, shown) => (on ? (shown ? `✓ ${P}${name} has a button now.` : `✓ Button for ${P}${name} on. Only the first 4 are shown.`) : `✓ ${P}${name} without a button, command only.`),
    sent: (name) => `${P}${name} sent`,
    queued: (name) => `${P}${name} goes out after the current answer`,
    already: (name) => `${P}${name} is already on its way`,
    deleted: (name) => `${P}${name} was deleted. Save it again: \`/deck save ${name}\``,
    notByPlugin: 'prompt-deck: `/p` only sends when you type or click it yourself. Nothing sent.',
    refusedPlugin: (who) => `prompt-deck takes commands from other plugins only from sidekick (\`save\`), not from ${who}. Nothing changed.`,
    noSession: (name) => `${P}${name} only works in a running session (terminal or desktop), not with \`-p\`. Nothing sent.`,
    submitFailed: (name, err) => `${P}${name} not sent: ${err}`,
    btnSend: 'Send',
    btnButtonOn: 'Button on',
    btnButtonOff: 'Button off',
    btnDelete: 'Delete',
    showUsage: 'Usage: `/deck show <name>`',
  },
  bt: {
    head: '**Buttons above the prompt** · desktop, right above limit-bars and Clawd',
    cols: '| Button | Switch | State |',
    on: 'on',
    off: 'off',
    promptsOn: (n, max) => `on · ${n} of ${max} slots used`,
    visible: 'shown',
    hiddenFull: (max) => `not shown (only ${max} slots)`,
    hiddenAll: 'not shown (prompt buttons off)',
    promptsOffNote: 'Shown only with `/deck buttons prompts on`.',
    noPrompts: 'No saved prompts yet. `/deck save <name>` saves one; it shows up here right away and gets a button.',
    foot: 'Switch: `/deck buttons prompts on|off` · `<name> on|off` · settings page: Prompt buttons (applies in new chats only)',
    footTree: 'Commands: /deck buttons prompts on|off · <name> on|off · the settings page applies in new chats only',
    btnOn: 'On',
    btnOff: 'Off',
    already: (title, on) => `${title} is already ${on ? 'on' : 'off'}.`,
    set: (title, on) => `✓ ${title} ${on ? 'on' : 'off'}.`,
    promptsHint: (on) => (on ? 'The per-prompt buttons apply again as before.' : 'The per-prompt setting is kept.'),
    unknown: (name, ids) => `No button "${name}". Available: ${ids} and the names of saved prompts. All: \`/deck buttons\``,
    usage: 'Usage: `/deck buttons` · `prompts on|off` · `<name> on|off`',
  },
  help: {
    intro: 'Saves prompts you send again and again and puts them as buttons above the prompt: one click sends.',
    list: 'saved prompts as a table with Send, Button on/off, Delete',
    save: 'save your last message in this chat, send it with /p <name>; with text: exactly that',
    show: 'the full text of a prompt',
    forget: 'delete a saved prompt',
    button: 'button for this prompt on or off (at most 4 shown)',
    bList: 'buttons above the prompt (desktop): prompt buttons and every saved prompt with its state; On/Off buttons',
    bSet: 'turn a button above the prompt on or off (prompts or the name of a prompt); applies right away',
    run: 'send a saved prompt right away as your message (during an answer: after it)',
    help: 'this help',
    aliases: 'Also: /deck ? · /deck prompts (= list)',
    cPromptBtn: '<name>',
    cPromptBtnDoes: 'button of a saved prompt (desktop: above the prompt): sends it right away',
    cButtons: 'Buttons above the prompt',
    cButtonsDoes: 'which are on and why one is missing: /deck buttons; switches also on the settings page (Prompt buttons)',
    fPrompts: 'Saved prompts',
    promptsState: (n, b) => `${n} saved · ${b} with a button`,
    settings: {
      promptButtons: 'Prompt buttons',
      language: 'Language',
    },
    footerTerminal: 'Change settings: /plugin configure prompt-deck · Turn the mod off: /plugin disable prompt-deck',
    footerDesktop: 'Change settings: Settings → Plugins → prompt-deck → Settings · Turn the mod off: + → Plugins → Manage plugins',
  },
}

export const T: Readonly<Record<Lang, Texts>> = { en, de }

/** Die Texte der eingestellten Sprache. */
export const t = (): Texts => T[LANG]
