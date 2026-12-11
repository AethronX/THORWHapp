#!/usr/bin/env python3
"""Generate the app icon, iOS dark/tinted variants, Android adaptive layers,
splash and favicon (D-195).

Mark: a soft green money bag with a gold coin dropping into it, on a clean
white field. It reads as money, wealth and saving in any language, at any
size. Flat-friendly 3D (soft gradients, one highlight), no glow, no text,
no currency symbol.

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

DEFS = '''<defs>
    <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="#EEF4F0"/>
    </linearGradient>
    <linearGradient id="fieldDark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#16221C"/>
      <stop offset="1" stop-color="#0B110E"/>
    </linearGradient>
    <radialGradient id="body" cx="0.36" cy="0.30" r="0.86">
      <stop offset="0" stop-color="#6FDDA6"/>
      <stop offset="0.5" stop-color="#2CB173"/>
      <stop offset="1" stop-color="#127345"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0.72" stop-color="#9BF0C6" stop-opacity="0"/>
      <stop offset="1" stop-color="#9BF0C6" stop-opacity="0.55"/>
    </linearGradient>
    <linearGradient id="neck" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#52CF91"/>
      <stop offset="1" stop-color="#1E9459"/>
    </linearGradient>
    <linearGradient id="tie" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1B8452"/>
      <stop offset="1" stop-color="#0D5533"/>
    </linearGradient>
    <radialGradient id="coin" cx="0.38" cy="0.32" r="0.78">
      <stop offset="0" stop-color="#FFEDB5"/>
      <stop offset="0.55" stop-color="#F4C24E"/>
      <stop offset="1" stop-color="#CE931F"/>
    </radialGradient>
    <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#0B3D2A" stop-opacity="0.26"/>
      <stop offset="1" stop-color="#0B3D2A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shine" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.6"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <mask id="monoCut">
      <rect width="1024" height="1024" fill="#fff"/>
      <rect x="404" y="420" width="216" height="48" rx="24" fill="#000"/>
      <circle cx="512" cy="208" r="44" fill="none" stroke="#000" stroke-width="12"/>
    </mask>
  </defs>'''

# Shapes in a 1024 box; the mark spans y 120..880 so it sits optically centred.
BODY = 'M446 448 C352 488 218 604 218 744 C218 856 344 900 512 900 C680 900 806 856 806 744 C806 604 672 488 578 448 Z'
NECK = 'M340 330 C350 290 400 270 438 300 C456 270 496 262 512 292 C528 262 568 270 586 300 C624 270 674 290 684 330 C672 392 634 424 606 446 L418 446 C390 424 352 392 340 330 Z'


def mark(scale: float) -> str:
    """Full-colour mark."""
    return f'''<g transform="translate(512 512) scale({scale}) translate(-512 -506)">
    <ellipse cx="512" cy="900" rx="282" ry="34" fill="url(#shadow)"/>
    <path d="{BODY}" fill="url(#body)"/>
    <path d="{BODY}" fill="url(#rim)"/>
    <path d="M470 470 C430 560 420 660 440 760" fill="none" stroke="#0F6A3F" stroke-opacity="0.13" stroke-width="14" stroke-linecap="round"/>
    <path d="M560 470 C600 560 614 650 600 740" fill="none" stroke="#0F6A3F" stroke-opacity="0.09" stroke-width="12" stroke-linecap="round"/>
    <ellipse cx="512" cy="470" rx="96" ry="22" fill="#0D5533" opacity="0.28"/>
    <ellipse cx="380" cy="640" rx="78" ry="140" transform="rotate(22 380 640)" fill="url(#shine)"/>
    <path d="{NECK}" fill="url(#neck)"/>
    <ellipse cx="512" cy="330" rx="120" ry="20" fill="#0D5533"/>
    <path d="M366 318 C380 296 410 290 432 304" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="10" stroke-linecap="round"/>
    <rect x="400" y="422" width="224" height="50" rx="25" fill="url(#tie)"/>
    <rect x="428" y="428" width="120" height="10" rx="5" fill="#FFFFFF" opacity="0.22"/>
    <g transform="rotate(-14 512 208)">
      <circle cx="516" cy="214" r="80" fill="#B37E16"/>
      <circle cx="512" cy="208" r="76" fill="url(#coin)"/>
      <circle cx="512" cy="208" r="50" fill="none" stroke="#DDA93A" stroke-width="10"/>
      <ellipse cx="484" cy="178" rx="22" ry="12" fill="#FFFFFF" opacity="0.55" transform="rotate(-30 484 178)"/>
    </g>
    <rect x="404" y="76" width="16" height="58" rx="8" fill="#2CB173" opacity="0.5"/>
    <rect x="610" y="96" width="16" height="44" rx="8" fill="#2CB173" opacity="0.38"/>
  </g>'''


def silhouette(scale: float, ink: str) -> str:
    """One-colour mark for Android monochrome and iOS tinted icons."""
    return f'''<g transform="translate(512 512) scale({scale}) translate(-512 -506)" mask="url(#monoCut)">
    <path d="{BODY}" fill="{ink}"/>
    <path d="{NECK}" fill="{ink}"/>
    <circle cx="512" cy="208" r="76" fill="{ink}"/>
    <rect x="404" y="76" width="16" height="58" rx="8" fill="{ink}" opacity="0.6"/>
    <rect x="610" y="96" width="16" height="44" rx="8" fill="{ink}" opacity="0.45"/>
  </g>'''


def svg(body: str, size: int = 1024) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="{size}" height="{size}">
  {DEFS}
  {body}
</svg>
'''


FIELD = '<rect width="1024" height="1024" fill="url(#field)"/>'
FIELD_DARK = '<rect width="1024" height="1024" fill="url(#fieldDark)"/>'

# name -> (svg, pixel size, transparent?)
ASSETS = {
    # iOS light (also the default icon): opaque, no alpha, as the App Store requires.
    'icon': (svg(FIELD + mark(0.86)), 1024, False),
    # iOS 18 dark: the system draws its own dark field; ship the mark on a dark field.
    'icon-dark': (svg(FIELD_DARK + mark(0.86)), 1024, False),
    # iOS 18 tinted: grayscale on black; the system applies the tint.
    'icon-tinted': (svg('<rect width="1024" height="1024" fill="#000"/>' + silhouette(0.86, '#FFFFFF')), 1024, False),
    # Android adaptive: launcher masks to the inner ~66% — keep the mark in the safe zone.
    'adaptive-fg': (svg(mark(0.6)), 1024, True),
    'adaptive-bg': (svg(FIELD), 1024, False),
    'monochrome': (svg(silhouette(0.6, '#FFFFFF')), 1024, True),
    'splash': (svg(mark(0.9)), 1024, True),
    'favicon': (svg(FIELD + mark(0.92), 48), 48, False),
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
