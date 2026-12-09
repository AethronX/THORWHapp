const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const OUT = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let b; try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); }
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar' });
  page.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 160)));
  const tid = id => page.locator(`[data-testid="${id}"]`).first();
  const M = {}; const metrics = require('./audit-metrics.js'); const offscreen = require('./offscreen.js'); const shot = async n => { await sleep(450); await page.screenshot({ path: `${OUT}/${n}.png` }); M[n] = await page.evaluate(metrics); M[n].offscreen = await page.evaluate(offscreen); M[n].offscreen = await page.evaluate(offscreen); require('fs').writeFileSync(`${OUT}/metrics.json`, JSON.stringify(M, null, 1)); console.log('shot', n); };
  const scroll = px => page.evaluate(p => { const d=[...document.querySelectorAll('div')].find(x=>{const s=getComputedStyle(x);return (s.overflowY==='auto'||s.overflowY==='scroll')&&x.scrollHeight>x.clientHeight+5;}); if(d) d.scrollTop += p; }, px);
  const route = async (r, id) => { await page.evaluate(x => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, r); await tid(id).waitFor({ timeout: 25000 }); await sleep(700); };

  await page.goto(process.env.URL);
  // 1-3 onboarding
  await tid('onb.title').waitFor({ timeout: 40000 }); 
  await tid('onb.skip').click();
  await tid('quiz.goal').waitFor();  await tid('quiz.opt.emergency').click();
  await tid('quiz.opt.salary').waitFor(); await tid('quiz.opt.salary').click();
  await tid('quiz.payday.25').waitFor(); await tid('quiz.payday.25').click();
  await tid('quiz.opt.food').waitFor(); await tid('quiz.opt.food').click();
  await tid('quiz.opt.sometimes').waitFor(); await tid('quiz.opt.sometimes').click();
  await tid('setup.income').waitFor();
  await page.locator('[data-testid="setup.income"] input, input[data-testid="setup.income"]').first().fill('1200');
  
  await tid('setup.finish').click();
  await tid('plan.review').waitFor();  await tid('plan.start').click();
  await tid('dashboard').waitFor();

  // Seed a realistic month, including the last few days so the week chart and streak have data.
  await page.evaluate(async () => {
    const c = globalThis.__ctrl; const st = () => c.getState();
    const cats = {}; for (const x of st().categoriesById.values()) if (x.key) cats[x.key] = x.id;
    const now = st().month; const today = st().today.day;
    await c.addIncome(1200000, 'الراتب');
    const rows = [['housing',350,1,'إيجار'],['food',18.75,2,'لولو هايبرماركت'],['transport',12,3,'بنزين'],['food',4.2,4,'قهوة'],
      ['utilities',23.5,5,'فاتورة الكهرباء'],['telecom',12,5,'عمانتل'],['shopping',27.9,6,'ملابس'],['food',31.4,7,'غداء العائلة'],
      ['entertainment',9,8,'نتفليكس'],['food',12.6,9,'مطعم'],['transport',8.5,10,'تاكسي'],['food',22,11,'مطعم'],
      ['health',8,12,'صيدلية'],['food',6.4,13,'قهوة'],['shopping',41,14,'حذاء'],['food',15,15,'لولو هايبرماركت']];
    for (const [k,v,d,n] of rows) if (cats[k]) await c.addExpense({ amountMinor: Math.round(v*1000), categoryId: cats[k], date: { ...now, day: d }, note: n });
    // The last five days, so "last 7 days" and the streak are alive.
    for (let i = 4; i >= 0; i--) {
      const d = Math.max(1, today - i);
      await c.addExpense({ amountMinor: (3 + i) * 1000 + 500, categoryId: cats.food, date: { ...now, day: d }, note: 'قهوة' });
    }
    const prevM = (n) => { let y = now.year, m = now.month - n; while (m < 1) { m += 12; y--; } return { year: y, month: m }; };
    for (const n of [1, 2]) { await c.addExpense({ amountMinor: 9000, categoryId: cats.entertainment, date: { ...prevM(n), day: 8 }, note: 'نتفليكس' }); await c.addExpense({ amountMinor: 12000, categoryId: cats.health, date: { ...prevM(n), day: 3 }, note: 'نادي رياضي' }); }
    await c.addExpense({ amountMinor: 12000, categoryId: cats.health, date: { ...now, day: 3 }, note: 'نادي رياضي' });
    for (const [k,lim] of [['food',200],['transport',80],['shopping',50],['entertainment',20]]) if (cats[k]) await c.setBudget(cats[k], lim*1000);
    await c.addAsset({ name: 'حساب التوفير', kind: 'bank', valueMinor: 2400000, isEstimate: false });
    await c.addAsset({ name: 'ذهب', kind: 'gold', valueMinor: 900000, isEstimate: true });
    await c.addDebt({ name: 'قرض السيارة', remainingMinor: 4800000, annualRatePercent: 4.25, monthlyPaymentMinor: 150000, dueDay: 25 });
    await c.addGoal({ name: 'رحلة العمرة', targetMinor: 600000, targetDate: { year: now.year + 1, month: now.month, day: 1 }, initialSavedMinor: 540000 });
    await c.addGoal({ name: 'سيارة جديدة', targetMinor: 4000000, targetDate: { year: now.year + 2, month: now.month, day: 1 }, initialSavedMinor: 900000 });
    const g = (st().goals || []).find(x => x.name.includes('الطوارئ')); if (g) await c.addContribution(g.id, 650000);
    // A payment due in a few days, for "At a glance".
    await c.addDebt({ name: 'قسط الهاتف', remainingMinor: 240000, annualRatePercent: 0, monthlyPaymentMinor: 20000, dueDay: Math.min(28, today + 3) });
    // The investments ledger: two holdings in two currencies, one without a price.
    await c.addHolding({ name: 'صندوق مؤشر الأسهم', kind: 'fund', currency: 'OMR' });
    await c.addHolding({ name: 'ذهب عيار ٢٤', kind: 'gold', currency: 'OMR' });
    await c.addHolding({ name: 'Global ETF', kind: 'fund', currency: 'USD' });
    const H = (n) => st().holdings.find(h => h.name === n).id;
    const M = 1000000;
    await c.addHoldingTx({ holdingId: H('صندوق مؤشر الأسهم'), kind: 'buy', day: { ...now, day: 2 }, quantityMicro: 100 * M, priceMinor: 1000, amountMinor: 0, feeMinor: 500, reason: 'ادخار طويل الأجل للتقاعد، أضيف كل شهر', risks: 'قد ينخفض ٣٠٪ في سنة سيئة، ولن أحتاجه قبل ١٠ سنوات' });
    await c.addHoldingTx({ holdingId: H('صندوق مؤشر الأسهم'), kind: 'buy', day: { ...now, day: 10 }, quantityMicro: 50 * M, priceMinor: 1100, amountMinor: 0, feeMinor: 250, reason: 'الدفعة الشهرية', risks: '' });
    await c.addHoldingTx({ holdingId: H('صندوق مؤشر الأسهم'), kind: 'dividend', day: { ...now, day: 15 }, quantityMicro: 0, priceMinor: 0, amountMinor: 1800, feeMinor: 0, reason: '', risks: '' });
    await c.setHoldingPrice(H('صندوق مؤشر الأسهم'), 1150);
    await c.addHoldingTx({ holdingId: H('ذهب عيار ٢٤'), kind: 'buy', day: { ...now, day: 5 }, quantityMicro: 10 * M, priceMinor: 30500, amountMinor: 0, feeMinor: 0, reason: 'حفظ جزء من المدخرات', risks: 'سعره يتقلب ولا يدرّ دخلًا' });
    await c.addHoldingTx({ holdingId: H('Global ETF'), kind: 'buy', day: { ...now, day: 6 }, quantityMicro: 3 * M, priceMinor: 41000, amountMinor: 0, feeMinor: 100, reason: 'تنويع خارج السوق المحلي', risks: 'مخاطر العملة' });
    await c.setHoldingPrice(H('Global ETF'), 43500);
  });
  await sleep(1400);
  // ---- Scenarios. Taps = clicks the path needs; scrolls = targets that were off screen first; backs = header back presses.
  const V = process.env.V; // 'before' | 'after'
  let taps = 0, scrolls = 0, backs = 0, errors = 0;
  page.on('pageerror', () => errors++);
  const vis = async id => { if (/^(tab\.|dashboard\.addExpense|tabs\.add)/.test(id)) { await tid(id).waitFor({ timeout: 8000 }); return true; } const el = tid(id); await el.waitFor({ timeout: 8000 }); const bb = await el.boundingBox(); const vh = page.viewportSize().height; return bb && bb.y >= 0 && bb.y + bb.height <= vh - 90; };
  const tap = async id => { if (!(await vis(id))) { scrolls++; await tid(id).scrollIntoViewIfNeeded(); } await tid(id).click(); taps++; await sleep(350); if (id === 'header.back') backs++; };
  const see = async id => { if (!(await vis(id))) { scrolls++; await tid(id).scrollIntoViewIfNeeded(); } return true; };
  const fill = async (id, v) => { const loc = page.locator(`[data-testid="${id}"] input, input[data-testid="${id}"], textarea[data-testid="${id}"]`).first(); await loc.waitFor({ timeout: 8000 }); await loc.click(); taps++; await loc.fill(v); await sleep(200); };
  const home = async () => { await route('/', 'dashboard'); await page.evaluate(() => { const d=[...document.querySelectorAll('div')].filter(x=>{const s=getComputedStyle(x);return (s.overflowY==='auto'||s.overflowY==='scroll');}); d.forEach(x=>x.scrollTop=0); }); await sleep(400); };
  const st = () => page.evaluate(() => { const s = globalThis.__ctrl.getState(); let hc; for (const x of s.categoriesById.values()) if (x.key === 'health') hc = x.id; const g = s.goals.find(g => g.name === 'سيارة جديدة'); return { exp: s.expenses.length, inc: s.incomes.length, budget: s.budgets.get(hc) ?? null, saved: g ? g.savedMinor : null }; });
  const cat = () => page.evaluate(() => { for (const x of globalThis.__ctrl.getState().categoriesById.values()) if (x.key === 'health') return x.id; });
  const goal = () => page.evaluate(() => globalThis.__ctrl.getState().goals.find(g => g.name === 'سيارة جديدة').id);
  const B = V === 'before';
  const ONLY = process.env.ONLY ? JSON.parse(process.env.ONLY) : null;
  const S0 = [
    ['1 سجّل مصروف 5 ر.ع. للطعام', async () => {
      const fab = B ? 'dashboard.addExpense' : 'dashboard.addExpense';
      await tap(fab); await tap('addMenu.expense'); await tid('quickAdd').waitFor();
      for (const k of ['5']) await tap('key.' + k);
      const food = await page.evaluate(() => { for (const x of globalThis.__ctrl.getState().categoriesById.values()) if (x.key === 'food') return x.id; });
      await tap('quick.cat.' + food); const a = (await st()).exp; await tap('quick.save'); await tid('dashboard').waitFor(); await sleep(300); return (await st()).exp === a + 1; }],
    ['2 كم باقي لي هذا الشهر؟', async () => see(B ? 'home.s.month' : 'home.s.month.left')],
    ['3 وش الدفعة القادمة / ما يحتاج انتباه؟', async () => see(B ? 'home.s.upcoming' : 'home.attention')],
    ['4 كم أملك (صافي الثروة)؟', async () => { if (B) { await tap('tab.settings'); await tap('settings.wealth'); return see('wealth.net'); } return see('home.s.netWorth.value'); }],
    ['5 خصّص 30 ر.ع. للصحة', async () => {
      if (B) { await tap('tab.settings'); await tap('settings.budgets'); } else await tap('tab.budgets');
      await tap('budget.row.' + (await cat())); await fill('budget.editor.amount', '30'); await tap('budget.editor.save'); await sleep(400); return (await st()).budget === 30000; }],
    ['6 أضف 20 ر.ع. لهدف «سيارة جديدة»', async () => {
      if (B) { await tap('tab.settings'); await tap('settings.goals'); } else await tap('tab.goals');
      const g = await goal(); const s0 = (await st()).saved; await tap('goal.add.' + g); await fill('contribution.amount', '20'); await tap('contribution.save'); await sleep(400); return (await st()).saved === s0 + 20000; }],
    ['7 سجّل دخل إضافي 100 ر.ع.', async () => {
      if (B) { await tap('tab.settings'); await tap('settings.income'); } else { await tap('tab.expenses'); await tap('expenses.income'); }
      const i0 = (await st()).inc; await tap('income.add'); await fill('income.editor.amount', '100'); await fill('income.editor.text', 'عمل حر'); await tap('income.editor.save'); await sleep(400); return (await st()).inc === i0 + 1; }],
    ['8 فعّل الوضع الداكن', async () => {
      if (B) await tap('tab.settings'); else { await tap('tab.more'); await tap('more.settings'); }
      await tap('settings.theme.dark'); await sleep(300); const t = await page.evaluate(() => globalThis.__ctrl.getState().themeMode); await page.evaluate(() => globalThis.__ctrl.setThemeMode('light')); return t === 'dark'; }],
  ];
  const S = ONLY ? S0.filter((_, i) => ONLY.includes(i + 1)) : S0;
  const out = [];
  for (const w of [360]) {
    await page.setViewportSize({ width: w, height: 780 });
    for (const [name, fn] of S) {
      await home(); taps = scrolls = backs = 0; const e0 = errors; const t0 = Date.now(); let ok = false, err = null;
      try { ok = !!(await fn()); } catch (e) { err = String(e.message).split('\n')[0].slice(0, 140); }
      out.push({ v: V, w, name, ok, taps, scrolls, backs, errors: errors - e0, ms: Date.now() - t0, err });
      console.log(JSON.stringify(out.at(-1)));
    }
  }
  require('fs').writeFileSync(`${OUT}/scen-${V}.json`, JSON.stringify(out, null, 1));
  await b.close();
})();
