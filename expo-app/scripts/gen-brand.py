#!/usr/bin/env python3
"""Generate the app icon, iOS dark/tinted variants, Android adaptive layers,
splash and favicon (D-195).

Mark: a deep-green money bag, tied with gold, a gold coin going into its
mouth (saving), with the Omani arch embossed on its face (the app's own
signature). Warm ivory field. Reads as money, wealth and saving in any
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
    # Dark variant lifts the bag so it holds contrast on a near-black field.
    b0, b1, b2 = ('#45B98C', '#1E7D5C', '#0E4A37') if dark else ('#2E9A72', '#16684D', '#0A3D2D')
    n0, n1 = ('#3AAA80', '#1B6E52') if dark else ('#2A9069', '#145A43')
    return f'''<defs>
    <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FDF9F0"/><stop offset="1" stop-color="#F4ECDB"/>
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
      <stop offset="0" stop-color="#FFF0C2"/><stop offset="0.55" stop-color="#EFC35A"/><stop offset="1" stop-color="#C38B21"/>
    </radialGradient>
    <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#3A2E12" stop-opacity="{0 if dark else 0.22}"/><stop offset="1" stop-color="#3A2E12" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shine" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.32"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <mask id="monoCut">
      <rect width="1024" height="1024" fill="#fff"/>
      <rect x="398" y="426" width="228" height="50" rx="25" fill="#000"/>
      <path d="{ARCH}" fill="none" stroke="#000" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="512" cy="282" r="64" fill="none" stroke="#000" stroke-width="14"/>
    </mask>
  </defs>'''


BODY = 'M446 452 C352 492 214 608 214 748 C214 860 342 904 512 904 C682 904 810 860 810 748 C810 608 672 492 578 452 Z'
NECK = 'M340 340 C350 298 400 278 438 308 C456 278 496 270 512 300 C528 270 568 278 586 308 C624 278 674 298 684 340 C672 400 634 430 606 450 L418 450 C390 430 352 400 340 340 Z'
LIP = 'M384 338 C420 368 604 368 640 338 C650 352 654 364 650 376 C606 398 418 398 374 376 C370 364 374 352 384 338 Z'
ARCH = 'M432 812 V672 C432 616 470 580 512 560 C554 580 592 616 592 672 V812'
PLACE = 'translate(512 512) scale({s}) translate(-512 -578)'


def mark(scale: float, dark: bool = False) -> str:
    emboss = '#6FD3AA' if dark else '#3FB488'
    return f'''<g transform="{PLACE.format(s=scale)}">
    <ellipse cx="512" cy="904" rx="290" ry="32" fill="url(#shadow)"/>
    <path d="{BODY}" fill="url(#body)"/>
    <ellipse cx="376" cy="650" rx="74" ry="140" transform="rotate(22 376 650)" fill="url(#shine)"/>
    <path d="{ARCH}" fill="none" stroke="{emboss}" stroke-opacity="0.45" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="{NECK}" fill="url(#neck)"/>
    <ellipse cx="512" cy="338" rx="128" ry="26" fill="#072A1F"/>
    <g transform="rotate(-10 512 282)">
      <circle cx="517" cy="288" r="100" fill="#A8730F"/>
      <circle cx="512" cy="282" r="96" fill="url(#coin)"/>
      <circle cx="512" cy="282" r="64" fill="none" stroke="#D9A537" stroke-width="12"/>
      <ellipse cx="478" cy="244" rx="26" ry="13" fill="#FFFFFF" opacity="0.6" transform="rotate(-32 478 244)"/>
    </g>
    <path d="{LIP}" fill="url(#neck)"/>
    <path d="M392 352 C440 378 584 378 632 352" fill="none" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="8" stroke-linecap="round"/>
    <rect x="398" y="426" width="228" height="50" rx="25" fill="url(#gold)"/>
    <rect x="424" y="434" width="120" height="10" rx="5" fill="#FFFFFF" opacity="0.35"/>
  </g>'''


def silhouette(scale: float, ink: str) -> str:
    """One-colour mark for Android monochrome and the iOS tinted icon."""
    return f'''<g transform="{PLACE.format(s=scale)}">
    <g mask="url(#monoCut)">
      <path d="{BODY}" fill="{ink}"/>
      <path d="{NECK}" fill="{ink}"/>
      <circle cx="512" cy="282" r="96" fill="{ink}"/>
    </g>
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
