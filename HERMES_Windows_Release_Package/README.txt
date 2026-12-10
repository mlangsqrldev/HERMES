HERMES — Heritage Metadata Entry System (v1.38.0 · 2026-12-10)
Scholarly Metadata Authoring System for Archaeology & Museums
University of Bonn — Bonn Center for Digital Humanities (BCDH)
Funded by DFG within the NFDI4Objects Consortium
================================================================

Package Contents:
-----------------
1. HERMES_v1.38.0.exe
   - Portable standalone desktop application (single executable, no installation required).
   - Double-click on any 64-bit Windows 10 or Windows 11 PC to launch.
   - The bilingual user manual (DE / EN) is embedded inside the application:
     click "Manual / Handbuch" in the top bar to open it in a separate window.

2. HERMES_Manual.html
   - Standalone bilingual reference manual (DE / EN) for any web browser.

3. hermes.config.example.json
   - Optional institutional drop-in config template. Rename to "hermes.config.json"
     next to HERMES_v1.38.0.exe to pre-enable Repository Plugins (Dataverse/BonnData,
     HeiDATA, DaRUS, GRO.data, Custom Dataverse, or Zenodo) without rebuilding.
   - By default (without config), HERMES runs 100% neutrally in Standalone RFC 8493
     BagIt mode; plugins can also be toggled anytime under Settings -> APIs & Plugins.

Requirements:
-------------
- 64-bit Windows 10 or Windows 11.
- Microsoft Edge WebView2 Runtime (preinstalled on modern Windows 10 / 11).
