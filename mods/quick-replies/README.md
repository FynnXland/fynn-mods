# quick-replies

After Claude answers, Claude Code often suggests your next message itself (the grey text in the prompt). quick-replies turns that suggestion into a button in its own pill above Clawd, in the band above the prompt. A click, typing its digit as the first character in an empty prompt, or sending just its digit as a message sends it immediately as your message. Nothing is ever sent automatically. On request (`/replies more on`) a fork of the session fills up to four places in total; Claude Code's own suggestion stays on `1`. Handy for development and debugging, where the answer is often just "yes, do that".

Texts are English by default; set `language` to `de` for German.

Requires Claude Code **2.1.323 or later** · tested with **v2.1.331** · Plugin version **0.8.8**

## Display

| Surface | Look |
|---|---|
| Desktop Code tab | Its own pill with a dimmed rounded border and one blank line above Clawd, the limit bars and the cache ring, which stay unchanged below |
| Terminal | Compact, without border or spacing, above the row with limit-bars and Clawd |

- **Layout:** a single suggestion stands alone in its row. From two suggestions on, **2 × 2** (left `1`/`3`, right `2`/`4`) if the longest label fits into half the width, otherwise one per row. The `layout` setting can force either. In the desktop app the two columns sit close together: the left one is as wide as its longest label, the right one follows right after it.
- **Labels** are at most 40 characters, shortened with `…`. That only affects Claude Code's own suggestion, which is shown in full as grey text in the prompt and is sent in full.
- **The pill only shows** when a turn has finished since your last message, at least one suggestion exists, the prompt is empty and the mod is on. It disappears while Claude is working, while you type, during a survey in the band, while a subagent transcript is open, and after `/clear` until the next answer. Without a pill the band keeps its height; quick-replies never moves Clawd or the bars.
- **Stability:** if suggestions are already shown and you typed or clicked within the last 2 s, newly arriving suggestions wait until 2 s of quiet. If nothing is shown yet, a new suggestion appears at once.
- While sidekick starts a new chat (its handoff box in the band), the pill is hidden. sidekick's other content (its notes and suggestions) stays in its own row on top of the band (sidekick 0.29.0 or later; in 0.28.1 it was at the bottom). While the band is collapsed (ctrl+x ctrl+a) there is no pill either, and a digit stays a digit.
- **One band (since 0.8.0):** since Claude Code 2.1.323 each mod draws its own row. quick-replies draws the pill as its own row and carries a small `AbovePromptList` hook, the same in every band mod from fynn-mods, that puts the rows back into one band. From top to bottom: sidekick's row (0.29.0 or later), tune-strip's bar as its own row, the pill, prompt-deck's button row right above the base row, then one row with limit-bars on the left and Clawd on the right.

**Runs in:** terminal and the desktop Code tab. In `claude -p`, the Agent SDK, VS Code and mobile it draws nothing and makes no model calls.

## Sending

- **Click** a suggestion, or **type its digit** (`1`–`4`) as the first character in an empty prompt: the suggestion is sent right away as your own message. The digit does not end up in the prompt, even if you hold the key a little longer (repeats of the same digit are ignored for a moment). The digits also work as the band's hotkeys.
- **Send just the digit** (`1`–`4`, nothing else, also repeated like `111`) as a message, e.g. when the digit stayed in the prompt: instead of the digit, the suggestion with that number is sent, and the transcript shows its text. This works only for a suggestion the pill has shown since Claude's last answer, while the mod is on, and never for a message typed while Claude is working, with attachments, or from another source (Remote Control, plugins, other sessions). Otherwise the digit is sent as typed. If another hook stops the message, the pill comes back.
- Only on click or key, **never automatically**. A suggestion is sent at most once per turn (click and digit in quick succession send once).
- After `/clear`, a suggestion from the old chat is never sent into the new one.
- If sending fails, a toast shows **Sending failed. Please send it yourself: …** with the text, and the pill comes back.

## Sources

1. **Claude Code's own suggestion** (one per turn) is always on `1`. quick-replies only reads it; the grey suggestion in the prompt stays as it is. Without it (and with `more` off) there is no pill.
2. **More suggestions from a fork** (only with `more` on): after each answer of the main session, quick-replies asks a fork of the session (full chat context, the session's model and prompt cache) for up to four likely next messages. Claude Code's own suggestion always takes place `1`; the fork's move down one place and the fourth is dropped (if it repeats one of them, the fourth stays). If the fork answers first, its four are shown and shift when Claude Code's suggestion arrives (not within 2 s of your last input). A message that starts with `/` runs as a slash command (observed, not documented), so the fork is told to start a suggestion with `/` only when it means to run that command; when a suggestion only talks about a command, the command is put in quotes (“/replies” in `en`, „/replies“ in `de`). The fork is asked to write them in the configured language (`language`), in your voice, short and concrete. Suggestions longer than 40 characters are dropped, not shortened, so nothing is sent that the button does not show. Duplicates are removed (ignoring case and punctuation), and model output is cleaned (control sequences and invisible characters removed; text with hidden Unicode tag characters is dropped). If the fork fails, gives no answer or returns nothing usable, only Claude Code's suggestion remains, without a toast.

The fork only runs after a normal answer of at least 40 characters, not for subagents, aborted or failed turns, and only where the band is drawn. If a new turn starts first, the pending fork is skipped.

**Cost:** `more` is **off by default**. When it is on, every answer triggers one `$.model.fork` of the session, roughly the cost of one short answer, mostly read from the prompt cache. It counts toward your own usage (on a subscription, toward your usage limits). `/replies status` shows what the fork used in the current chat: calls, tokens, the share read from the cache, and an estimate in dollars at API prices (price table copied from cost-ledger, Haiku 5.5 and Sonnet 5.5 as of 2026-10-07, unknown models priced like Opus 5.5). On a subscription that dollar figure is only a yardstick. The count starts over after `/clear`.

## Command

| Command | Effect |
|---|---|
| `/replies` or `/replies status` | On/off, `more` on/off, the current suggestions with their source, fork state, the fork calls in this chat with their estimated cost, how often Claude Code supplied a suggestion in this session, surface, band width and layout |
| `/replies on` · `/replies off` | Turn the suggestions on or off (setting `enabled`) |
| `/replies more on` · `/replies more off` | Turn the extra fork suggestions on or off (setting `more`) |
| `/replies language [de\|en]` | Switch the language of **all** installed fynn-mods at once (clawd-buddy, cost-ledger, limit-bars, prompt-deck, quick-replies, sidekick, tint, tune-strip), one line per mod in the answer; without a value, show each mod's current language. Applies right away: Claude Code reloads each mod it changes. In the desktop app and `claude -p`, where Claude Code lists no plugin settings, it goes through `claude plugin configure` instead (since 0.6.1): saved for the next chat, and right away in the current one after `/reload-plugins` |
| `/replies help` | Help as a table: all commands, how to send a suggestion (click, key, lone digit), the current state of the suggestions and the fork, and your settings with their values, plus how to change them and how to turn the mod off. Also `/replies ?` |

**Help:** `/replies help` draws a table in the terminal and the desktop app (accent violet, the theme's auto-accept color, so it adapts to light and dark), with the state as of the moment you ran it; run it again to see a change. Everywhere else (`claude -p`, the Agent SDK, VS Code, mobile) you get a short Markdown version, which is also what Claude reads. Unknown arguments answer with the usage line and a pointer to `/replies help`.

Since 0.7.0 the commands and the settings page change the same settings. `on`/`off` and `more on|off` save the field in your user settings (`pluginConfigs`). In a terminal session they apply at once (Claude Code reloads the mod). In the desktop app and `claude -p` they apply in the current chat at once and in other open chats after `/reload-plugins` or in the next chat. Values saved by earlier versions in the plugin store are moved over once at the next start. After an update, run `/reload-plugins` in chats that are already open; until then they keep running the old version with its old values.

Known issue: the desktop settings page may show switches that were never saved as on, even when their default is off, and saving the page then turns them on. This plugin stores its off defaults once at the first start, so the page shows them correctly.

## Configuration

Desktop app: **Settings → Plugins → quick-replies → Settings**. Terminal: `/config` → quick-replies, or `/plugin configure quick-replies`.

| Key | Title | Meaning | Default | Command |
|---|---|---|---|---|
| `enabled` | Show suggestions | The suggestion pill above Clawd | on | `/replies on\|off` |
| `more` | More suggestions | After each answer a fork of the session adds suggestions, up to four buttons; Claude Code's own stays first. Costs roughly one short answer per answer, mostly from the cache | off | `/replies more on\|off` |
| `layout` | Layout | `auto`: 2 × 2 if the labels fit, otherwise one per row. `grid`: always 2 × 2. `list`: always one per row | `auto` | – |
| `language` | Language / Sprache | Language of the mod's texts and of the fork's suggestions: `en` English, `de` German | `en` | `/replies language de\|en` |

### Language

`language` switches everything the mod writes: the `/replies` output, the help, the command description and the toast. With `more` on, it also sets the language the fork writes its suggestions in. The fork's question itself is always English. Claude Code's own suggestion is not affected; it comes in whatever language Claude Code uses. Default is `en`; set `de` for German, e.g. in `/config` → quick-replies, or run `/replies language de` in a terminal session to switch all fynn-mods at once. Commands and arguments (`on`, `off`, `more on|off`, `language`, `status`, `help`) are English in both languages.

## Rights

`claude plugin validate` shows:

```text
hooks: session.start, turn.start, turn.complete, prompt.suggest, prompt.edit, prompt.submit, command.run{command=replies}, ui.render{component=CommandOutput, props has {command=replies}}, ui.render{component=AbovePrompt}, ui.render{component=AbovePromptList}
calls: $.clock.every, $.command.register, $.config.list, $.config.set, $.model.fork, $.process.run, $.prompt.submit, $.session.id, $.state.get, $.state.set, $.store.get, $.store.set, $.ui.invalidate, $.ui.log, $.ui.resolve, $.ui.toast
state reads: sidekick.status
state writes: quick-replies.band
```

In plain language:

- Hook `prompt.suggest`: reads Claude Code's own suggestion and passes it on unchanged.
- Hook `prompt.edit`: notices whether you are typing; a single digit (or the same digit repeated by a held key) typed into the empty prompt while the pill shows sends that suggestion; further repeats of that digit right afterwards are dropped. Any other input passes through unchanged.
- Hook `prompt.submit`: this hook sees every message you send and could change it. quick-replies only replaces a message that is just a digit `1`–`4` (or the same digit repeated) with the suggestion shown under that number, before the turn starts. Every other message passes through unchanged and is not stored or logged.
- Hooks `turn.start`, `turn.complete`: clear the suggestions when you send, mark when an answer is finished.
- Hook `ui.render` for `AbovePrompt`: draws the pill as quick-replies' own row of the band.
- Hook `ui.render` for `AbovePromptList` (since 0.8.0): arranges the rows of all band mods into one band (shared code `band.ts`); it calls nothing.
- `$.state.get` (`sidekick.status`, since 0.8.0): while sidekick starts a new chat (`handoff`), the pill is hidden. Only that value is read; it holds no chat text.
- Hook `ui.render` for `CommandOutput` of `/replies` (since 0.5.0): draws `/replies help` as a table in place of the command's text line. Other `/replies` output stays text.
- Hook `command.run` and `$.command.register`: the `/replies` command.
- `$.prompt.submit` (as your message): sends a suggestion, only on click or key.
- `$.model.fork`: the extra suggestions, only with `more` on (off by default).
- `$.clock.every`: one-shot timers to start the fork outside the hook and for the 2-s quiet period after input.
- `$.session.id`: suggestions per session; detects `/clear`.
- `$.state.set` (`quick-replies.band`, since 0.6.2): tells tune-strip only whether the suggestion pill is up (`{ shown: true }` or null), so tune-strip knows whether to draw its separator line. No suggestion text. Written outside drawing, only on change.
- `$.store.get`, `$.store.set`: only to move the on/off values saved before 0.7.0 into the settings once; the old entry is then marked as moved (kept for chats still on the old version). Since this version also the key `offDefaults2`: which off switches were already saved as `false` (see the known issue under the settings).
- `$.config.list`, `$.config.set`: for `/replies language` (since 0.6.0), which changes nothing but the `language` field of the seven fynn-mods, and since 0.7.0 for `/replies on|off|more`, which change only quick-replies' own fields. Other plugins are left alone.
- `$.process.run`: in the desktop app and `claude -p`, for `/replies language` (since 0.6.1) and for quick-replies' own fields (since 0.7.0: `claude plugin configure quick-replies@fynn-mods --values-stdin --json`), and only these commands: `claude plugin list --json` (which fynn-mods are installed and on) and `claude plugin configure <mod>@fynn-mods` with `--json` (read the current language) or `--values-stdin --json` with `{"language":"de"}` or `"en"` for the seven fynn-mods, and with this mod's own fields for this mod only. Needs the `claude` CLI on the PATH of the app. It saves the settings of `quick-replies@fynn-mods`; if your desktop app loads the mod under another plugin ID (such as `quick-replies@inline`), that copy keeps its language. An organization policy that blocks `$.process.run` refuses the whole mod. Since 0.7.5 a settings command reads the value back after saving; if another mod overwrote it at the same moment, it saves once more, otherwise it answers “Not saved”. Once per new off switch (store key `offDefaults2`), the installed copy also reads its own unset fields with `claude plugin configure <mod>@fynn-mods --json` and saves those whose default is off as `false` (see the known issue under the settings). Settings commands save through `claude plugin configure` only when this is the installed copy (its folder is the `readFromFolder` or `installPath` that `claude plugin list` reports); a copy loaded with `--plugin-dir` answers “Not saved: this copy is loaded from another folder …” and changes nothing.
- `$.ui.resolve`, `$.ui.invalidate`: draw and redraw the pill. `$.ui.toast`: message when sending fails. `$.ui.log`: errors to the debug log.

No file system, no network, no environment variables, no tokens or credentials. The only process is the `claude` CLI (`claude plugin list` / `claude plugin configure`) for the settings commands in the desktop app and `claude -p`. Other hooks pass the result of the chain on unchanged. Exceptions: the prompt hooks replace a lone digit as described above, `AbovePrompt` returns the pill row, and `AbovePromptList` arranges the rows. If its own drawing fails, there is no pill and the other rows stay.

## Installation

Add the marketplace once, then install the mod:

```bash
claude plugin marketplace add FynnXland/fynn-mods
claude plugin install quick-replies@fynn-mods
```

Inside a session the same works with `/plugin marketplace add FynnXland/fynn-mods` and `/plugin install quick-replies@fynn-mods`.
The mod loads in the next session, or after `/reload-plugins`.

**Check:** `/plugin` shows `… mod active · quick-replies`.

**Update:** `claude plugin update quick-replies@fynn-mods`, or turn on auto-update for `fynn-mods` under **Marketplaces** in `/plugin`.

**Remove:** disable it under **Installed** in `/plugin`, or run `claude plugin uninstall quick-replies@fynn-mods`.

**Try it for one session without installing** (from a clone of the repo):

```bash
claude --plugin-dir <path-to-clone>/mods/quick-replies
```

## Known limitations

- **No suggestion, no pill.** Claude Code does not always provide a suggestion (for example on the first turn or with a cold cache). Then there is no pill, unless `more` is on and the fork delivers something. `/replies status` shows how often Claude Code supplied one in this session.
- **After the mod reloads** (`/replies language`, a settings change in `/config`): the current suggestions and a running fork are dropped (the pill is back with the next answer), and the fork calls, their cost and the Claude Code suggestion count in `/replies status` start over. Earlier `/replies help` tables may show as plain text when redrawn. Settings are kept.
- **Language switch and the command description:** after changing `language` in `/config`, the `/replies` output and the toast switch right away; the description of `/replies` in the command list may only switch in the next session.
- **Messages starting with a digit:** while the pill shows, a message cannot start with a digit from `1` to the number of suggestions; typing it sends the suggestion instead. This also applies to the same digit repeated, whether a held key repeats it or `11` is pasted. A digit after other text, a higher digit, or a digit pasted together with other characters (`12`) stays normal text. Likewise, a message that is only such a digit (or repeated digit) is sent as the suggestion, not as the digit; this also applies when Claude offered numbered options in its answer. Write `1.` or `option 1` to send the number itself.
- **Same digit right after sending:** after a digit has sent a suggestion, the same digit is ignored as the first character of the prompt until about 1.2 s after its last repeat, so a held key does not fill the prompt. The delay is chosen for the longest key-repeat delay Windows offers (1 s); with a longer delay on another system, a repeat may still land in the prompt.
- **Older Claude Code:** 0.8.0 needs Claude Code 2.1.323 or later, where each mod draws its own row. On older versions use 0.7.5.
- **Band mods from fynn-mods on older versions:** the band only looks like one band again when the other band mods (clawd-buddy, limit-bars, prompt-deck, sidekick, tune-strip) are on their Band 2 versions too; an older one draws its own stacked row. Rows of other mods that do not use the shared keys stay in the band, below prompt-deck's row and above the base row.
- **Haiku 5.5 above 100k tokens:** Haiku 5.5 costs five times as much when a request has more than 100,000 prompt tokens. The fork reports only the sum over its requests, so the cost line always uses the lower price. Each fork request carries the whole chat, so in a Haiku 5.5 chat whose context is over 100,000 tokens the estimate is about five times too low.
- **Hover flicker in the desktop app:** next to animated mods in the band (e.g. clawd-buddy's Clawd), the buttons can flicker under the mouse. Clicks still work.
- **Forced 2 × 2 in a narrow window (desktop app):** with `layout: grid` and a narrow window, long labels can push the right column past the frame of the pill. `auto` avoids this: it switches to one suggestion per row when two columns do not fit.

## Changes

- **0.8.8**: prices for Opus 5.6, Sonnet 5.6 and Fable 5.2 in the cost shown by `/replies status`; Opus 5.6 was priced like Opus 5. A version quick-replies does not know yet counts like its family.
- **0.8.7**: desktop app: a tighter pill. Rows are 8 px apart instead of 12 px (`rowGap: 'xs'`), and in the 2 × 2 layout the right column now follows the left one (12 px gap, `columnGap: 'sm'`) instead of starting at half the width. The grey hover area of a suggestion still leaves its neighbours free. The terminal is unchanged.
- **0.8.6**: band.ts: in the desktop app the empty line between band rows is gone (about 12 px, for example between sidekick's hint and tune-strip's bar). Each row now goes through the engine on its own, and the band keeps a small gap, `rowGap: 'xs'`: 8 px in the desktop app, 0 rows in the terminal and VS Code, so those look as before. Update the band mods together (clawd-buddy 0.16.4, limit-bars 0.17.5, prompt-deck 0.1.1, quick-replies 0.8.6, sidekick 0.31.2, tune-strip 0.12.5). No other change.
- **0.8.5**: band.ts: prompt-deck as level 10 above the base row, sidekick back on top (level 50); language switch also covers prompt-deck. Update the band mods together (clawd-buddy 0.16.3, limit-bars 0.17.4, quick-replies 0.8.5, tune-strip 0.12.4, sidekick 0.29.0, prompt-deck 0.1.0). No other change.
- **0.8.4**: desktop app: the grey hover area of a suggestion no longer reaches into the row above it (seen with 3 or 4 suggestions in the 2 × 2 layout). The pill now has a small gap between its rows in both layouts (`rowGap: 'sm'`). The terminal draws no gap and is unchanged.
- **0.8.3**: shared band code learned the bottom row `foot`, so sidekick 0.28.1 can stand under the band row, right above the prompt. Update the band mods together (clawd-buddy 0.16.2, limit-bars 0.17.3, quick-replies 0.8.3, tune-strip 0.12.2, sidekick 0.28.1). No other change.
- **0.8.2**: README: order of the band rows. No other change.

## Credits

The idea of forking the session to ask for more next-message suggestions comes from the community plugin `next-steps` (anthropics/claude-plugins-community). The prompt, output cleaning and everything else are an independent implementation; no code was taken from it.
