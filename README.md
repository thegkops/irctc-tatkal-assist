# 🚂 IRCTC Tatkal Assist

A Chrome extension that fast-tracks IRCTC Tatkal ticket booking — auto-fills passengers, countdown timer with auto-open, journey preference memory, and step auto-advance.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-brightgreen)
![License](https://img.shields.io/badge/License-MIT-blue)

---

## Features

| Feature | Description |
|---|---|
| ⏰ **Tatkal Timer** | Live countdown to 10:00 AM (AC) / 11:00 AM (Non-AC) Tatkal window |
| 🔔 **Auto-Open** | Set an alarm — extension opens IRCTC tab at the exact second |
| 👥 **Passenger Profiles** | Save up to 6 passengers (name, age, gender, berth, ID) |
| 📋 **Auto-fill Search** | Pre-fills From/To station, date, quota, class on search page |
| ⚡ **Auto-fill Passengers** | Injects saved profiles into IRCTC passenger form (Angular-aware) |
| 🟢 **Train Highlight** | Highlights trains with your preferred class available |
| 📤 **Export / Import** | Backup and restore passenger profiles as JSON |

## What it does NOT do

- ❌ Bypass CAPTCHA
- ❌ Auto-submit payment
- ❌ Send any data externally (all data stays in your browser)

---

## Installation

### Chrome Web Store
*(Coming soon)*

### Manual (Developer Mode)

1. Download or clone this repo
2. Open `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** → select the repo folder
5. The 🚂 icon appears in your toolbar

---

## Setup

1. Click the 🚂 toolbar icon → **⚙️ Manage Profiles**
2. Add passenger details (name exactly as on ID, age, gender, berth preference, ID type + number)
3. Back in the popup, set your journey: From/To station codes (e.g. `NDLS`, `CSMT`), class, quota

---

## How Booking Works

```
chrome://extensions (load extension)
        ↓
  Set alarm in popup (10:00 AM / 11:00 AM)
        ↓
  Extension auto-opens IRCTC + sends notification
        ↓
  train-search  →  auto-fills From/To/Date/Class/Quota
        ↓
  train-list    →  highlights available trains in green
        ↓
  pax-info      →  auto-fills all saved passengers
        ↓
  review        →  highlights Proceed button, scrolls to it
        ↓
  payment       →  YOU complete (CAPTCHA + payment)
```

---

## Station Codes Reference

| Station | Code | Station | Code |
|---|---|---|---|
| New Delhi | NDLS | Mumbai CST | CSMT |
| Howrah | HWH | Chennai Central | MAS |
| Bangalore | SBC | Hyderabad | HYB |
| Pune | PUNE | Ahmedabad | ADI |
| Patna | PNBE | Lucknow | LKO |

---

## File Structure

```
irctc-tatkal-assist/
├── manifest.json          # MV3 config
├── background.js          # Service worker (alarm, auto-open)
├── popup/
│   ├── popup.html         # Toolbar popup UI
│   └── popup.js           # Timer, alarm, journey prefs
├── content/
│   └── content.js         # Injected into irctc.co.in — auto-fill logic
├── options/
│   ├── options.html       # Settings page
│   └── options.js         # Passenger profile management
└── icons/
    └── icon{16,48,128}.png
```

---

## Permissions Used

| Permission | Why |
|---|---|
| `storage` | Save passenger profiles and journey prefs locally |
| `alarms` | Schedule Tatkal window auto-open |
| `tabs` | Open IRCTC tab when alarm fires |
| `notifications` | Notify when Tatkal window opens |
| `scripting` | Inject content script into IRCTC pages |

---

## Contributing

PRs welcome — especially for:
- IRCTC layout changes (selectors break when IRCTC updates)
- UPI/wallet payment method pre-selection
- Auto-select preferred train number

---

## License

MIT — personal use. Not affiliated with IRCTC.
