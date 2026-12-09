module.exports = () => {
  const vw = innerWidth; const out = [];
  const scrollsX = (el) => { for (let e = el.parentElement; e; e = e.parentElement) { const cs = getComputedStyle(e); if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) return true; } return false; };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let nd;
  while ((nd = tw.nextNode())) { const el = nd.parentElement; if (!el || !nd.textContent.trim()) continue; const b = el.getBoundingClientRect(); if (b.width === 0 || b.bottom < 0 || b.top > innerHeight) continue; if ((b.right > vw + 1 || b.left < -1) && !scrollsX(el)) { out.push(nd.textContent.trim().slice(0, 30) + ' ' + Math.round(b.left) + '..' + Math.round(b.right)); } }
  return out.slice(0, 5);
};
