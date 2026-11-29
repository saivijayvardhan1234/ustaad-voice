# UstaadVoice — Hands-Free Voice Console for Indian Roadside Mechanics

> **Scaler × Wispr Flow Hackathon (Round 2 — *India Runs on Voice*)**
> A zero-key, voice-first job-card, garage memory, live stock, thermal receipt, and WhatsApp/UPI billing console designed for two-wheeler & auto mechanics working with greasy hands across India.

---

## 1. The Problem & Why Voice-First

Across India, neighborhood and roadside garages run on paper slips, scattered notebooks, and manual WhatsApp typing:
- Mechanics cannot cleanly type on phones mid-repair with oil and grease on their hands.
- Customers speak **Hinglish, Hindi, Telugu/Tenglish, Kannada, Tamil, Marathi, or Indian English**, often mixing registration plates (`"TS 09 44 21"`), bike names (`"Activa"`, `"Pulsar"`), part slang (`"cluch"`, `"brack"`, `"ingine tel"`), and spoken INR prices (`"labour 350 nahi 450 karo"`).
- Estimates stall waiting for approval, out-of-stock parts are forgotten until evening, and UPI QR / printed bills require extra billing software.

**UstaadVoice** turns spoken Pan-India workshop chatter directly into structured bays, itemized ₹ estimates, live customer WhatsApp/UPI screens, stock updates, and thermal receipts—without touching the keyboard.

---

## 2. Key Differentiators

- **Always-On Hands-Free + Wispr Flow Burst Engine:**
  - **Wake Word Mode (`"Ustaad"` / `"ఉస్తాద్"`):** Continuous low-power listening with live multi-line transcript tray and automatic silence countdown.
  - **Direct Mode (`"direct mode on karo"`):** Zero wake-word instant voice execution for rapid back-to-back dictation.
  - **Wispr Flow Auto-Execute:** Detects rapid multi-character desktop dictation bursts into the dock input and auto-submits cleanly on burst end.
- **Deterministic Sub-5ms Pan-India NLP + Optional Hybrid Cloud Rescue:**
  - Parses **Hinglish, Hindi (Devanagari), Telugu/Tenglish, Kannada, Tamil, Marathi, and English** locally in ~1ms with zero API keys required.
  - Supports Phonetic/Damerau-Levenshtein ASR typo tolerance (`cluch`, `brack`, `sprak`, `ingine`), compound multi-intent chaining (`"TS 09 4421 ka customer naam Suresh rakho aur brake pad dal do 550"`), universal bay/customer/model targeting (`"Priya ki Activa ka brake shoe 750 karo"`), and phone-vs-price disambiguation.
  - Optional `/api/parse` Hybrid Gemini 2.0 Flash rescue triggers only when `GEMINI_API_KEY` is configured and the local parser flags `UNCERTAIN_INPUT`.
- **100% Voice-Controllable Console + Safety Guardrails:**
  - Voice controls workshop bays, **Stock CRUD**, **Admin Settings & Dynamic UPI QR**, **Parts Runner**, **Garage Memory**, **80mm Thermal Receipt Print**, **Daily Khata CSV Export**, **1-step Voice Undo**, and **Voice Guide Drawer** (`"Ustaad, help"`).
  - High-stakes actions (payment closure, estimate approval, item removal, demo reset) open a **Voice Confirmation Bar** (`"Haan"` / `"Cancel"`).
- **Live Voice Intelligence Telemetry:**
  - Every voice command logs raw utterance, resolved intent chain, local/hybrid engine mode, parse latency in `ms`, and confidence inside **Voice Log**, with top KPI cards (**Total Commands**, **Avg Parse Latency**, **Multi-Intent Chained**).
- **Zero-Click 2-Screen Live WhatsApp Relay (`/?customer=live`):**
  - Cross-tab `BroadcastChannel` + `localStorage` sync immediately pushes newly sent estimates to an open customer display and beams customer approvals/payments back to the mechanic's floor with TTS announcements.

---

## 3. Zero-Key Quickstart

No `.env` file or API key is required. All core speech recognition, Pan-India NLU, QR billing, thermal printing, CSV export, and cross-tab sync run out of the box.

### Option A: Docker Compose (Recommended Demo Setup)

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) in Chrome or Edge.

### Option B: Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Run the 64-Case Pan-India Voice Stress Suite

Zero external test runner needed (transpiles `src/lib/partsCatalog.ts` and `src/lib/voiceParser.ts` in-memory via the installed `typescript` compiler):

```bash
node scripts/test-voice-suite.mjs
```

Optional typecheck & lint verification:

```bash
npx tsc --noEmit
npx eslint src
```

---

## 4. 2-Screen Live Demo Guide

1. **Tab 1 — Mechanic Console:** Open `http://localhost:3000` (or click `? Voice Guide` in the masthead to click/speak any command).
2. **Tab 2 — Zero-Click Customer WhatsApp Feed:** Click `Live Feed` in the top-right masthead (opens `http://localhost:3000/?customer=live`) and place both browser windows side by side.
3. **Speak or Click Commands:**
   - Create/update a bay: `"TS 09 4421 ka customer naam Suresh rakho aur brake pad dal do 550"`
   - Push to Customer Screen: `"Ramesh ko WhatsApp bhejo"` — watch Tab 2 switch live with a **New WhatsApp Estimate · Just now** pill.
   - Customer approves & sees UPI QR in Tab 2 -> Mechanic bay in Tab 1 updates instantly with spoken TTS confirmation.
   - Finish with `"bill print karo"` (80mm thermal receipt layout) or `"khata download karo"` (daily CSV export).

---

## 5. Voice Command Matrix

| Domain | Example Spoken Commands | Action |
| :--- | :--- | :--- |
| **Job Cards (Pan-India)** | `"TS09 8877 Pulsar 150 front brake pad engine oil labour 300"`, `"एक्टिवा 3344 इंजन ऑयल और ब्रेक शू बदलो"`, `"AP 28 CD 7712 Activa clutch plate change 950"` | Creates or appends itemized repair bays & deducts live stock |
| **Multi-Intent & Targeting** | `"TS 09 4421 ka customer naam Suresh rakho aur brake pad dal do 550"`, `"Priya ki Activa ka brake shoe 750 karo"`, `"350 nahi 450 labour karo"` | Chains mutations or targets open bays by plate, customer, or bike model |
| **WhatsApp & Billing** | `"Ramesh ko WhatsApp bhejo"`, `"live customer feed kholo"`, `"QR dikhao"`, `"bill close madu"` | Triggers live relay + WhatsApp modal, opens QR, or confirms paid close |
| **Stock Inventory CRUD** | `"add new stock Alloy Rim 1200 qty 3"`, `"stock mein engine oil ka price 520 karo"`, `"clutch plate out of stock karo"` | Mutates shelf catalog synced dynamically with parser & Parts Runner |
| **Parts Runner & Memory** | `"kya kya mangwana hai"`, `"sab parts mangwa liye"`, `"paid bills dikhao"`, `"memory mein Karthik search karo"`, `"4421 pichli baar oil kab badla tha"` | Reads out-of-stock picks, syncs restock, filters vault, recalls history |
| **Admin, Receipts & Dock** | `"UPI ID balaji at okaxis set karo"`, `"default labour 450 karo"`, `"bill print karo"`, `"khata download karo"`, `"Telugu mode on karo"`, `"direct mode on karo"`, `"Ustaad, help"`, `"undo karo"` | Updates shop settings/UPI QR, prints 80mm slip, exports CSV, controls mic/UI |

---

## 6. Architecture Overview

```text
  [ Mic / Wake "Ustaad" / Wispr Flow Burst / Voice Guide Chips ]
                                |
                                v
               useVoiceIO (en-IN / hi-IN / te-IN / auto)
                                |
                                v
   +--------------------------------------------------------+
   | Zero-Key Pan-India Local Parser (src/lib/voiceParser)  |
   |  - Hinglish/Hindi/Telugu/Kannada/Tamil/Marathi rules   |
   |  - Catalog + Live Stock fuzzy matching (partsCatalog)  |
   |  - Multi-intent splitting & performance.now() timing   |
   +--------------------------------------------------------+
            |                                    |
     (high/medium conf)                 (UNCERTAIN_INPUT & key set)
            |                                    v
            |                      [ /api/parse Gemini 2.0 Rescue ]
            v                                    |
   +--------------------------------------------------------+
   | State & Action Dispatcher (src/app/page.tsx)           |
   |  - Workshop Bays · Undo Stack · Voice Confirmation Bar |
   |  - Stock CRUD · Parts Runner · Garage Memory · Admin   |
   |  - Voice Telemetry Log · 80mm Print · Khata CSV Export |
   +--------------------------------------------------------+
            |
            v
   BroadcastChannel + localStorage:v2 <---> [ /?customer=live & /?customer=<plate> ]
```
