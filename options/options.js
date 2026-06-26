'use strict';

const NUM_PASSENGERS = 6;
const DEFAULT_SETTINGS = {
  autoSearch: true,
  autoFill: true,
  autoAdvance: true,
  highlightAvail: true,
  passengers: [],
  journey: { from: '', to: '', cls: '3A', quota: 'TATKAL', date: '' },
};

const GENDERS   = ['Male','Female','Transgender'];
const BERTHS    = ['No Preference','Lower','Middle','Upper','Side Lower','Side Upper'];
const ID_TYPES  = ['Aadhar','Passport','Voter ID','Driving Licence','PAN Card'];

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const s = await getSettings();
  renderPassengerCards(s.passengers);
  loadToggle('autoSearch',    s.autoSearch);
  loadToggle('autoFill',      s.autoFill);
  loadToggle('autoAdvance',   s.autoAdvance);
  loadToggle('highlightAvail',s.highlightAvail);

  document.getElementById('saveBtn').addEventListener('click', save);
  document.getElementById('resetBtn').addEventListener('click', reset);
  document.getElementById('exportBtn').addEventListener('click', exportProfiles);
  document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
  document.getElementById('importFile').addEventListener('change', importProfiles);
});

// ── Storage ───────────────────────────────────────────────────────────────────
function getSettings() { return new Promise(r => chrome.storage.sync.get(DEFAULT_SETTINGS, r)); }
function setSettings(d) { return new Promise(r => chrome.storage.sync.set(d, r)); }

// ── Render passenger cards ────────────────────────────────────────────────────
function renderPassengerCards(passengers) {
  const container = document.getElementById('paxCards');
  container.innerHTML = '';

  for (let i = 0; i < NUM_PASSENGERS; i++) {
    const p = passengers[i] || {};
    const card = document.createElement('div');
    card.className = 'pax-card';
    card.dataset.idx = i;
    card.innerHTML = `
      <div class="pax-card-head">
        <div class="pax-num">${i + 1}</div>
        <span class="pax-card-title">Passenger ${i + 1}</span>
        <label class="toggle pax-active-toggle" title="Include this passenger">
          <input type="checkbox" class="pax-active" ${p.active !== false && p.name ? 'checked' : ''} />
          <span class="slider"></span>
        </label>
      </div>
      <div class="field-grid">
        <div class="field full">
          <label>Full Name (as on ID)</label>
          <input type="text" class="pax-name" placeholder="RAHUL SHARMA" value="${esc(p.name||'')}" style="text-transform:uppercase" />
        </div>
        <div class="field">
          <label>Age</label>
          <input type="number" class="pax-age" min="1" max="120" placeholder="32" value="${esc(p.age||'')}" />
        </div>
        <div class="field">
          <label>Gender</label>
          <select class="pax-gender">${GENDERS.map(g => `<option${p.gender===g?' selected':''}>${g}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>Berth Preference</label>
          <select class="pax-berth">${BERTHS.map(b => `<option${(p.berth||'No Preference')===b?' selected':''}>${b}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>ID Type</label>
          <select class="pax-id-type">${ID_TYPES.map(t => `<option${p.idType===t?' selected':''}>${t}</option>`).join('')}</select>
        </div>
        <div class="field full">
          <label>ID Number</label>
          <input type="text" class="pax-id-num" placeholder="XXXX XXXX XXXX" value="${esc(p.idNum||'')}" />
        </div>
      </div>
    `;
    container.appendChild(card);
  }
}

function readPassengerCards() {
  return Array.from(document.querySelectorAll('.pax-card')).map(card => ({
    active:  card.querySelector('.pax-active').checked,
    name:    card.querySelector('.pax-name').value.trim().toUpperCase(),
    age:     card.querySelector('.pax-age').value.trim(),
    gender:  card.querySelector('.pax-gender').value,
    berth:   card.querySelector('.pax-berth').value,
    idType:  card.querySelector('.pax-id-type').value,
    idNum:   card.querySelector('.pax-id-num').value.trim(),
  }));
}

// ── Save ──────────────────────────────────────────────────────────────────────
async function save() {
  await setSettings({
    passengers:    readPassengerCards(),
    autoSearch:    document.getElementById('autoSearch').checked,
    autoFill:      document.getElementById('autoFill').checked,
    autoAdvance:   document.getElementById('autoAdvance').checked,
    highlightAvail:document.getElementById('highlightAvail').checked,
  });
  const el = document.getElementById('saveStatus');
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}

async function reset() {
  if (!confirm('Reset ALL settings and passenger profiles? This cannot be undone.')) return;
  await chrome.storage.sync.clear();
  location.reload();
}

// ── Export / Import ───────────────────────────────────────────────────────────
async function exportProfiles() {
  const s = await getSettings();
  const blob = new Blob([JSON.stringify({ passengers: s.passengers, journey: s.journey }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'irctc-tatkal-profiles.json';
  a.click();
}

function importProfiles(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (data.passengers) {
        await setSettings({ passengers: data.passengers });
        renderPassengerCards(data.passengers);
        alert('Profiles imported successfully!');
      }
    } catch {
      alert('Invalid file. Please select a valid export JSON.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function loadToggle(id, val) { document.getElementById(id).checked = !!val; }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
