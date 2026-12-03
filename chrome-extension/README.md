# The People Meet — WP Audit & Engineering Copilot (Chrome extension)

Manifest V3. Two jobs, both privacy-first:

1. **Site audit** — one click reads public page signals on whatever site you are
   viewing: WordPress/WooCommerce detection, theme and plugin inventory,
   page builder, jQuery version, exposed core version, mixed content,
   third-party origin count, SEO signals (title/meta description/H1/canonical/
   robots/Open Graph/JSON-LD validity, image alt coverage, lazy-loading),
   and a 0–100 score with actionable fixes. Runs entirely in the page; nothing
   is uploaded.
2. **AI copilot** — Chrome Built-in AI (Gemini Nano) streaming answers about
   the page and the findings. Requires Chrome 138+ and the on-device model
   (`chrome://components` → *Optimization Guide On Device Model* → Update).
   `sidepanel.js` calls `LanguageModel.availability()` first, shows the
   download progress when the state is `downloadable`/`downloading`, and
   streams via `promptStreaming()`. Without the model the panel falls back to
   a Teams handoff — never a dead end.

## Load unpacked (dev)

1. `chrome://extensions` → enable **Developer mode** (top right).
2. **Load unpacked** → select this `chrome-extension/` directory.
3. Pin the toolbar icon; clicking it opens the side panel (also right-click
   the toolbar icon → “Open side panel”).

## Files

| file | role |
|---|---|
| `manifest.json` | MV3: sidePanel, scripting, storage, all-urls content script |
| `background.js` | action click → side panel, welcome tab on install |
| `sidepanel.html` / `sidepanel.js` | audit render + Gemini Nano streaming copilot |
| `content.js` | WordPress tech-stack + SEO diagnostics (DOM reads only) |
| `styles.css` | 2026 glass/hairline panel design |
| `icons/` | 16/48/128 PNG toolbar icons |

The handoff links point at the live site (`services/security.html` for the
Deep WordPress Audit, the emergency landing page for the $49 fix).