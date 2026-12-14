# The official Omani Rial symbol — source, licence and use (D-230)

**Source of truth:** Central Bank of Oman, https://cbo.gov.om/omrsymbol
**Guidelines:** «Omani Riyal Symbol Guidelines V6.0» —
https://cbo.gov.om/Style%20Library/CBO/downloads/The%20Omani%20Rial%20symbol%20Guideline.pdf
(sha256 `2a654b34b69f6d8c2d7b7e1771ca82d549acffc90924e42daaba8585fa2b608c`)

**Downloaded:** 2026-12-14 from `https://cbo.gov.om/Style%20Library/CBO/downloads/svg.zip`
(2 586 bytes, sha256 `b12d64099998daf223df313df1f2dcb0d8d75603fbf7a98b7d2f397de9e88b06`),
file `The Omani Rial symbol (PDF).svg`, kept here unmodified as
`the-omani-rial-symbol-official.svg` (sha256 `6b62e3ac58f5eebe6dfe52c0973f488f6a0d1cb36663c04430e10ab0976399a8`).
The download was made over verified TLS (the server omits its intermediate certificate, so the public
DigiCert intermediate was fetched from DigiCert and added to the trust bundle; verification was never disabled).

## How the app uses it
- `scripts/gen-omr-paths.js` copies the three path strings (Medium, Light, Bold) **verbatim** from the
  SVG into `src/ui/omr/omrPaths.ts`, with each path's exact bounding box as its `viewBox`.
  Nothing is redrawn, simplified or re-scaled; a test (`__tests__/omrSymbol.test.tsx`) compares the
  app's data with this file byte for byte.
- `src/ui/omr/OmaniRialSign.tsx` draws it with `react-native-svg`: height 0.72 × the font size (the
  height of the digits next to it), width from the official aspect ratio, fill = the text colour of the
  theme (light/dark), never mirrored (RTL or LTR).
- In text, the character U+20C4 is only a placeholder token for the SVG (`T`, `Amount`, form suffixes).
  Amounts, stored values and the currency code «OMR» never depend on it.

## Guideline rules applied (V6.0, pp. 14–16)
| Rule | Implementation |
|---|---|
| Geometry and proportions kept | verbatim path + exact viewBox, width follows height |
| Position: always left of the numeral, all languages | Arabic text is `figure NBSP symbol` (an RTL line puts the symbol on the left); English is `symbol NBSP figure` |
| Spacing: a space between symbol and numeral | no-break space; figure and symbol never wrap apart |
| Direction: symbol keeps its own direction | no transform; drawn in its own coordinate space |
| Alignment: height matches the text | 0.72 × font size = digit height, bottom on the baseline |
| Contrast with the background | takes the text colour of the surface (onSurface / onSurfaceMuted / semantic colours) |

## Unicode U+20C4
The CBO announcement associates the symbol with the code point U+20C4. We do **not** rely on platform
fonts rendering it (current iOS / Android system fonts have no glyph for it), so it is never drawn as text
in the UI. It stays in the app only as an internal placeholder and is never written to stored data or exports.

## Plain-text channels (cannot draw an SVG)
- CSV export: amount and the ISO code `OMR` in separate columns.
- Notifications and share messages carry no amounts (see `domain/notifyPlan.ts`).
- Screen readers: spoken as «ريال عماني» / "Omani rials".
- Where the user chose the classic style in Settings, «ر.ع.» is shown — an opt-in, not a default.

## Licence
The CBO publishes the symbol for public download together with its usage guidelines. No separate licence
text was found on the download page or in the guideline PDF; if the app is distributed commercially the
product owner should confirm the terms of use with the Central Bank of Oman. The previous unofficial
redrawn font (`CurrencyOMR-Regular.ttf`) was removed.
