HW Deck
=======

A small dashboard for HWiNFO.

Setup
1. Install HWiNFO (hwinfo.com).
2. Start HW Deck from the Start menu and press Set it up for me. It turns on HWiNFO's sharing and starts it next to the clock.

Good to know
- Closing the window keeps it in the tray. Right-click the tray icon to quit.
- The free HWiNFO stops sharing after 12 hours. HW Deck then offers to restart it. Keep HWiNFO sharing in Settings does that for you before it stops, and opens HWiNFO again after you restart your PC, once HW Deck runs.
- It asks GitHub if there's a new version when it starts, then once a day (Settings can turn that off), and downloads it when you click Update now. Apart from that it only goes online for the speed test, once you turn it on: to Cloudflare, or to LibreSpeed when Cloudflare refuses.
- To update: click Update now in Settings when it says a new version is out. Or paste this into PowerShell again, or run the new installer from the releases page:
  irm https://raw.githubusercontent.com/RodrigoArsenioo/HW-Deck/main/install.ps1 | iex
- Your data is in %APPDATA%\HW Deck. To remove the app: Windows Settings, Apps, HW Deck, Uninstall (your data stays).

Updates: https://github.com/RodrigoArsenioo/HW-Deck
License: MIT (LICENSE). WebView2 SDK license: THIRD-PARTY-NOTICES.txt.
