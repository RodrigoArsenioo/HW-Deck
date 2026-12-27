# HW Deck

A small dashboard for HWiNFO. Pick your sensors, give them warning lines, and it keeps an eye on them, even from the tray.

**[Try it in your browser](https://rodrigoarsenioo.github.io/HW-Deck/)**, nothing to install.

![HW Deck](docs/screenshots/overview.png)

## Install

1. Install [HWiNFO](https://www.hwinfo.com/download/), the free program HW Deck gets its numbers from.
2. Paste this into PowerShell:

   ```
   irm https://raw.githubusercontent.com/RodrigoArsenioo/HW-Deck/main/install.ps1 | iex
   ```

   Or run the `.msi` from [Releases](https://github.com/RodrigoArsenioo/HW-Deck/releases/latest). Windows warns because it isn't signed: More info, then Run anyway.

3. Open HW Deck and press **Set it up for me**. It turns on HWiNFO's sharing and starts it next to the clock.

Windows 10 and 11, 64-bit.

## Use

- It starts with a layout made from your PC's sensors, and a short guide shows you around (**F1** brings it back).
- The **...** menu has the three views (Tiles, Overview, Grid) and Edit layout.
- Click a cell to see its graph. In Edit layout, click one to give it warning lines.
- The bell shows past warnings, the gamepad your game sessions, the pulse line Task Manager.
- Customize, in the **...** menu, sets how it looks.
- Settings has the rest.

## Good to know

- The free HWiNFO stops sharing after 12 hours. **Keep HWiNFO sharing**, in Settings, restarts it for you, and opens it again after you restart your PC, once HW Deck runs.
- No account, no tracking. It only contacts GitHub for updates, and Cloudflare for the speed test once you turn it on (LibreSpeed when Cloudflare refuses).
- Your data is in `%APPDATA%\HW Deck`.
- What changed in each version: [CHANGELOG.md](CHANGELOG.md).
- Not made by or affiliated with HWiNFO.

## Build

```
powershell -ExecutionPolicy Bypass -File scripts\fetch-deps.ps1
powershell -ExecutionPolicy Bypass -File scripts\build.ps1
```

More in [docs/DEVELOPING.md](docs/DEVELOPING.md). License: MIT.
