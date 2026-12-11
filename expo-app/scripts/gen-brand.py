#!/usr/bin/env python3
"""Generate the app icon, iOS dark/tinted variants, Android adaptive layers,
splash and favicon (D-195).

Mark: a gold money bag tied with deep green, a gold coin going into its
mouth (saving), on the brand's deep-green field. Reads as money, wealth and saving in any
language and at any size. No text, no currency symbol, no glow.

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
    <mask id="monoCut">
      <rect width="1024" height="1024" fill="#fff"/>
      <rect x="398" y="426" width="228" height="50" rx="25" fill="#000"/>
      <circle cx="512" cy="272" r="68" fill="none" stroke="#000" stroke-width="14"/>
    </mask>
  </defs>'''


BODY = 'M446 452 C352 492 214 608 214 748 C214 860 342 904 512 904 C682 904 810 860 810 748 C810 608 672 492 578 452 Z'
NECK = 'M340 340 C350 298 400 278 438 308 C456 278 496 270 512 300 C528 270 568 278 586 308 C624 278 674 298 684 340 C672 400 634 430 606 450 L418 450 C390 430 352 400 340 340 Z'
LIP = 'M384 338 C420 368 604 368 640 338 C650 352 654 364 650 376 C606 398 418 398 374 376 C370 364 374 352 384 338 Z'
PLACE = 'translate(512 512) scale({s}) translate(-512 -578)'


def mark(scale: float, dark: bool = False, green: bool = False) -> str:
    """The icon mark. green=True: the green bag with a gold tie (alternate icon for store A/B tests, D-196)."""
    body, neck = ('bodyG', 'neckG') if green else ('body', 'neck')
    mouth, tie = ('#0A3A2B', '#D9A23E') if green else ('#5E4310', '#0B3D2F')
    return f'''<g transform="{PLACE.format(s=scale)}">
    <ellipse cx="512" cy="904" rx="290" ry="32" fill="url(#shadow)"/>
    <path d="{BODY}" fill="url(#{body})"/>
    <ellipse cx="376" cy="650" rx="74" ry="140" transform="rotate(22 376 650)" fill="url(#shine)"/>
    <path d="{NECK}" fill="url(#{neck})"/>
    <ellipse cx="512" cy="338" rx="128" ry="26" fill="{mouth}"/>
    <g transform="rotate(-10 512 272)">
      <circle cx="519" cy="280" r="110" fill="#5E4310"/>
      <circle cx="512" cy="272" r="104" fill="url(#coin)" stroke="#6B4A0C" stroke-width="10"/>
      <circle cx="512" cy="272" r="68" fill="none" stroke="#E7A928" stroke-width="12"/>
      <ellipse cx="474" cy="230" rx="28" ry="13" fill="#FFFFFF" opacity="0.6" transform="rotate(-32 474 230)"/>
    </g>
    <path d="{LIP}" fill="url(#{neck})"/>
    <rect x="398" y="426" width="228" height="50" rx="25" fill="{tie}"/>
  </g>'''


def silhouette(scale: float, ink: str) -> str:
    """One-colour mark for Android monochrome and the iOS tinted icon."""
    return f'''<g transform="{PLACE.format(s=scale)}">
    <g mask="url(#monoCut)">
      <path d="{BODY}" fill="{ink}"/>
      <path d="{NECK}" fill="{ink}"/>
      <circle cx="512" cy="272" r="104" fill="{ink}"/>
    </g>
  </g>'''


FLAT_BG, FLAT_GOLD, FLAT_SHADE = '#0F513F', '#E9B949', '#C9962F'


def flat_icon() -> str:
    """Alternate icon F (D-196): the same bag drawn flat with one shade, on a flat green field."""
    return f'''<rect width="1024" height="1024" fill="{FLAT_BG}"/>
  <g transform="{PLACE.format(s=1.0)}">
    <path d="{BODY}" fill="{FLAT_GOLD}"/>
    <path d="M578 452 C672 492 810 608 810 748 C810 860 682 904 512 904 C640 880 720 820 720 720 C720 610 650 500 578 452 Z" fill="{FLAT_SHADE}"/>
    <path d="{NECK}" fill="{FLAT_GOLD}"/>
    <path d="M586 308 C624 278 674 298 684 340 C672 400 634 430 606 450 L560 450 C600 420 640 380 586 308 Z" fill="{FLAT_SHADE}"/>
    <rect x="398" y="426" width="228" height="50" rx="25" fill="{FLAT_BG}"/>
    <circle cx="512" cy="262" r="124" fill="{FLAT_BG}"/>
    <circle cx="512" cy="262" r="100" fill="#FFD966"/>
    <circle cx="512" cy="262" r="58" fill="none" stroke="{FLAT_SHADE}" stroke-width="16"/>
  </g>'''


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
ASSETS = {
    # iOS light (also the default icon): opaque, no alpha, as the App Store requires.
    'icon': (svg(FIELD + mark(S)), 1024, False),
    # iOS 18 dark: a lifted bag on a near-black field.
    'icon-dark': (svg(FIELD_DARK + mark(S, dark=True), dark=True), 1024, False),
    # iOS 18 tinted: grayscale on black; the system applies the tint.
    'icon-tinted': (svg('<rect width="1024" height="1024" fill="#000"/>' + silhouette(S, '#FFFFFF')), 1024, False),
    # Android adaptive: launcher masks to the inner ~66% — keep the mark in the safe zone.
    'adaptive-fg': (svg(mark(0.64)), 1024, True),
    'adaptive-bg': (svg(FIELD), 1024, False),
    'monochrome': (svg(silhouette(0.64, '#FFFFFF')), 1024, True),
    'splash': (svg(mark(0.9)), 1024, True),
    'splash-dark': (svg(mark(0.9, dark=True), dark=True), 1024, True),
    'favicon': (svg(FIELD + mark(0.98), 48), 48, False),
    # Alternate icons for App Store product-page tests (D-196); bundled by plugins/withAlternateIcons.js.
    'icon-alt-flat': (svg(flat_icon()), 1024, False),
    'icon-alt-ivory': (svg('<rect width="1024" height="1024" fill="#F7F3E8"/>' + mark(S, green=True)), 1024, False),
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
