'use strict';

// ── Defaults ──────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  autoSearch: true,
  autoFill: true,
  passengers: [],
  journey: { from: '', to: '', cls: '3A', quota: 'TATKAL', date: '' },
};

let currentWindow = 'ac'; // 'ac' (10:00) or 'nonac' (11:00)
let timerInterval = null;

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const s = await getSettings();
  loadJourneyFields(s);
  renderPassengers(s.passengers);
  startCountdown();
  await refreshAlarmStatus();

  // Set today+1 as default date if empty
  if (!document.getElementById('jDate').value) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    document.getElementById('jDate').value = d.toISOString().slice(0, 10);
    await saveJourneyFromUI();
  }

  bindEvents(s);
});

// ── Settings helpers ──────────────────────────────────────────────────────────
function getSettings() {
  return new Promise(res => chrome.storage.sync.get(DEFAULT_SETTINGS, res));
}
function saveSettings(data) {
  return new Promise(res => chrome.storage.sync.set(data, res));
}

// ── Journey fields ────────────────────────────────────────────────────────────
function loadJourneyFields(s) {
  document.getElementById('jFrom').value  = s.journey.from  || '';
  document.getElementById('jTo').value    = s.journey.to    || '';
  document.getElementById('jClass').value = s.journey.cls   || '3A';
  document.getElementById('jQuota').value = s.journey.quota || 'TATKAL';
  document.getElementById('jDate').value  = s.journey.date  || '';
  document.getElementById('autoSearch').checked = s.autoSearch;
  document.getElementById('autoFill').checked   = s.autoFill;
}

async function saveJourneyFromUI() {
  await saveSettings({
    autoSearch: document.getElementById('autoSearch').checked,
    autoFill:   document.getElementById('autoFill').checked,
    journey: {
      from:  document.getElementById('jFrom').value.trim().toUpperCase(),
      to:    document.getElementById('jTo').value.trim().toUpperCase(),
      cls:   document.getElementById('jClass').value,
      quota: document.getElementById('jQuota').value,
      date:  document.getElementById('jDate').value,
    },
  });
}

// ── Passenger render ──────────────────────────────────────────────────────────
function renderPassengers(passengers) {
  const list = document.getElementById('paxList');
  if (!passengers || passengers.length === 0) {
    list.innerHTML = '<div class="pax-empty">No passengers saved — open Settings to add</div>';
    return;
  }
  list.innerHTML = passengers.filter(p => p.name).map((p, i) => `
    <div class="pax-row">
      <div class="pax-num">${i + 1}</div>
      <div class="pax-info">
        <div class="pax-name">${esc(p.name)}</div>
        <div class="pax-meta">${p.age}y · ${p.gender} · ${p.berth || 'No pref'} · ${p.idType}</div>
      </div>
    </div>
  `).join('');
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// ── Countdown ─────────────────────────────────────────────────────────────────
function startCountdown() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(tick, 1000);
  tick();
}

function tick() {
  const now = new Date();
  const target = nextTatkalTime(currentWindow);
  const diff = Math.max(0, target - now);

  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1_000);

  document.getElementById('th').textContent = String(h).padStart(2, '0');
  document.getElementById('tm').textContent = String(m).padStart(2, '0');
  document.getElementById('ts').textContent = String(s).padStart(2, '0');
}

function nextTatkalTime(window) {
  const now = new Date();
  const t = new Date(now);
  const [h, m] = window === 'ac' ? [10, 0] : [11, 0];
  t.setHours(h, m, 0, 0);
  if (t <= now) t.setDate(t.getDate() + 1);
  return t;
}

// ── Alarm ─────────────────────────────────────────────────────────────────────
async function refreshAlarmStatus() {
  chrome.runtime.sendMessage({ type: 'GET_ALARM' }, ({ alarm }) => {
    const el = document.getElementById('alarmStatus');
    if (alarm) {
      const t = new Date(alarm.scheduledTime);
      el.textContent = `⏰ Alarm set for ${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      el.className = 'alarm-status';
    } else {
      el.textContent = 'No alarm set';
      el.className = 'alarm-status off';
    }
  });
}

// ── Bind events ───────────────────────────────────────────────────────────────
function bindEvents() {
  // Timer window tabs
  document.querySelectorAll('.ttab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ttab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentWindow = btn.dataset.window;
      tick();
    });
  });

  // Set alarm
  document.getElementById('setAlarm').addEventListener('click', () => {
    const target = nextTatkalTime(currentWindow);
    const label = currentWindow === 'ac' ? 'AC Tatkal (10:00 AM)' : 'Non-AC Tatkal (11:00 AM)';
    chrome.runtime.sendMessage({ type: 'SCHEDULE_ALARM', targetTime: target.getTime(), label }, () => {
      refreshAlarmStatus();
    });
  });

  // Cancel alarm
  document.getElementById('cancelAlarm').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CANCEL_ALARM' }, refreshAlarmStatus);
  });

  // Journey field changes → auto-save
  ['jFrom','jTo','jClass','jQuota','jDate','autoSearch','autoFill'].forEach(id => {
    document.getElementById(id).addEventListener('change', saveJourneyFromUI);
  });

  // Open IRCTC
  document.getElementById('openIRCTC').addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://www.irctc.co.in/nget/train-search' });
  });

  // Fill search form (send message to active tab)
  document.getElementById('fillSearch').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) chrome.tabs.sendMessage(tab.id, { type: 'FILL_SEARCH' });
  });

  // Fill passengers
  document.getElementById('fillPax').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) chrome.tabs.sendMessage(tab.id, { type: 'FILL_PAX' });
  });

  // Settings open
  ['openOptions','openOptions2'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => chrome.runtime.openOptionsPage());
  });
}
