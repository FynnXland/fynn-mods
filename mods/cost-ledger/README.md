# cost-ledger

A cost ledger across all your chats. After every answer, cost-ledger records what the chat has cost so far (the same value as `/cost`), plus the model calls made by other mods (sidekick, quick-replies …). `/ledger` shows today, 7 days, 30 days and all time, the history of the last 14 days, your projects and your most expensive chats in an overview styled like Claude Code (theme colors). Every amount is a chat's cost plus the model calls other mods made in it. `/ledger here` answers two questions at a glance: what has this project cost, and what share of it is this chat? `/ledger weeks` shows 14 calendar weeks, each bar split by model, and `/ledger models` shows the models' shares, as a ring in the desktop app. Each model family has one color: Opus orange, Sonnet blue, Haiku green, Fable violet, Mythos teal; a second version of the same family in one view gets a spare color (yellow, then light blue). All mod calls together are pink. On a subscription, `/ledger limits` shows how much API value went into the current 5-hour and weekly window and into your subscription month, and estimates how much of the window you used outside the ledger (claude.ai, the mobile app, chats without cost-ledger). With `/ledger sync <folder>` on each of your computers, `/ledger` shows all of them together through a folder they share, such as one in a cloud drive. It is a pure observer: no budget, no intervention, no model calls of its own.

> Texts are English by default; set `language` to `de` for German.

Tested with Claude Code **v2.1.331** · Plugin version **0.12.6** · Requires Claude Code v2.1.318 or later

## Usage

| Input | Effect |
|---|---|
| `/ledger` | Overview, from top to bottom: one sentence on what “API value” means; totals for today, 7 days, 30 days and all time; your plan month and the limits right now; the last 14 days; projects and most expensive chats (30 days); which mods made model calls; and one line on this project and this chat |
| `/ledger here [7\|30\|all]` | This project and this chat. Desktop: a ring with the chat's share of the project, and the project's API value in large type. Terminal: the same numbers with a bar. Default: all time (since recording began) |
| `/ledger weeks` | The overview with the last 14 calendar weeks instead of days, each bar split by model in the colors above; all mod calls form one part (“Mod calls”) |
| `/ledger chats [7\|30\|all]` | The 20 most expensive chats in the period (default 30 days; any number of days from 1 to 3650 works) |
| `/ledger projects [7\|30\|all]` | All projects in the period |
| `/ledger models [7\|30\|all]` | Models: share of the estimated API value (in the desktop app as a ring, in the terminal as bars), answers, input, output and cache tokens (including subagents and mod calls) |
| `/ledger limits` | Subscription limits: the current 5-hour and weekly window (% used, API value, reset time with countdown, projection “100 % ≈ $X”), your subscription month (API value against the plan price, factor, next renewal) and the last 10 five-hour windows with their average. Each window also shows the estimated share used outside the ledger (see below) |
| `/ledger plan <plan> <day\|today> [price]` | Set your plan and billing day: `pro`, `max`, `ultra`, `team` or `enterprise`; day 1–31, or `today` if your plan renewed today; monthly price in $ (comma or dot). Without a price, the list price is used: Pro $20, Max $100, Ultra $200; Team and Enterprise need a price here (`/ledger plan team 14 <price>`). The old names still work: `max5`/`5x` → `max`, `max20`/`20x` → `ultra`. Example: `/ledger plan max 14`. Saved as the settings `plan`, `billingDay` and `planPrice` |
| `/ledger plan` | Show the plan setting and the syntax; `/ledger plan off` sets `plan` to `none` |
| `/ledger sync <folder>` | Turn on sync between your computers through a shared folder (absolute path, spaces allowed), e.g. `/ledger sync <your cloud folder>/cost-ledger`. Run it on every computer with the same folder; step by step under [Sync between devices](#sync-between-devices). Saved as the setting `syncFolder` once the test write worked |
| `/ledger sync` | Sync state: folder, this device's name and ID, the other devices with the time of their last update |
| `/ledger sync name <name>` | Name this device (up to 30 characters); the other devices show its chats under this name. Default: “Device 1a2b” from a random ID. Saved as the setting `deviceName` |
| `/ledger sync off` | Turn sync off. This device's file stays in the folder; cost-ledger never deletes files |
| `/ledger language [de\|en]` | Switch the language of **all** installed fynn-mods at once (clawd-buddy, cost-ledger, limit-bars, prompt-deck, quick-replies, sidekick, tint, tune-strip), one line per mod in the answer; without a value, show each mod's current language. Applies right away: Claude Code reloads each mod it changes. In the desktop app and `claude -p`, where Claude Code lists no plugin settings, it goes through `claude plugin configure` instead (since 0.9.1): saved for the next chat, and right away in the current one after `/reload-plugins` |
| `/ledger reset` | Delete everything on this device, after a confirmation (**Cancel** is recommended and listed first). The plan and sync settings stay; other devices keep their entries |
| `/ledger help` | Help as a table: all commands, the current state (plan, sync, storage used, recording since) and your settings with their values, plus how to change them and how to turn the mod off. Also `/ledger ?` |

German words work as aliases: `hilfe` for `help`, `hier` for `here`, `alle` for `all`, `heute` for `today`, `aus` for `off`. An unknown command word (the first word after `/ledger`) answers with a pointer to `/ledger help`. `/ledger days` is gone; it only showed the overview.

**Help:** `/ledger help` draws a table in the terminal and the desktop app (accent green), with the state as of the moment you ran it. Run it again to see a change. Elsewhere (`claude -p`, VS Code) you get a short Markdown version, which is also what Claude reads.

On a subscription, the overview has two plain lines under the totals: `Plan Ultra since Oct 14: $812.40 API value = 4.1× the $200.00` and `Limits now: 5 h 62 % · week 98 % (/ledger limits)`. Each is left out when there is no data for it.

**`/ledger here`** in detail:

- **This project** is the folder the chat runs in, worked out the same way as for bookings (worktrees count toward the main folder). The number adds up all chats of the project in the period, including their mod calls. Script runs (`claude -p`) do not count toward a project, the same as in `/ledger projects`. With sync on, chats from your other computers count too when their project folder has the same name.
- **This chat** is the current session. Before its first booking it shows “nothing booked yet”.
- **The ring** (desktop) shows the chat's share of the project. A share under 1 % still gets a small visible arc; the number next to it stays exact. In a script run or a chat without a folder there is no project: the large number is the chat, and the ring is left out.
- **“All time”** means since cost-ledger began recording, not since the project began.

**Why `/ledger plan`?** Claude Code does not tell mods which plan you have or when it renews, and cost-ledger never reads your login data. So you set it once. Until then the subscription month shows “Plan not set”.

**What gets counted:**

- **Chats:** after every turn, the difference in `usage().cost.usd`, booked to today. Subagents are included (verified). Remaining costs are booked at session end and before `/ledger`.
- **Mods:** every `$.model.complete` / `fork` / `classify` call by another mod, with count and amount, priced with cost-ledger's own price table (as of 2026-12-28; before 0.12.6, calls on Opus 5.6 were priced like Opus 5 and calls on Fable 5.2 like Fable 5, and amounts booked then stay as they are). `classify` only counts the number of calls. These costs are **not** part of `/cost`. Since 0.8.0 every amount in the overview, `/ledger chats`, `/ledger projects` and `/ledger here` includes the mod calls of that chat; the line “Of that, mod calls” in the overview lists them by mod.
- **Project:** the folder the chat was started in (Claude Code only reports a repository name for repositories on its own allowlist); worktrees under `.claude/worktrees/` count toward the main folder. Runs with `claude -p` are listed as **Script runs**.
- **Chat name:** the session title if Claude Code reports one (the desktop app does not), otherwise the start of your first message (at most 50 characters, without commands; not for `-p` script runs). These 50 characters are kept in the local plugin store. Chats without a message are called **Chat from Oct 6 14:05** (date and time of the first booking).
- **Limit windows:** every answer and every mod call is also credited to the current 5-hour and weekly window, as Claude Code reports them (`usage().rateLimits`: % used and reset time). A window is identified by its reset time. If the window has already reset and no new answer has reported the next one, the amount waits and goes into the next window. `% used` is the highest value seen in the window.
- **Subscription month:** chat and mod costs since the last billing day (from `/ledger plan`), only from chats that saw subscription limits (runs with an API key are left out). Factor = API value ÷ plan price.
- **Collected in advance** (not all shown yet, so later reports have data from today on): per chat and day the number of answers and subagent turns, working time, aborts and errors, most expensive answer, highest context fill, cost per hour, peak of the 5-hour and weekly limits; tokens per mod; the project's Git remote (only `host/owner/repo`).
- **Refreshing:** there is no button (it would need additional rights). The top right shows the timestamp; in the lists and `/ledger limits` also the command to reload. Run the command again for fresh numbers.
- **Models:** tokens of every answer (including subagents) and every mod call, per model. The amount per model is an estimate from the price table; the chat totals above remain the real `/cost` value. Not included in the model view: compaction and Claude Code's internal calls, so the sum over models is slightly below `/cost`.

All amounts are API values. On a subscription they count toward your usage limits, not toward a bill.

## Sync between devices

The ledger lives in the plugin store, and that store stays on one computer. If you use Claude Code on a PC and a laptop, each one only sees its own chats. Sync brings them together: every computer writes its own file into a folder that your cloud drive keeps in sync, and `/ledger` on any of them adds up all files. Sync is **off** until you turn it on; before that cost-ledger reads and writes no files at all.

### What you need

- **A folder that your cloud drive syncs**, present on every computer as a normal folder on a local disk: OneDrive, Dropbox, Google Drive for desktop, iCloud Drive, Syncthing or similar. A network share (`\\server\…`) does not work.
- **cost-ledger 0.7.0 or later on every computer**, installed the same way (`cost-ledger@fynn-mods`; see Installation). For “this project” across computers (`/ledger here`, `/ledger projects`), the other computer needs 0.8.0. A computer still on 0.7.0 syncs as before; its chats appear under its name. To update: `claude plugin update cost-ledger@fynn-mods`.
- If your cloud drive keeps files online-only (OneDrive “Files On-Demand”, Dropbox “online-only”), mark the sync folder as always available offline, so the other devices' files are really on disk.

### Set it up, step by step

The example uses two computers called “PC” and “Laptop”. For more computers, repeat steps 4–5 on each one.

**1. Choose the folder.** Use a new, empty subfolder in your cloud drive, for example `cost-ledger`. You may create it yourself or let step 2 create it. You need its full path on each computer. The path may differ between computers (another drive letter, another user folder); what matters is that your cloud drive syncs it to the same place.

- **Windows:** create the folder in File Explorer, right-click it and choose **Copy as path**. That gives you the full path with drive letter, for example `D:\OneDrive\cost-ledger` or, for OneDrive in your user folder, `C:\…\OneDrive\cost-ledger`. You can paste it with its quotes.
- **macOS:** select the folder in Finder and press <kbd>Option</kbd>+<kbd>Cmd</kbd>+<kbd>C</kbd> (copy path), for example `/Users/<you>/Dropbox/cost-ledger`.
- **Linux:** for example `/home/<you>/Sync/cost-ledger` (Syncthing).

Rules for the path: absolute; on Windows with a drive letter (`D:\…` or `D:/…`); spaces are fine, quotes around the path are optional; no network path, no `..`, not the root of a drive.

**2. Turn sync on, on the PC.** In any Claude Code session on the PC (terminal or desktop app), with the path from step 1:

```text
/ledger sync D:\OneDrive\cost-ledger
```

cost-ledger creates the folder if needed, writes its file `cost-ledger-<id>.json` there right away and answers:

```text
Sync on: <folder> · this device: Device 3f9a · 0 other devices found. /ledger shows all devices from now on.
```

followed by one line on what the file contains. If it answers “Not saved: …” instead, see [When something goes wrong](#when-something-goes-wrong); nothing was changed then.

**3. Name the PC** (optional, but recommended):

```text
/ledger sync name PC
```

Without a name, the other computers show it as “Device 3f9a” (from its random ID). The name can have up to 30 characters. Apart from the random ID, it is the only thing about the device that goes into the file; cost-ledger never uses your computer or user name.

**4. Wait for your cloud drive.** Check on the laptop that `cost-ledger-<id>.json` has arrived in the folder (usually seconds to a minute).

**5. Turn sync on, on the laptop**, with the laptop's path to the same folder (here OneDrive lives on drive `E:`), then name it:

```text
/ledger sync E:\OneDrive\cost-ledger
/ledger sync name Laptop
```

This time the answer ends with “1 other device found”.

**6. Check it.** On the laptop:

- `/ledger sync` lists the PC with the time of its last update and its number of chats:

  ```text
  Sync on: <folder> · this device: Laptop (ID 7c21e0b4)

  • PC: as of Oct 22 14:05, 38 chats
  ```

- `/ledger` shows “2 devices” at the top. The totals, the history and the models include the PC. In the project list, the PC's chats and mod calls appear as one group, “PC (other device)”; in the chat list its chats are called “Chat from …”, because titles are not shared.

Back on the PC, `/ledger` shows “2 devices” as soon as your cloud drive has brought the laptop's file over.

### Everyday use

There is nothing more to do. Each computer writes its file whenever you run `/ledger …`, and after answers at most every 15 minutes. It reads the other files only when you run `/ledger …`. So the other device's numbers are as of its last write plus your cloud drive's delay; `/ledger sync` shows how old each one is. To get the newest numbers from the other computer, run `/ledger` there once.

### Change the name, the folder or turn it off

- **Rename a device:** `/ledger sync name <name>` at any time. The other computers see the new name after the next write and sync.
- **Move to another folder:** run `/ledger sync <new folder>` on every computer. The old file stays in the old folder; delete it there by hand if you no longer need it.
- **Turn sync off:** `/ledger sync off` on that computer. It stops writing and reading; its file stays in the folder, and the other computers keep counting its last state. To remove that device from the others completely, delete its file `cost-ledger-<id>.json` by hand (`/ledger sync` on the device shows its ID). cost-ledger itself never deletes files.
- **`/ledger reset`** clears only this computer's entries and rewrites its file empty. The other computers keep theirs. Sync, the device name and the plan setting stay.
- **Plan setting:** `/ledger plan` stays per computer; set it on each one.

### What the file contains

Amounts per day, limit windows, models and tokens, the total of all mod calls per day (without mod names), and what merging needs: each chat's session ID, the time of its last booking and the hour of its first, the times of the first and last booking in each limit window, and whether it ran in the desktop app, the terminal or a script; plus the device's name and ID. Since 0.8.0 also **the last folder name of each chat's project**, for example `ClaudeMods`: only that one name, **never a path**, no drive and no parent folder. **No mod names, no Git remote, no chat titles or messages.** The sync folder itself is not in the file either. The folder name is left empty when it equals or contains your user name (a folder right in your user directory, say) or when it is a drive root. cost-ledger only knows your user name from paths inside your user folder (for example `/Users/<you>/…`); if all your projects live elsewhere, a folder name that happens to contain it is not detected. Model IDs that are not plain names (a Bedrock ARN, a custom deployment name) are written as “other”. Chats from another device join the project with the same folder name (ignoring case); mod calls from another device appear as one group, “Laptop (other device)”, without mod names, and its chats have no title (“Chat from …”). Tests check the file against paths, `host/owner/repo`, the user name and chat titles.

**Same folder name, same project.** Two different projects whose folders have the same name (say, two folders called `app`) are counted as one project across your computers.

### How the files are merged

- **One file per device:** each computer writes only its own file `cost-ledger-<id>.json` and reads the others. Other files in the folder are ignored, including conflict copies your cloud drive might create (for example `cost-ledger-<id>-PC.json`).
- **No double counting:** chats are merged by their session ID; if the same chat appears twice (for example from a restored backup), only the newest version counts.
- **Nothing gets lost:** if the folder is missing or a file is half-synced, `/ledger` shows your local ledger with a note and uses the last good copy of the other device. Your local ledger never depends on the folder.
- **Retention:** another device's chats older than `keepDays` are not counted; only their own device removes them from its file.

### When something goes wrong

| Message or symptom | Cause | What to do |
|---|---|---|
| `Not saved: “…” is not an absolute local folder …` | Relative path, network path (`\\server\…`), `..`, a drive root, or on Windows a path without a drive letter | Give the full path with drive letter, e.g. `D:\OneDrive\cost-ledger`; File Explorer's **Copy as path** gives it |
| `Not saved: the folder cannot be written (…)` | The drive does not exist, or the folder may not be written | Check the path and that the cloud drive is running; sync stays off until it works |
| `Sync failed: … (the local ledger is unchanged).` in `/ledger` | The folder is gone (drive disconnected, folder renamed or deleted) or the write failed | Reconnect the drive. If the folder was deleted, run `/ledger sync <folder>` again: only that command creates a missing folder |
| `Sync failed: the device file would exceed 4 MiB …` | Very many chats within the retention period | Lower `keepDays` (see Configuration) |
| `1 device not readable right now.` | The other device's file is still being synced, or was written by an incompatible version | Wait for the cloud drive; update cost-ledger on the other computer |
| `No other device yet: …` in `/ledger sync`, or no “2 devices” | The other computer has not run step 5, uses a different folder, or the cloud drive has not synced yet | Run `/ledger sync` on both computers: the folder must be the same cloud folder, and each must list the other. Check that the cloud drive is not paused and the files are available offline |
| `Another device wrote with this device ID (storage copied?) …` | The plugin store was copied from one computer to the other, so both had the same device ID | Nothing; this device switches to a new ID by itself. If a device is counted twice afterwards, delete the leftover file (see Known limitations) |

Sync uses the rights `$.fs.list`, `$.fs.read` and `$.fs.write`, only inside the folder you set and only for files named `cost-ledger-<id>.json` (see [Rights](#rights)).

## Usage outside the ledger

`% used` covers your whole account, while the dollar amounts only come from chats with cost-ledger. `/ledger limits` estimates the gap: cost-ledger takes the completed, fully recorded window with at least 20 % where the most API value per percent went through the ledger, as “how much one percent costs”. For every window it then shows “outside the ledger ≈ 12 % of 40 %” (a percentage-point estimate) and marks past windows with “outside 12 %”. Until there is such a window, it says when the estimate starts.

**Runs in:** terminal and the desktop Code tab (its own rendering at the command line, colors from the theme). Terminal verified with 0.3.x; desktop verified with 0.3.1 on 2026-10-06 (0.3.0 fell back to the Markdown summary there, fixed in 0.3.1). The 0.5.0 views (`/ledger limits`, the limit line) are covered by rendering tests for both surfaces; a visual check is pending. The help table (0.6.0) was checked in the terminal. Sync (0.7.0) was verified with `claude -p` in a real session; its views are covered by rendering tests for both surfaces. `/ledger here` and the reworked overview (0.8.0) were checked in the terminal; the desktop ring is drawn as an image (`Svg`) and was checked in the desktop app on 2026-11-03 (dark theme). The `/ledger models` ring (0.8.1) was checked in the desktop app on 2026-11-04 (dark theme); 0.8.2 fits large totals inside it. In `claude -p` and other surfaces you get the Markdown summary. Claude only reads that summary (at most 10 lines for the views, about 15 for the help), not the rendering.

## Working with limit-bars

Since 0.10.0, cost-ledger shares two numbers with [limit-bars](../limit-bars/README.md), which draws them as a small cost ring in the band above the prompt: what this chat cost and what this project cost, the same numbers as `/ledger here all`. It does so through a session value (`$.state` `cost-ledger.here`) that only cost-ledger writes and any mod may read:

| Field | Meaning |
|---|---|
| `chatUsd` | This chat, including the model calls of other mods made in it |
| `projectUsd` | This project since recording began, including synced devices; `null` when the project is unknown (script run, no folder) |
| `project` | Only the last folder name, as in the sync file (`null` if it would reveal a user name); nothing else of the path |
| `since` | First day of the recording, `YYYY-MM-DD` |
| `devices` | `1` = this device only, `2` or more with sync |

The value is written after every booking (answers, mod calls), at the start of a chat and after `/clear`, `/resume` or a branch, and only when an amount changed by at least a cent; never while drawing. It lives as long as the chat (Claude Code clears it with `/clear`, `/resume` and branching, and cost-ledger writes it again). Reading every chat for the project total takes a while with a large ledger, so cost-ledger reads it once in the background when the chat starts (with sync, also the other devices' files, once) and then adds this chat's bookings; other chats on this computer are picked up every 15 minutes and on every `/ledger`. Without limit-bars nothing reads the value. It is the API value of the usage, not a bill.

## Configuration

Desktop app: **Settings → Plugins → cost-ledger → Settings**. Terminal: `/config` → cost-ledger, or `/plugin configure cost-ledger`.

| Key | Title | Meaning | Default | Command |
|---|---|---|---|---|
| `plan` | Subscription | `none`, `pro`, `max`, `ultra`, `team`, `enterprise`; for the subscription month in `/ledger limits`. `max5` and `max20` are the old names: the mod switches them to `max` and `ultra` at the next start and says so once | `none` | `/ledger plan` |
| `billingDay` | Billing day | Day of the month your plan renews (1 to 31) | 1 | `/ledger plan` |
| `planPrice` | Monthly price ($) | 0 = list price (Pro $20, Max $100, Ultra $200); Team and Enterprise need a price | 0 | `/ledger plan` |
| `dayYellow` | Yellow from ($ per day) | Daily amount (chat + mods) from which the day's value in the history turns yellow | 3 | – |
| `dayRed` | Red from ($ per day) | Daily amount from which it turns red | 8 | – |
| `keepDays` | Keep chats (days) | Chats with no new bookings for this long are deleted by cost-ledger on the next `/ledger` | 365 | – |
| `syncFolder` | Sync folder | Shared folder for [Sync between devices](#sync-between-devices); empty = off | empty | `/ledger sync <folder>`, `/ledger sync off` |
| `deviceName` | Device name | This device's name in the sync; empty = “Device” and an ID | empty | `/ledger sync name` |
| `language` | Language / Sprache | Language of the overview, summary, help and confirmation: `en` or `de` | `en` | `/ledger language` |

Since 0.11.0 the commands and the settings page change the same settings (`pluginConfigs` in your user settings, so they stay on each computer like the ledger). In a terminal session a command applies at once (Claude Code reloads the mod). In the desktop app and `claude -p` it applies in the current chat at once and in other open chats after `/reload-plugins` or in the next chat. Plan, sync folder and device name saved by earlier versions in the plugin store are moved over once at the next start. After an update, run `/reload-plugins` in chats that are already open; until then they keep running the old version with its old values.

**Sync folder from the settings page:** `/ledger sync <folder>` first writes a test file and creates the folder; the settings page only saves the path. cost-ledger checks it the same way (absolute, no network path, no `..`, not a drive root) and does not create a missing folder from there: `/ledger` then names a missing folder, `/ledger sync` an invalid one. A duplicate device ID is handled the same way as before.

## Language

`language` switches all texts the mod shows: the `/ledger` overview and its views, the Markdown summary Claude reads, the help, the reset confirmation, and the formats (`en`: `$14.44`, `Oct 6`, `W41`; `de`: `14,44 $`, `06.10.`, `KW 41`). The default is `en`; set it to `de` for German, or run `/ledger language de` in a terminal session to switch all fynn-mods at once. A change applies to the next `/ledger`. Stored data does not depend on the language.

## Rights

`claude plugin validate` shows:

```text
hooks: session.start, classic.SessionStart, classic.UserPromptSubmit, turn.complete, model.complete, model.fork, model.classify, session.end, command.run{command=ledger}, ui.render{component=CommandOutput, props has {command=ledger}}
calls: $.clock.now, $.command.register, $.config.list, $.config.set, $.fs.list, $.fs.read, $.fs.write, $.process.run, $.session.repo, $.session.root, $.session.surfaces, $.session.usage, $.state.set, $.store.delete, $.store.get, $.store.keys, $.store.set, $.ui.ask, $.ui.log, $.ui.toast
state writes: cost-ledger.here
```

In plain language, the hooks:

- `session.start`: sets the starting point of the chat's cost counter, reads the project, registers `/ledger`.
- `classic.SessionStart`: the chat's ID and title; `/clear`, `/resume` and branching switch the chat without a new start.
- `classic.UserPromptSubmit`: names a chat after the start of your first own message when Claude Code reports no title (at most 50 characters, not for commands or `-p` runs), and finds the chat's ID again after the mod reloads. The prompt itself is neither changed nor stored beyond those 50 characters.
- `turn.complete`: books the chat's cost after every answer.
- `model.complete`, `model.fork`, `model.classify`: see the calls other mods make, to count them (below).
- `session.end`: books the rest when the chat ends.
- `command.run{command=ledger}`: the `/ledger` command.
- `ui.render{component=CommandOutput, props has {command=ledger}}`: draws the overview, the other views and the help in place of the command's text line.

And the calls:

- `$.command.register`: registers `/ledger`.
- `$.session.usage`: reads the chat's cost, without `breakdown`, so no extra request; from the same call the context fill and the rate-limit windows (% used, reset time) for `/ledger limits`. Mod calls use the last reading and do not call it again.
- `$.session.surfaces`: tells desktop, terminal and script runs apart.
- `$.session.repo`, `$.session.root`: the chat's project name; also the Git remote, stored only as `host/owner/repo`, never with credentials.
- `$.store.get/set/keys/delete`: the ledger in the mod's own plugin store, one entry per chat; cleanup and reset; this device's sync ID; moving the plan and sync values saved before 0.11.0 into the settings once. `/ledger help` only reads it (storage used, recording since).
- `$.ui.ask`: confirmation before `/ledger reset`.
- `$.ui.log`: errors go to the debug log (`{to:'debug'}`), never into the transcript.
- `$.ui.toast` (since 0.12.0): one notice when a saved old plan name (`max5`, `max20`) is switched to `max` or `ultra`.
- `$.clock.now`: current date and timestamps.
- `$.config.list`, `$.config.set`: for `/ledger language` (since 0.9.0), which changes nothing but the `language` field of the seven fynn-mods, and since 0.11.0 for `/ledger plan` and `/ledger sync`, which change only cost-ledger's own fields. Other plugins are left alone.
- `$.process.run`: in the desktop app and `claude -p`, for `/ledger language` (since 0.9.1) and for cost-ledger's own fields (since 0.11.0: `claude plugin configure cost-ledger@fynn-mods --values-stdin --json`), and only these commands: `claude plugin list --json` (which fynn-mods are installed and on) and `claude plugin configure <mod>@fynn-mods` with `--json` (read the current language) or `--values-stdin --json` with `{"language":"de"}` or `"en"` for the seven fynn-mods, and with this mod's own fields for this mod only. Needs the `claude` CLI on the PATH of the app. It saves the settings of `cost-ledger@fynn-mods`; if your desktop app loads the mod under another plugin ID (such as `cost-ledger@inline`), that copy keeps its language. An organization policy that blocks `$.process.run` refuses the whole mod. Since 0.12.2 a settings command reads the value back after saving; if another mod overwrote it at the same moment, it saves once more, otherwise it answers “Not saved”. Settings commands save through `claude plugin configure` only when this is the installed copy (its folder is the `readFromFolder` or `installPath` that `claude plugin list` reports); a copy loaded with `--plugin-dir` answers “Not saved: this copy is loaded from another folder …” and changes nothing.
- `$.state.set` (`state writes: cost-ledger.here`, since 0.10.0): the chat and project cost for limit-bars, see [Working with limit-bars](#working-with-limit-bars). Amounts, the first day of recording, the number of devices and the last folder name; no paths, titles or chat contents.
- `$.fs.list`, `$.fs.read`, `$.fs.write`: sync between devices (since 0.7.0). Only inside the folder you set with `/ledger sync <folder>`, and only files named `cost-ledger-<id>.json`: it lists that folder, reads the other devices' files and writes its own. Nothing happens with these rights until you turn sync on. Claude Code cannot restrict these rights to a folder, so cost-ledger enforces it itself, and tests check every path.

The `model.*` hooks only read the result of a call (usage, origin) and pass it on unchanged. No model calls, no network targets; files only for sync, as above. The only process is the `claude` CLI (`claude plugin list` / `claude plugin configure`) for `/ledger language` in the desktop app and `claude -p`.

## Installation

Add the marketplace once, then install the mod:

```bash
claude plugin marketplace add FynnXland/fynn-mods
claude plugin install cost-ledger@fynn-mods
```

Inside a session the same works with `/plugin marketplace add FynnXland/fynn-mods` and `/plugin install cost-ledger@fynn-mods`.
The mod loads in the next session, or after `/reload-plugins`.

**Check:** `/plugin` shows `… mod active · cost-ledger`.

**Update:** `claude plugin update cost-ledger@fynn-mods`, or turn on auto-update for `fynn-mods` under **Marketplaces** in `/plugin`.

**Remove:** disable it under **Installed** in `/plugin`, or run `claude plugin uninstall cost-ledger@fynn-mods`.

**Try it for one session without installing** (from a clone of the repo):

```bash
claude --plugin-dir <path-to-clone>/mods/cost-ledger
```

**Install in user scope** (the default), so the mod records in every project. It only books chats in which it is loaded, and only chats started after installation.

**The plugin store is tied to the plugin ID.** What gets recorded while the mod is loaded via `--plugin-dir` (`cost-ledger_inline-…`) is not visible to the marketplace install (`cost-ledger_fynn-mods-…`), and vice versa.

## Known limitations

- **Only numbers from installation on.** Older chats are missing.
- **Old plan names in the picker.** The settings page and `/config` still offer `max5` and `max20`. They are kept for the switch to `max` and `ultra` (a saved value that is no longer offered would arrive as `none`) and will go in a later version. Picking one switches to the new name at the next start.
- **If the desktop app closes a chat hard** (without `session.end`), the remainder since the last answer is missing. If the chat is resumed later, cost-ledger books that remainder then.
- **`/resume` in the middle of a session** is only covered by a test, not verified in a real session (it cannot be triggered in `-p`). Assumption: `usage().cost` afterwards reflects the resumed chat (as when starting with `--resume`, which is verified). If the counter instead kept running per process, the previous chat's cost would be booked twice onto the resumed one.
- **The cost ring in limit-bars lags behind other chats.** Its project total adds this chat's bookings at once, but costs booked by other chats on this computer show up within 15 minutes (or at the next `/ledger`), and the other devices' costs are read when the chat starts and at every `/ledger`. In a fresh chat the ring appears once cost-ledger has read the ledger in the background, a few seconds with many chats.
- **After the mod reloads** (a module file saved, settings changed, `/ledger language`), cost-ledger only recognizes the session again with the next prompt. Costs in between are booked then; mod calls from that window are missing.
- **Mod amounts are estimates:** tokens × price table; cache writes are priced as 5-minute TTL. Calls that are denied (`deny`) do not count. Haiku 5.5 is priced by prompt length: above 100,000 prompt tokens (input + cache reads + cache writes) the whole call costs five times as much. cost-ledger applies this only to single mod calls (`model.complete`). A chat turn and a `fork` report their responses summed, so their per-model estimate always uses the lower Haiku 5.5 rate and can be too low when a single request in them was over 100,000 tokens.
- **The alias `haiku`:** a mod that calls `$.model.complete({ model: 'haiku' })` gets Claude Haiku 5.5 on Claude Code v2.1.293 and later (verified with v2.1.295), Haiku 4.5 before. The call's result does not say which model answered, so cost-ledger prices `haiku` as Haiku 5.5. On an older Claude Code such calls are booked about ten times too low, and if you point `haiku` elsewhere with `ANTHROPIC_DEFAULT_HAIKU_MODEL`, they are still priced as Haiku 5.5.
- **Haiku 5.5 as the chat model:** the chat amount is Claude Code's own `/cost` value. Claude Code v2.1.291 still priced Haiku 5.5 like Haiku 4.5 (about ten times too much); v2.1.295 prices it correctly.
- **Retention needs use:** Claude Code deletes a plugin's store if no session reads or writes it within `cleanupPeriodDays`. A 365-day retention assumes chats with the mod loaded keep running.
- **Storage:** `$.store` has 4 MiB in total. With the data collected (including the limit windows since 0.5.0), a chat needs about 0.7–1.1 KB per day on which it runs. That is enough for roughly 4,000–6,000 chat-days; with very many `-p` runs, lower `keepDays`. `/ledger` warns from 75 % and reports a write error.
- **Old `/ledger` lines** only show the Markdown summary after the session restarts (the rendering's data lives only in the process memory).
- **Two ledgers:** if the same mod is loaded both by path (`--plugin-dir`) and from the marketplace, each copy keeps its own ledger, because the plugin store is tied to the plugin ID. Chats recorded by one copy do not appear in the other.
- **Chat names in the desktop app:** the desktop app does not report the sidebar title to mods, so cost-ledger uses the start of the first message.
- **Model per turn:** if a turn uses several models, its tokens count toward the model of the last request (that is how `turn.complete` reports it).
- **Limits are per account, dollars are per ledger.** `% used` covers your whole account, including claude.ai, the mobile app and chats where cost-ledger is not loaded. The dollar amounts only come from chats with cost-ledger. The projection “100 % ≈ $X” (API value ÷ % used × 100) and the average over past windows are therefore **estimates**: they come out too low when you also use Claude elsewhere.
- **The first windows are incomplete.** Windows that began before cost-ledger 0.5.0 recorded its first window are marked “from …”. They get no projection and do not count toward the average. The 5-hour history starts with 0.5.0; older days only kept the daily peak of `% used`.
- **Window start is derived.** The start of a window (for labels like “13–18” and for “incomplete”) is the reset time minus 5 hours or 7 days, taken from the window names. The amounts do not depend on it.
- **Mod calls count toward the windows** on the assumption that they use the same login and therefore the same limits. This is not documented.
- **The limits only update with an answer.** Claude Code reports the windows with each API response. After a reset, `/ledger limits` shows “reset passed” until the next answer. Countdowns are as of the moment you ran the command; the view does not refresh by itself.
- **Waiting amounts live in memory.** An amount that waits for the next window (the window had reset, no answer had reported the new one yet) is kept only while the chat runs. If the chat ends first, it is missing from the windows; the daily totals still have it.
- **“Outside the ledger” is a rough estimate and can be off either way.** It assumes one percent costs about the same in every window; a different model mix (Haiku vs. Opus) shifts it. Even the best window contains some usage outside the ledger (the estimate comes out low), while a single unusually cheap-looking window or mod calls booked between two readings of `% used` push it up. Chats from a computer that is not synced count as “outside”.
- **Sync is as fresh as your cloud drive.** The other device's numbers are as of its last write (at most 15 minutes after its last answer, or its last `/ledger`) plus your sync client's delay. `/ledger sync` shows the time of each device's last update.
- **Sync in the desktop app** uses the same file access as the terminal; it is verified in the terminal (`claude -p`) with 0.7.0, a check in the desktop app is pending. Cloud sessions were not tested.
- **Copied plugin store:** if you copy the plugin store from one computer to another, both start with the same device ID. The device that notices it switches to a new ID; the old file then belongs to the other device. In rare cases a leftover file of this device stays in the folder: it adds to the device count, its chats are not counted twice, but after `/ledger reset` they show up again. Delete such a file by hand (`/ledger sync` lists each device with its last update); cost-ledger never deletes files.
- **Mapped network drives:** whether Claude Code treats a drive letter that points to a network share as a network location is not documented. Use a folder your sync client keeps on a local disk.
- **Same folder name, same project** across computers (see What the file contains). Locally a project is still the repository name, or the folder when there is none; a chat from another computer joins it by folder name.
- **The desktop rings are images.** In `/ledger here` the ring and its text have light and dark colors that switch with `prefers-color-scheme`; in `/ledger models` only the text in the middle does, the arcs use approximations of the dark theme colors. Whether that follows the app's theme or the operating system's is not documented; it was checked in the dark theme only.
- **Plan and price are what you set.** cost-ledger does not know your real plan or price; list prices are from Anthropic's pricing pages as of 2026-10-08. Mobile app subscriptions can cost more.
