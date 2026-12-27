# Developing

- `src/` is the Windows app (C#, WinForms): it reads HWiNFO, keeps the history and logs, and hosts the page. One file per part:
  - `Program.cs` (the start, and `AppInfo.Version`), plus `Net.cs`, `History.cs`, `Alerts.cs`, `Elevated.cs` and a few more at the top.
  - `Readings/`: the sensors, HWiNFO and the made-up source (`--fake`).
  - `Games/`: frame rates, game sessions and play time.
  - `Tasks/`: Task Manager: the programs and their use, what starts with Windows, services, and ending or changing a program. A copy started with `--fake` ends and changes nothing.
  - `Phone/`: linking a phone. Off in this version: `Brand.Relay` is empty, so nothing connects.
  - `Window/`: the window (`DeckForm`), one file per area: the page, updates, logs, the every-second tick, and so on.
  - `DeckForm` and `DeckSource` are partial classes with empty `Ext...` hooks (setup, the tick, messages, saving) that HW Deck leaves empty: a fork fills them in files of its own.
- `page/` is the page's source: `page/js/` and `page/css/`, plain JS and CSS, no framework. `scripts/build-page.ps1` joins them, in the order it lists, into `web/deck.js` and `web/deck.css`, so the app still loads one script and one stylesheet. A new file goes into that list. A build of its own (a fork) can add parts without touching it: `page-own/js` and `page-own/css`, each placed by a line of `page-own/order.txt` such as `js mine after internet`.
- `web/` is what the app shows: `index.html` plus the two joined files (made by the build, not kept in git).

## Build

```
powershell -ExecutionPolicy Bypass -File scripts\fetch-deps.ps1
powershell -ExecutionPolicy Bypass -File scripts\build.ps1
.\HWDeck.exe
```

No Visual Studio needed. `--fake` makes up sensors, `--data <dir>` uses another data folder.

## Test

```
powershell -ExecutionPolicy Bypass -File test\run-all.ps1
```

Needs Node 22 or newer. Takes about 40 minutes; its windows stay behind yours.

## Release

1. Bump the version in `src/Program.cs` and `demo/demo.js`.
2. Add it to `CHANGELOG.md`.
3. Push the commit and its tag: `git push origin main v3.0.1`. GitHub builds and publishes it.
