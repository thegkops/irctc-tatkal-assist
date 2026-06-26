// Service worker — handles alarms for Tatkal auto-open and notifications

const IRCTC_URL = 'https://www.irctc.co.in/nget/train-search';
const ALARM_NAME = 'tatkal-open';

chrome.runtime.onInstalled.addListener(() => {
  console.log('IRCTC Tatkal Assist installed');
});

// Called from popup to schedule auto-open
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'SCHEDULE_ALARM') {
    scheduleAlarm(msg.targetTime, msg.label);
    sendResponse({ ok: true });
  }
  if (msg.type === 'CANCEL_ALARM') {
    chrome.alarms.clear(ALARM_NAME);
    sendResponse({ ok: true });
  }
  if (msg.type === 'GET_ALARM') {
    chrome.alarms.get(ALARM_NAME, alarm => sendResponse({ alarm }));
    return true; // keep channel open for async
  }
  return true;
});

function scheduleAlarm(targetTime, label) {
  chrome.alarms.clear(ALARM_NAME, () => {
    chrome.alarms.create(ALARM_NAME, { when: targetTime });
    console.log(`Alarm set for ${new Date(targetTime).toLocaleTimeString()} — ${label}`);
  });
}

chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name !== ALARM_NAME) return;

  // Open IRCTC in a new focused tab
  const [tab] = await chrome.tabs.query({ url: '*://www.irctc.co.in/*' });
  if (tab) {
    chrome.tabs.update(tab.id, { active: true, url: IRCTC_URL });
    chrome.windows.update(tab.windowId, { focused: true });
  } else {
    chrome.tabs.create({ url: IRCTC_URL });
  }

  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title: 'Tatkal Window OPEN!',
    message: 'IRCTC tab opened — start booking NOW',
    priority: 2,
    requireInteraction: true,
  });
});
