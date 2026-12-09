// Runs in the page: objective checks on what is visible in the viewport.
module.exports = () => {
  const vw = innerWidth, vh = innerHeight;
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const c = parse(cs.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; } } let bg = { r: 255, g: 255, b: 255, a: 1 }; if (layers.length && layers[layers.length - 1].a >= 0.99) bg = layers.pop(); for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg); return bg; };
  const inView = (b) => b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < vh && b.right > 0 && b.left < vw;
  const hidden = (el) => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return true; } return false; };
  let words = 0; const sizes = new Set(); let tiny = 0, contrastFail = 0, contrastChecked = 0, truncated = 0, minFont = 99; const fails = [];
  const seen = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let nd;
  while ((nd = tw.nextNode())) {
    const el = nd.parentElement; if (!el || el.closest('[aria-hidden="true"]')) continue;
    const t = nd.textContent.trim(); if (!t) continue;
    const b = el.getBoundingClientRect(); if (!inView(b) || hidden(el)) continue;
    const w = t.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length; words += w;
    if (seen.has(el)) continue; seen.add(el);
    const cs = getComputedStyle(el); const fs = parseFloat(cs.fontSize); sizes.add(Math.round(fs)); minFont = Math.min(minFont, fs); if (fs < 12) tiny++;
    if (el.scrollWidth > el.clientWidth + 1 && cs.textOverflow === 'ellipsis') truncated++;
    const fg = parse(cs.color); const bg = bgOf(el);
    if (fg && bg && /[\p{L}\p{N}]/u.test(t)) {
      const f = fg.a < 1 ? blend(fg, bg) : fg; const L1 = lum(f), L2 = lum(bg); const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const large = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700); contrastChecked++;
      if (cr < (large ? 3 : 4.5)) { contrastFail++; if (fails.length < 4) fails.push(`${t.slice(0, 24)} (${cr.toFixed(2)})`); }
    }
  }
  const tappable = [...document.querySelectorAll('[role="button"],[role="link"],[role="radio"],[role="switch"],[role="checkbox"],[role="tab"],a,button,input,textarea')];
  let taps = 0, under24 = 0, under44 = 0, unlabeled = 0; const small = []; const mid = [];
  for (const el of tappable) {
    const b = el.getBoundingClientRect(); if (!inView(b) || hidden(el)) continue; taps++;
    const nm = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('data-testid') || '').trim().slice(0, 28); const sz = `${Math.round(b.width)}x${Math.round(b.height)}`; if (Math.min(b.width, b.height) < 24) { under24++; small.push(nm + ' ' + sz); } else if (Math.min(b.width, b.height) < 44) { under44++; if (mid.length < 6) mid.push(nm + ' ' + sz); }
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim(); if (!name) unlabeled++;
  }
  const overflowX = document.documentElement.scrollWidth > vw + 1;
  return { words, fontSizes: [...sizes].sort((a, b) => a - b), minFont: minFont === 99 ? null : minFont, tiny, contrastChecked, contrastFail, fails, truncated, taps, under24, under44, unlabeled, overflowX, small, mid };
};
