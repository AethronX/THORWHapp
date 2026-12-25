#!/usr/bin/env python3
"""Generate the app icon, iOS dark/tinted variants, Android adaptive layers,
splash and favicon (D-195).

Mark (D-247, replaces the D-197 money bag): a flat gold wallet with three
cards fanning up out of its pocket in one smooth motion, closed by an infinity clasp, on the brand's deep green.
Reads as money and modern payments in any language and at any size. No text, no currency symbol, no glow.

Usage (from expo-app/):  python3 scripts/gen-brand.py [path-to-headless-chrome]
Writes SVG sources and PNGs to assets/brand/. PNG rendering needs a headless
Chromium; without one, only the SVGs are written.
"""
import os
import subprocess
import sys
import tempfile

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'brand')
CHROME = sys.argv[1] if len(sys.argv) > 1 else '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'

def defs(dark: bool) -> str:
    # A gold bag: the same in both variants; only the field changes.
    b0, b1, b2 = '#F5D48A', '#D9A23E', '#94661A'
    n0, n1 = '#E9C06A', '#B88528'
    return f'''<defs>
    <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#14624B"/><stop offset="1" stop-color="#0B3D2F"/>
    </linearGradient>
    <linearGradient id="fieldDark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#17211C"/><stop offset="1" stop-color="#0B110E"/>
    </linearGradient>
    <radialGradient id="body" cx="0.34" cy="0.28" r="0.9">
      <stop offset="0" stop-color="{b0}"/><stop offset="0.55" stop-color="{b1}"/><stop offset="1" stop-color="{b2}"/>
    </radialGradient>
    <linearGradient id="neck" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{n0}"/><stop offset="1" stop-color="{n1}"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F3D58A"/><stop offset="1" stop-color="#C08F2C"/>
    </linearGradient>
    <radialGradient id="coin" cx="0.36" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#FFFBEA"/><stop offset="0.5" stop-color="#FFDB5C"/><stop offset="1" stop-color="#F0AE1E"/>
    </radialGradient>
    <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#000000" stop-opacity="0.28"/><stop offset="1" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shine" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.28"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="bodyG" cx="0.34" cy="0.28" r="0.9">
      <stop offset="0" stop-color="#4FB08A"/><stop offset="0.55" stop-color="#1E7A5A"/><stop offset="1" stop-color="#0B4A36"/>
    </radialGradient>
    <linearGradient id="neckG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3A9A74"/><stop offset="1" stop-color="#155F46"/>
    </linearGradient>
    <mask id="flatCut">
      <rect width="1024" height="1024" fill="#fff"/>
      <rect x="398" y="426" width="228" height="50" rx="25" fill="#000"/>
      <circle cx="512" cy="262" r="122" fill="none" stroke="#000" stroke-width="24"/>
      <circle cx="512" cy="262" r="66" fill="none" stroke="#000" stroke-width="16"/>
    </mask>
    <mask id="monoCut">
      <rect width="1024" height="1024" fill="#fff"/>
      <rect x="398" y="426" width="228" height="50" rx="25" fill="#000"/>
      <circle cx="512" cy="272" r="68" fill="none" stroke="#000" stroke-width="14"/>
    </mask>
  </defs>'''


# The D-197 money-bag mark lived here; it is in git history (before D-247).


FLAT_BG, FLAT_GOLD, FLAT_SHADE = '#0F513F', '#F4BF3A', '#D9951C'

# D-247 — the wallet mark: a gold wallet, three cards fanning up out of its pocket in one smooth motion, and an
# infinity clasp (wealth that keeps growing). Flat, one shade per surface, no text, no currency symbol, no glow.
# Every shape is outlined in the colour of the field behind it (`cut`), so overlaps read as clean gaps at any size.
CARD = 'M{x0} {y0} h{w} a44 44 0 0 1 44 44 v{h} a44 44 0 0 1 -44 44 h-{w} a44 44 0 0 1 -44 -44 v-{h} a44 44 0 0 1 44 -44 Z'
INF = 'M0 0 C18 -30 62 -30 62 0 C62 30 18 30 0 0 C-18 -30 -62 -30 -62 0 C-62 30 -18 30 0 0 Z'
MARK_PLACE = 'translate(512 512) scale({s}) translate(-512 -584)'


def card(cx: float, cy: float, angle: float, fill: str, cut: str, gap: int, stripe: str = '', chip: str = '') -> str:
    """A 420 x 260 card centred on (cx, cy), turned by `angle`; its foot sits in the wallet's pocket."""
    body = CARD.format(x0=cx - 166, y0=cy - 130, w=332, h=172)
    chip_el = f'<rect x="{cx - 160}" y="{cy - 34}" width="76" height="56" rx="14" fill="{chip}"/>' if chip else ''
    return f'''<g transform="rotate({angle} {cx} {cy})">
      <path d="{body}" fill="{fill}" stroke="{cut}" stroke-width="{gap}" stroke-linejoin="round"/>
      {f'<rect x="{cx - 201}" y="{cy - 92}" width="402" height="30" fill="{stripe}"/>' if stripe else ''}
      {chip_el}
    </g>'''


def flat_mark(scale: float, cut: str, gold: str = FLAT_GOLD, shade: str = FLAT_SHADE,
              cards=('#D2F4E4', '#83DBB5', '#2DBE8C'), stripe: str = '#0F513F', chip: str = '#F4BF3A', ink: str = '#0F513F') -> str:
    """The wallet mark. `cut` must match the field behind (it draws the gaps between shapes).
    The cards rise in even, smooth steps (same rise, same turn, pale to deep green), and cascade up and to the left in an arc, as if sliding out of the pocket one after another."""
    g = 18
    back, middle, front = cards
    return f'''<g transform="{MARK_PLACE.format(s=scale)}">
    {card(462, 342, -10, back, cut, g)}
    {card(494, 428, -5, middle, cut, g)}
    {card(526, 514, 0, front, cut, g, stripe, chip)}
    <path d="M200 610 Q512 558 824 610 V780 a90 90 0 0 1 -90 90 H290 a90 90 0 0 1 -90 -90 Z" fill="{gold}" stroke="{cut}" stroke-width="{g}" stroke-linejoin="round"/>
    <path d="M200 790 Q512 840 824 790 V780 a90 90 0 0 1 -90 90 H290 a90 90 0 0 1 -90 -90 Z" fill="{shade}"/>
    <rect x="610" y="670" width="232" height="128" rx="64" fill="{shade}" stroke="{cut}" stroke-width="{g}"/>
    <path d="{INF}" transform="translate(712 734) scale(0.86)" fill="none" stroke="{ink}" stroke-width="22" stroke-linejoin="round"/>
  </g>'''


def flat_silhouette(scale: float, ink: str) -> str:
    """One-colour wallet (Android monochrome, transparent): gaps are drawn in black inside a mask."""
    w = '#FFFFFF'
    inner = flat_mark(1, '#000', w, w, (w, w, w), '#000', '#000', '#000')
    return f'''<defs><mask id="walletMono" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="#000"/>{inner}</mask></defs>
  <g transform="translate(512 512) scale({scale}) translate(-512 -512)"><rect width="1024" height="1024" fill="{ink}" mask="url(#walletMono)"/></g>'''


def svg(body: str, size: int = 1024, dark: bool = False) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="{size}" height="{size}">
  {defs(dark)}
  {body}
</svg>
'''


FIELD = '<rect width="1024" height="1024" fill="url(#field)"/>'
FIELD_DARK = '<rect width="1024" height="1024" fill="url(#fieldDark)"/>'
S = 1.0

# name -> (svg, pixel size, transparent?)
FLAT_DARK = '#0E1813'
FLAT_FIELD = f'<rect width="1024" height="1024" fill="{FLAT_BG}"/>'

ASSETS = {
    # D-197: the flat bag (F) is the main icon. iOS light is opaque, no alpha, as the App Store requires.
    'icon': (svg(FLAT_FIELD + flat_mark(S, FLAT_BG)), 1024, False),
    # iOS 18 dark: the same mark on a near-black field.
    'icon-dark': (svg(f'<rect width="1024" height="1024" fill="{FLAT_DARK}"/>' + flat_mark(S, FLAT_DARK), dark=True), 1024, False),
    # iOS 18 tinted: grayscale on black; the system applies the tint.
    'icon-tinted': (svg('<rect width="1024" height="1024" fill="#000"/>' + flat_mark(S, '#000', '#FFFFFF', '#B8B8B8', ('#7A7A7A', '#BDBDBD', '#FFFFFF'), '#000', '#B8B8B8', '#000')), 1024, False),
    # Android adaptive: launcher masks to the inner ~66% — keep the mark in the safe zone.
    # The cut colour equals adaptive-bg, so the transparent foreground still reads as holes.
    'adaptive-fg': (svg(flat_mark(0.64, FLAT_BG)), 1024, True),
    'adaptive-bg': (svg(FLAT_FIELD), 1024, False),
    'monochrome': (svg(flat_silhouette(0.64, '#FFFFFF')), 1024, True),
    # Splash backgrounds (app.json): #0F513F light, #0B110E dark.
    'splash': (svg(flat_mark(0.9, FLAT_BG)), 1024, True),
    'splash-dark': (svg(flat_mark(0.9, '#0B110E'), dark=True), 1024, True),
    'favicon': (svg(FLAT_FIELD + flat_mark(0.98, FLAT_BG), 48), 48, False),
    # Alternate icons (D-247): the same wallet on onyx with gold, and on ivory with a green wallet.
    'icon-alt-gold': (svg('<rect width="1024" height="1024" fill="#101412"/>' + flat_mark(S, '#101412')), 1024, False),
    'icon-alt-ivory': (svg('<rect width="1024" height="1024" fill="#F7F3E8"/>' + flat_mark(S, '#F7F3E8', '#14725A', '#0F513F', ('#FBE7B0', '#F4CB5E', '#E2A72E'), '#0F513F', '#FFF4D6', '#F4BF3A')), 1024, False),
}


def render(src: str, png: str, size: int, transparent: bool) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        html = os.path.join(tmp, 'page.html')
        with open(html, 'w') as f:
            f.write(f'<html><body style="margin:0"><img src="file://{os.path.abspath(src)}" width="{size}" height="{size}"></body></html>')
        cmd = [CHROME, '--no-sandbox', '--hide-scrollbars', f'--window-size={size},{size}', f'--screenshot={os.path.abspath(png)}']
        if transparent:
            cmd.append('--default-background-color=00000000')
        subprocess.run(cmd + [f'file://{html}'], check=True, capture_output=True)


def main() -> None:
    have_chrome = os.path.exists(CHROME)
    for name, (text, size, transparent) in ASSETS.items():
        src = os.path.join(OUT, f'{name}.svg')
        with open(src, 'w') as f:
            f.write(text)
        if have_chrome:
            render(src, os.path.join(OUT, f'{name}.png'), size, transparent)
    print('wrote', ', '.join(ASSETS), '' if have_chrome else '(SVG only: no headless Chromium)')


if __name__ == '__main__':
    main()
