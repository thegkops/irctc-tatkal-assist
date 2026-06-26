'use strict';

// ── Page detection ─────────────────────────────────────────────────────────────
const PAGE = (() => {
  const p = location.pathname;
  if (p.includes('train-search'))     return 'SEARCH';
  if (p.includes('train-list'))       return 'TRAIN_LIST';
  if (p.includes('pax-info'))         return 'PAX_INFO';
  if (p.includes('review-booking'))   return 'REVIEW';
  if (p.includes('payment'))          return 'PAYMENT';
  return 'OTHER';
})();

const DEFAULT_SETTINGS = {
  autoSearch: true, autoFill: true, autoAdvance: true, highlightAvail: true,
  passengers: [], journey: { from: '', to: '', cls: '3A', quota: 'TATKAL', date: '' },
};

// ── Angular-aware field setter ────────────────────────────────────────────────
function setAngularValue(el, value) {
  if (!el) return false;
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  if (nativeSetter && nativeSetter.set) {
    nativeSetter.set.call(el, value);
  } else {
    el.value = value;
  }
  ['input','change','blur'].forEach(evt =>
    el.dispatchEvent(new Event(evt, { bubbles: true, cancelable: true }))
  );
  return true;
}

function setAngularSelect(el, value) {
  if (!el) return false;
  el.value = value;
  ['change','blur'].forEach(evt =>
    el.dispatchEvent(new Event(evt, { bubbles: true, cancelable: true }))
  );
  return true;
}

// Click an Angular Material option in a dropdown overlay
function clickMatOption(text) {
  const opts = document.querySelectorAll('mat-option, .mat-option, li[role="option"]');
  for (const opt of opts) {
    if (opt.textContent.trim().toUpperCase().includes(text.toUpperCase())) {
      opt.click(); return true;
    }
  }
  return false;
}

// Wait for element to appear in DOM
function waitFor(selector, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const found = document.querySelector(selector);
    if (found) return resolve(found);
    const obs = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) { obs.disconnect(); resolve(el); }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { obs.disconnect(); reject(new Error(`Timeout: ${selector}`)); }, timeout);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Toast notification ────────────────────────────────────────────────────────
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.textContent = `🚂 ${msg}`;
  Object.assign(el.style, {
    position: 'fixed', top: '16px', right: '16px', zIndex: '999999',
    background: type === 'error' ? '#7f1d1d' : type === 'success' ? '#064e3b' : '#1e3a5f',
    color: '#fff', padding: '10px 16px', borderRadius: '8px',
    fontSize: '13px', fontWeight: '600', fontFamily: 'system-ui, sans-serif',
    boxShadow: '0 4px 20px rgba(0,0,0,.4)', maxWidth: '320px',
    borderLeft: `3px solid ${type === 'error' ? '#f87171' : type === 'success' ? '#34d399' : '#60a5fa'}`,
    transition: 'opacity .3s',
  });
  document.body.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 400); }, 3000);
}

// ── Load settings ─────────────────────────────────────────────────────────────
function getSettings() {
  return new Promise(r => chrome.storage.sync.get(DEFAULT_SETTINGS, r));
}

// ── SEARCH PAGE ───────────────────────────────────────────────────────────────
async function fillSearchForm(settings) {
  const j = settings.journey;
  if (!j.from && !j.to) { toast('Set From/To in the extension popup first', 'error'); return; }

  try {
    // From station
    const fromInput = await waitFor('input[placeholder*="From"], input[formcontrolname*="origin"], input[id*="origin"]');
    setAngularValue(fromInput, j.from);
    await sleep(600);
    const firstOpt = await waitFor('mat-option, .mat-option, li[role="option"]', 4000).catch(() => null);
    if (firstOpt) { firstOpt.click(); await sleep(400); }

    // To station
    const toInput = await waitFor('input[placeholder*="To"], input[formcontrolname*="destination"], input[id*="destination"]');
    setAngularValue(toInput, j.to);
    await sleep(600);
    const secondOpt = document.querySelector('mat-option, .mat-option, li[role="option"]');
    if (secondOpt) { secondOpt.click(); await sleep(400); }

    // Date
    if (j.date) {
      const dateInput = document.querySelector('input[type="date"], input[placeholder*="Date"], input[formcontrolname*="date"]');
      if (dateInput) {
        const [y, m, d] = j.date.split('-');
        const formatted = `${d}/${m}/${y}`;
        setAngularValue(dateInput, formatted);
        await sleep(300);
      }
    }

    // Quota — click the dropdown trigger and select
    const quotaTrigger = document.querySelector('[formcontrolname*="quota"], [id*="quota"], select[name*="quota"]');
    if (quotaTrigger) {
      quotaTrigger.click(); await sleep(400);
      clickMatOption(j.quota); await sleep(300);
    }

    // Class
    const classTrigger = document.querySelector('[formcontrolname*="class"], [id*="class"], select[name*="class"]');
    if (classTrigger) {
      classTrigger.click(); await sleep(400);
      clickMatOption(j.cls); await sleep(300);
    }

    toast(`Search filled: ${j.from} → ${j.to} | ${j.cls} | ${j.quota}`, 'success');
  } catch (e) {
    console.error('[TatkalAssist] fillSearchForm error:', e);
    toast('Could not fill search form — IRCTC layout may have changed', 'error');
  }
}

// ── TRAIN LIST PAGE ───────────────────────────────────────────────────────────
async function highlightTrains(settings) {
  if (!settings.highlightAvail) return;
  const cls = settings.journey.cls;
  if (!cls) return;

  await sleep(1500); // wait for Angular to render

  // Highlight rows that have the preferred class available
  const rows = document.querySelectorAll('app-train-avl-enq, .train-avl-enq, .train-row, mat-expansion-panel');
  let count = 0;
  rows.forEach(row => {
    const text = row.textContent || '';
    if (text.includes(cls) && !text.includes('Not Available') && !text.includes('REGRET')) {
      row.style.outline = '2px solid #10b981';
      row.style.borderRadius = '6px';
      count++;
    }
  });

  if (count > 0) toast(`${count} train(s) with ${cls} available`, 'success');
}

// Auto-click "Book Now" on the preferred train+class
async function autoClickBook(settings) {
  if (!settings.autoAdvance) return;
  const cls = settings.journey.cls;
  await sleep(2000);

  // Find the first available "Book Now" button for the preferred class
  const allCells = document.querySelectorAll('.avl-status, .availability-status, mat-cell, td');
  for (const cell of allCells) {
    if (!cls || cell.textContent.trim().startsWith(cls)) {
      const bookBtn = cell.closest('tr, mat-row, .train-row')
        ?.querySelector('button[class*="book"], a[class*="book"], button');
      if (bookBtn && bookBtn.textContent.trim().toLowerCase().includes('book')) {
        toast(`Auto-clicking Book Now for ${cls}...`, 'info');
        await sleep(500);
        bookBtn.click();
        return;
      }
    }
  }
}

// ── PAX INFO PAGE ─────────────────────────────────────────────────────────────
async function fillPassengers(settings) {
  const passengers = (settings.passengers || []).filter(p => p.active !== false && p.name);
  if (passengers.length === 0) {
    toast('No passengers saved — open extension Settings to add', 'error'); return;
  }

  try {
    await sleep(1000);
    // Passenger rows — IRCTC uses repeated form groups
    const paxRows = document.querySelectorAll(
      'app-passenger, .passenger-row, .pax-form, [class*="passenger"]'
    );

    let filled = 0;
    for (let i = 0; i < Math.min(passengers.length, paxRows.length || 999); i++) {
      const p = passengers[i];
      const ctx = paxRows.length > 0 ? paxRows[i] : document;
      await fillSinglePassenger(ctx, p, i);
      filled++;
      await sleep(200);
    }

    // If no paxRows found, try filling by field index
    if (filled === 0) {
      await fillPassengersByIndex(passengers);
    } else {
      toast(`Filled ${filled} passenger(s)`, 'success');
    }
  } catch (e) {
    console.error('[TatkalAssist] fillPassengers error:', e);
    toast('Could not auto-fill passengers — try manual fill', 'error');
  }
}

async function fillSinglePassenger(ctx, p, idx) {
  // Name
  const nameEl = ctx.querySelector(
    `input[placeholder*="Name"], input[formcontrolname*="name"], input[id*="passengerName${idx}"]`
  ) || document.querySelectorAll('input[placeholder*="Passenger Name"], input[placeholder*="Name"]')[idx];
  if (nameEl) setAngularValue(nameEl, p.name);

  await sleep(150);

  // Age
  const ageEl = ctx.querySelector('input[placeholder*="Age"], input[formcontrolname*="age"]')
    || document.querySelectorAll('input[placeholder*="Age"]')[idx];
  if (ageEl) setAngularValue(ageEl, p.age);

  // Gender
  const genderEl = ctx.querySelector('select[formcontrolname*="gender"], select[id*="gender"]')
    || document.querySelectorAll('select[id*="gender"], select[formcontrolname*="gender"]')[idx];
  if (genderEl) setAngularSelect(genderEl, p.gender[0]); // M / F / T

  // Berth preference
  if (p.berth && p.berth !== 'No Preference') {
    const berthEl = ctx.querySelector('select[formcontrolname*="berth"], select[id*="berth"]')
      || document.querySelectorAll('select[formcontrolname*="berth"]')[idx];
    if (berthEl) setAngularSelect(berthEl, p.berth.toUpperCase().replace(' ', '_'));
  }

  // ID Type
  const idTypeEl = ctx.querySelector('select[formcontrolname*="concession"], select[id*="idType"], select[id*="idCard"]')
    || document.querySelectorAll('select[id*="idType"], select[id*="idCard"]')[idx];
  if (idTypeEl) setAngularSelect(idTypeEl, p.idType);

  // ID Number
  if (p.idNum) {
    const idNumEl = ctx.querySelector('input[formcontrolname*="cardNo"], input[id*="cardNo"], input[placeholder*="ID Number"]')
      || document.querySelectorAll('input[formcontrolname*="cardNo"]')[idx];
    if (idNumEl) setAngularValue(idNumEl, p.idNum);
  }
}

// Fallback: fill by querying all fields in order
async function fillPassengersByIndex(passengers) {
  const nameFields  = [...document.querySelectorAll('input[placeholder*="Passenger Name"], input[placeholder*="Name"]')];
  const ageFields   = [...document.querySelectorAll('input[placeholder*="Age"]')];
  const genderSels  = [...document.querySelectorAll('select[formcontrolname*="gender"]')];
  const berthSels   = [...document.querySelectorAll('select[formcontrolname*="berth"]')];
  const idTypeSels  = [...document.querySelectorAll('select[formcontrolname*="concession"], select[id*="idCard"]')];
  const idNumFields = [...document.querySelectorAll('input[formcontrolname*="cardNo"]')];

  let filled = 0;
  for (let i = 0; i < passengers.length; i++) {
    const p = passengers[i];
    if (nameFields[i])  { setAngularValue(nameFields[i], p.name); filled++; }
    if (ageFields[i])   setAngularValue(ageFields[i], p.age);
    if (genderSels[i])  setAngularSelect(genderSels[i], p.gender[0]);
    if (berthSels[i] && p.berth !== 'No Preference')
      setAngularSelect(berthSels[i], p.berth);
    if (idTypeSels[i])  setAngularSelect(idTypeSels[i], p.idType);
    if (idNumFields[i] && p.idNum) setAngularValue(idNumFields[i], p.idNum);
    await sleep(100);
  }

  if (filled > 0) toast(`Filled ${filled} passenger(s)`, 'success');
  else toast('Could not locate passenger fields — IRCTC layout may differ', 'error');
}

// ── REVIEW PAGE ───────────────────────────────────────────────────────────────
async function handleReviewPage(settings) {
  if (!settings.autoAdvance) return;
  // Just scroll to confirm button and highlight it — don't auto-click (user must verify total)
  await sleep(1200);
  const confirmBtn = document.querySelector(
    'button[class*="confirm"], button[class*="proceed"], button[class*="payment"]'
  );
  if (confirmBtn) {
    confirmBtn.style.outline = '3px solid #10b981';
    confirmBtn.style.outlineOffset = '3px';
    confirmBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('Review your booking — click Proceed to Payment when ready', 'info');
  }
}

// ── Auto-run on page load ──────────────────────────────────────────────────────
async function autoRun() {
  const settings = await getSettings();

  if (PAGE === 'SEARCH' && settings.autoSearch) {
    await sleep(1500); // let Angular bootstrap
    await fillSearchForm(settings);
  }

  if (PAGE === 'TRAIN_LIST') {
    await highlightTrains(settings);
    // Don't auto-click book on train list — user should pick the train
  }

  if (PAGE === 'PAX_INFO' && settings.autoFill) {
    await sleep(1000);
    await fillPassengers(settings);
  }

  if (PAGE === 'REVIEW') {
    await handleReviewPage(settings);
  }
}

// ── Message listener (from popup buttons) ────────────────────────────────────
chrome.runtime.onMessage.addListener(async (msg) => {
  const settings = await getSettings();
  if (msg.type === 'FILL_SEARCH')  await fillSearchForm(settings);
  if (msg.type === 'FILL_PAX')     await fillPassengers(settings);
});

// ── Run ───────────────────────────────────────────────────────────────────────
autoRun().catch(e => console.error('[TatkalAssist] autoRun error:', e));
