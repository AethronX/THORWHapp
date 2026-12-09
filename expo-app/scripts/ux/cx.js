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
  const routes = ['/','/expenses','/budgets','/goals','/more','/settings','/summary','/analytics','/income','/wealth','/freedom','/invest','/invest-calc','/principles','/persona','/money','/review','/quick-add','/ask','/plan','/guide','/categories','/holding/1','/goal/new','/expense/new','/asset/new','/debt/new','/why','/bank-sms','/plus','/home-sections','/holding/new','/income'];
  const out = {};
  await page.setViewportSize({ width: 360, height: 780 });
  for (const r of [...new Set(routes)]) {
    const before = await page.evaluate(() => location.pathname);
    await page.evaluate(x => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, r);
    await sleep(1600);
    const m = await page.evaluate(() => {
      const visible = el => el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : !!el.offsetParent;
      const scrollers = [...document.querySelectorAll('div')].filter(x => { const s = getComputedStyle(x); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && visible(x) && x.clientHeight > 200; });
      // The topmost visible screen: the scroller whose box is on screen and was mounted last.
      const sc = scrollers.filter(x => { const b = x.getBoundingClientRect(); return b.width > 200 && b.left >= -5 && b.left < 100; }).at(-1);
      const root = sc || document.body;
      const txt = [...root.querySelectorAll('div,span')].filter(e => visible(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')).join(' ');
      const words = txt.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
      const inter = [...root.querySelectorAll('[role=button],[role=link],a,input,textarea,[role=switch],[role=radio],[role=checkbox],[role=tab]')].filter(visible);
      const choices = inter.filter(e => /radio|switch|checkbox|tab/.test(e.getAttribute('role') || '')).length;
      const screens = sc ? +(sc.scrollHeight / sc.clientHeight).toFixed(2) : 1;
      return { path: location.pathname, words, actions: inter.length, choices, screens };
    });
    out[r] = m; console.log(r, JSON.stringify(m));
  }
  require('fs').writeFileSync(`${OUT}/cx-${process.env.V}.json`, JSON.stringify(out, null, 1));
  await b.close();
})();
