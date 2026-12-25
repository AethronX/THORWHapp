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

# D-250 — the Omani arch mark. The arch is the app's own motif (src/ui/ArchMotif.tsx, the home hero): three
# nested arches drawn with ArchMotif's exact curve, sharing one base, each a smooth even step taller than the
# one inside it — a doorway, growth rising symmetrically from the centre, and layered savings. No letterform,
# wallet, coin or chart: nothing borrowed from other finance marks.
MARK_PLACE = 'translate(512 512) scale({s}) translate(-512 -{cy})'


def arch(cx: float, base: float, w: float, h: float, fill: str) -> str:
    """ArchMotif's arch (360 wide, crown y 0, spring y 230), scaled to width w, with straight legs to `base`."""
    k = w / 360
    x0, top = cx - w / 2, base - h
    p = lambda x, y: f'{x0 + x * k:.1f} {top + y * k:.1f}'
    return (f'<path d="M{x0:.1f} {base} L{p(0, 230)} C{p(0, 114)} {p(86, 42)} {p(180, 0)} '
            f'C{p(274, 42)} {p(360, 114)} {p(360, 230)} L{x0 + w:.1f} {base} Z" fill="{fill}"/>')


def flat_mark(scale: float, cut: str = '', gold: str = FLAT_GOLD, shade: str = FLAT_SHADE,
              dots=('#FFE7A3', '#5FD3A3', '#0F513F'), cy: int = 548) -> str:
    """The mark: outer gold arch, then two inner arches stepping down evenly. `cut` kept for compatibility."""
    mid, inner, door = dots
    return f'''<g transform="{MARK_PLACE.format(s=scale, cy=cy)}">
    {arch(512, 800, 500, 560, gold)}
    {arch(512, 800, 356, 420, mid)}
    {arch(512, 800, 212, 280, inner)}
  </g>'''


def flat_silhouette(scale: float, ink: str) -> str:
    """One-colour mark: the arches as rings of one ink (Android monochrome, transparent)."""
    return f'''<mask id="archMono"><rect width="1024" height="1024" fill="#000"/>
    {flat_mark(1, '', '#fff', '#fff', ('#000', '#fff', '#000'))}</mask>
    <g transform="{MARK_PLACE.format(s=scale, cy=548)}"><g transform="translate(512 520) scale(1) translate(-512 -520)"></g></g>
    <rect width="1024" height="1024" fill="{ink}" mask="url(#archMono)" transform="translate(512 512) scale({scale}) translate(-512 -512)"/>'''


def svg(body: str, size: int = 1024, dark: bool = False) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="{size}" height="{size}">
  {defs(dark)}
  {body}
</svg>
'''


FIELD = '<rect width="1024" height="1024" fill="url(#field)"/>'
FIELD_DARK = '<rect width="1024" height="1024" fill="url(#fieldDark)"/>'
S = 1.06

# name -> (svg, pixel size, transparent?)
FLAT_DARK = '#0E1813'
FLAT_FIELD = f'<rect width="1024" height="1024" fill="{FLAT_BG}"/>'

ASSETS = {
    # D-197: the flat bag (F) is the main icon. iOS light is opaque, no alpha, as the App Store requires.
    'icon': (svg(FIELD + flat_mark(S, FLAT_BG)), 1024, False),
    # iOS 18 dark: the same mark on a near-black field.
    'icon-dark': (svg(f'<rect width="1024" height="1024" fill="{FLAT_DARK}"/>' + flat_mark(S, FLAT_DARK), dark=True), 1024, False),
    # iOS 18 tinted: grayscale on black; the system applies the tint.
    'icon-tinted': (svg('<rect width="1024" height="1024" fill="#000"/>' + flat_mark(S, '', '#FFFFFF', '#FFFFFF', ('#8A8A8A', '#FFFFFF', '#000'))), 1024, False),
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
    'icon-alt-gold': (svg('<rect width="1024" height="1024" fill="#101412"/>' + flat_mark(S, '', dots=('#2A2F2C', '#F4BF3A', '#000'))), 1024, False),
    'icon-alt-ivory': (svg('<rect width="1024" height="1024" fill="#F7F3E8"/>' + flat_mark(S, '', '#0F513F', '#0F513F', ('#F7F3E8', '#B9800F', '#000'))), 1024, False),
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
