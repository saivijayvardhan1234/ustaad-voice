# UstaadVoice — Hands-Free Voice Console for Indian Roadside Mechanics

> **Scaler × Wispr Flow Hackathon (Round 2 — *India Runs on Voice*)**
> A zero-key, voice-first job-card, garage memory, live stock, printable receipt, and WhatsApp/UPI billing console built for two-wheeler & auto-rickshaw mechanics working with greasy hands across India.

### Quick Links

| Resource | Link |
| :--- | :--- |
| **Public GitHub Repo** | https://github.com/saivijayvardhan1234/ustaad-voice |
| **Live Deployed App** | https://ustaad-voice.vercel.app |
| **Live Customer WhatsApp Feed** | https://ustaad-voice.vercel.app/?customer=live |
| **Public YouTube Demo Walkthrough (2:49)** | https://youtu.be/drCiwamqU58 |
| **Pitch Deck** | Submitted as PDF on the Scaler × Wispr Flow Round 2 Portal |

---

## 1. The Problem & Why Voice-First

Across India, neighborhood and roadside two-wheeler & auto garages run on torn paper slips, chalkboards, and slow manual WhatsApp typing:
- Mechanics cannot type on a phone screen mid-repair with engine oil and grease on their hands.
- Workshop speech is naturally **code-mixed across Hinglish, Indian English, Hindi (Devanagari), Telugu/Tenglish, and regional Romanized workshop tokens (Kannada, Tamil, Marathi)**—mixing RTO plates (`"TS 09 44 21"`), bike names (`"Activa"`, `"Pulsar"`, `"Splendor"`), phonetic ASR variants (`"cluch"`, `"brack"`, `"ingine tel"`), and spoken INR corrections (`"350 nahi 450 labour karo"`).
- Mid-repair add-ons stall waiting for customer approval, out-of-stock spare parts are forgotten until evening, and UPI QR billing or paper receipts require separate apps.

**UstaadVoice** turns spoken Pan-India workshop commands directly into itemized ₹ job cards, live customer WhatsApp/UPI screens, stock updates, Parts Runner orders, and printable receipts—hands-free from the workshop floor.

---

## 2. Environment Variables & API Keys

**Zero API keys or `.env` files are required to boot and run the full app.** The **Zero-Key Local Engine** (`src/lib/voiceParser.ts` + `src/lib/partsCatalog.ts`) runs 100% locally out of the box with no external credentials.

All variables listed in [`.env.example`](.env.example) are optional:

| Variable | Purpose | Default | Required |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Enables optional `/api/parse` Hybrid Cloud Rescue (`gemini-2.0-flash`) only when the local parser flags `UNCERTAIN_INPUT`. | `""` | **No** |
| `NEXT_PUBLIC_APP_NAME` | Optional app display label placeholder in `.env.example` (current UI defaults to `UstaadVoice`). | `UstaadVoice` | **No** |

> If `GEMINI_API_KEY` is omitted, blank, or unreachable, `/api/parse` safely falls back to the Zero-Key Local Engine with HTTP `200` and zero console errors.

---

## 3. Fresh-Clone Quickstart (Judge-Proof)

### Option A: Docker Compose (Zero-Config Demo)

```bash
git clone https://github.com/saivijayvardhan1234/ustaad-voice.git
cd ustaad-voice
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) in Chrome or Edge.

### Option B: Local Development (Node.js 20+ / 22+)

```bash
git clone https://github.com/saivijayvardhan1234/ustaad-voice.git
cd ustaad-voice
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in Chrome or Edge.

### Option C: Automated 69-Case Pan-India Voice Stress Suite

Zero external test runner required (compiles `src/lib/partsCatalog.ts` and `src/lib/voiceParser.ts` in-memory via the local `typescript` compiler):

```bash
node scripts/test-voice-suite.mjs
```

Expected output: `69/69 passed, 0 failed` (~150–300ms suite runtime across Hinglish, Hindi Devanagari, Telugu/Tenglish, Romanized Kannada/Tamil/Marathi workshop phrases, Stock CRUD, Admin UPI, Multi-Intent Chaining, and Chrome ASR regression cases).

Optional typecheck & lint verification:

```bash
npx tsc --noEmit
npx eslint src
```

---

## 4. 2-Screen Live Demo Guide (Zero-Click WhatsApp Relay)

Judges can test the real-time mechanic-to-customer loop side by side in under 60 seconds:

1. **Screen 1 — Mechanic Console:** Open `http://localhost:3000` in Chrome or Edge.
   - Click anywhere once to unlock the hands-free mic (`"Ustaad"` wake word), switch to **Mode: Direct**, dictate via **Wispr Flow** into the bottom dock input, or click **Voice Guide** in the top-right masthead (or say `"Ustaad, help"`) to click/run any command directly.
2. **Screen 2 — Customer Live WhatsApp Portal:** Click **Live Feed** in the top-right masthead (opens `http://localhost:3000/?customer=live`) and place both windows side by side. *(You can also open a plate-specific link such as `/?customer=TS%2009%204421`.)*
3. **Run the Live Flow:**
   - **Update or create a bay:** `"TS 09 4421 ka customer naam Suresh rakho aur brake pad dal do 550"`
   - **Push estimate to Screen 2:** `"Ramesh ko WhatsApp bhejo"` (or `"Suresh ko WhatsApp bhejo"` after renaming) — Screen 2 updates live with a **New WhatsApp Estimate · Just now** badge and opens the WhatsApp share modal (`https://wa.me/91...`).
   - **Customer approves & pays on Screen 2:** Click **Approve Estimate** -> dynamic UPI QR (`upi://pay?...`) appears -> click **Confirm & Mark Paid**. Screen 1 updates instantly with spoken TTS feedback.
   - **Print or export:** Say `"bill print karo"` (opens A4 thermal-style receipt print preview) or `"khata download karo"` (downloads `ustaadvoice-khata-YYYY-MM-DD.csv`).

---

## 5. Implemented Feature Inventory & Architecture

### What Is Implemented Today

- **3-Way Hands-Free Voice Input (`src/hooks/useVoiceIO.ts`, `src/app/page.tsx`):**
  - **Continuous `"Ustaad"` Wake Word (`"Ustaad"` / `"ఉస్తాద్"` / `"उस्ताद"`):** Standby listening with chime, live multi-line transcript tray, trailing submit words (`"done"`, `"bas"`, `"ho gaya"`), and 3.0s silence auto-submit.
  - **Direct Mode (`"direct mode on karo"`):** Zero wake-word instant voice command capture.
  - **Wispr Flow Rapid-Burst Auto-Execute:** Detects rapid multi-character desktop dictation bursts (`deltaLen >= 6`) into the dock input and auto-executes after 1.5s (`Esc` cancels).
- **Deterministic Sub-10ms Local NLP + Optional Hybrid Cloud Rescue (`src/lib/voiceParser.ts`, `src/lib/partsCatalog.ts`, `src/app/api/parse/route.ts`):**
  - Supports **22 parser intents**, **43 catalog entries** (34 parts + 9 labour items) merged dynamically with live shelf stock, and **14 two-wheeler/auto vehicle models** locally with zero API keys.
  - **Language & Script Scope:** Web Speech API ASR/TTS exposes **4 locales** (`Auto / en-IN`, `Hindi / hi-IN`, `Telugu / te-IN`, `English / en-IN`), with **Devanagari and Telugu Unicode scripts** supported in wake words, submit triggers, and aliases, alongside **Romanized Hinglish, Indian English, Tenglish, and regional Romanized workshop action/payment vocabulary** (Kannada, Tamil, Marathi tokens).
  - Includes Damerau-Levenshtein + phonetic ASR typo tolerance (`cluch`, `brack`, `sprak`, `ingine`), phone-vs-price vs 4-digit plate disambiguation, compound multi-intent chaining, and universal targeting by plate, customer name, or bike model.
  - Optional `/api/parse` Gemini 2.0 Flash rescue fires only when `GEMINI_API_KEY` is configured and local parsing returns a single `UNCERTAIN_INPUT`.
- **Safety & Error Recovery:**
  - **Voice Confirmation Bar:** Guarded confirmation (`"Haan"` / `"Yes"` / `"Cancel"`) before high-stakes actions (`MARK_PAID`, `APPROVE_ESTIMATE`, `REMOVE_ITEM`, `RESET_DEMO`).
  - **1-Step Voice Undo (`"undo karo"`):** Restores up to 10 recent job-card snapshots.
  - **Uncertain Row Flagging:** Low-confidence repair utterances can be confirmed or removed via voice (`"price confirm karo"` / `"uncertain item hata do"`) or inline buttons.
- **Full Workshop Console Operations:**
  - **Stock Inventory CRUD:** Add custom parts with aliases, update price/quantity, toggle In/Out of Stock, and filter by bike compatibility (dynamically synced with parser & Parts Runner).
  - **Admin Settings & Dynamic UPI QR:** Edit shop name, UPI VPA, mechanic name, default labour rate, shop WhatsApp number, and optional webhook URL; live `upi://pay?...` QR via `qrcode.react`.
  - **Parts Runner & Garage Memory Vault:** Consolidated out-of-stock pick list, WhatsApp shop order copy/send, searchable vehicle records vault, and service visit history recall.
  - **A4 Thermal-Style Receipt Print & Daily Khata CSV Export:** `@media print` A4 portrait receipt sheet (`ThermalReceiptSheet`) and RFC-4180 escaped daily CSV download.
  - **Voice Log Telemetry:** Tracks raw utterance, resolved intent chain, `Local` vs `Hybrid` engine, parse latency in `ms`, and confidence, plus KPI cards (**Total Commands**, **Avg Parse Latency**, **Multi-Intent Chained**).
  - **Live Cross-Tab Sync & WhatsApp Relay:** `localStorage` (`:v2` keys) + `BroadcastChannel` (`ustaadvoice-live-sync`) + `storage` events sync Mechanic Console and `/?customer=live` / `/?customer=<plate>`, paired with real `https://wa.me/91...` share links and an optional non-blocking HTTPS webhook POST.

### Architecture Flow

```text
  [ Mic / Wake "Ustaad" / Direct Mode / Wispr Flow Burst / Voice Guide ]
                                    |
                                    v
              useVoiceIO (Auto en-IN / hi-IN / te-IN / en-IN)
                                    |
                                    v
   +---------------------------------------------------------------+
   | Zero-Key Local Parser (src/lib/voiceParser.ts — 22 Intents)   |
   |  - Hinglish / English / Hindi (Devanagari) / Telugu (Tenglish)|
   |  - Romanized Kannada / Tamil / Marathi workshop tokens        |
   |  - 43 catalog items (34 parts, 9 labour) · 14 vehicle models  |
   |  - Multi-intent splitting & performance.now() latency timing  |
   +---------------------------------------------------------------+
            |                                       |
     (high/medium conf)                (single UNCERTAIN_INPUT & key set)
            |                                       v
            |                         [ /api/parse Gemini 2.0 Rescue ]
            v                                       |
   +---------------------------------------------------------------+
   | State & Action Dispatcher (src/app/page.tsx)                  |
   |  - Workshop Bays · Undo Stack · Voice Confirmation Bar        |
   |  - Stock CRUD · Parts Runner · Garage Memory · Admin UPI QR   |
   |  - Voice Telemetry Log · A4 Receipt Print · Khata CSV Export  |
   +---------------------------------------------------------------+
            |
            v
   BroadcastChannel + localStorage:v2 <---> [ /?customer=live & /?customer=<plate> ]
```

### Honest Prototype Scope & Production Roadmap

- **Current Prototype Scope:**
  - Speech capture uses browser **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition` in Chromium browsers) across **4 ASR/TTS locales** (`Auto / en-IN`, `Hindi / hi-IN`, `Telugu / te-IN`, `English / en-IN`), alongside desktop **Wispr Flow** burst dictation into the command bar.
  - Persistence and live 2-screen sync run client-side via browser **`localStorage` (`:v2`)**, **`BroadcastChannel`**, and **`storage`** events (same browser profile/origin).
  - Customer messaging generates real prefilled **`https://wa.me/91...`** deep links plus an optional non-blocking HTTPS webhook POST configured in Admin Settings.
- **Production Roadmap:**
  - Multi-device cloud database (PostgreSQL / Supabase) with real-time WebSockets so customers open live estimate links on their own mobile phones over 4G/5G.
  - Automated **WhatsApp Business Cloud API** outbound/inbound approval hooks.
  - Dedicated on-device / Whisper-based noisy-roadside ASR pipeline for offline-first rural workshops.

---

## 6. Voice Command Cheat Sheet

| Category | Spoken Command (Try Saying or Clicking in Voice Guide) | Language / Mode | Outcome |
| :--- | :--- | :--- | :--- |
| **Create Bay** | `"TS09 8877 Pulsar 150 front brake pad engine oil labour 300"` | Hinglish | Creates new bay with itemized parts & labour |
| **Regional Create** | `"AP 28 CD 7712 Activa clutch plate change 950"` | Tenglish / Telugu | Creates Activa bay with ₹950 clutch plate |
| **Kannada Create** | `"KA 01 EF 2290 Splendor chain sprocket badlisu 850"` | Kannada | Creates Splendor bay & flags chain sprocket |
| **Hindi Script** | `"एक्टिवा 3344 इंजन ऑयल और ब्रेक शू बदलो"` | Hindi Devanagari | Parses Devanagari bike & parts into new bay |
| **Multi-Intent Chain** | `"TS 09 4421 ka customer naam Suresh rakho aur brake pad dal do 550"` | Hinglish Chain | Renames customer & adds ₹550 brake pad in 1 turn |
| **Universal Target** | `"Priya ki Activa ka brake shoe 750 karo"` | Customer + Model | Targets Priya's Activa & updates brake shoe to ₹750 |
| **Price Fix** | `"350 nahi 450 labour karo"` | Hinglish | Updates active bay labour from ₹350 to ₹450 |
| **WhatsApp Relay** | `"Ramesh ko WhatsApp bhejo"` | Hinglish | Pushes estimate to `/?customer=live` & opens share modal |
| **Live Feed** | `"live customer feed kholo"` | Hinglish | Opens `/?customer=live` in a new tab |
| **Guarded Close** | `"bill close madu"` | Kannada | Opens Voice Confirmation Bar before marking paid |
| **Stock Add** | `"add new stock Alloy Rim 1200 qty 3"` | English | Adds custom part to shelf stock & voice parser |
| **Stock Price** | `"stock mein engine oil ka price 520 karo"` | Hinglish | Updates catalog price & syncs parser |
| **Stock Out** | `"clutch plate out of stock karo"` | Hinglish | Marks out of stock & adds to Parts Runner |
| **Parts Runner** | `"kya kya mangwana hai"` | Hinglish | Reads out-of-stock parts needed across open bays |
| **Admin UPI QR** | `"UPI ID balaji at okaxis set karo"` | Spoken Handle | Updates shop UPI ID (`balaji@okaxis`) & QR code |
| **Memory Search** | `"memory mein Karthik search karo"` | Hinglish | Opens Garage Memory filtered to Karthik |
| **Print & CSV** | `"bill print karo"` / `"khata download karo"` | Hinglish | Opens A4 receipt print / downloads daily CSV |
| **Hands-Free & Undo** | `"direct mode on karo"` / `"undo karo"` / `"Ustaad, help"` | Dock Controls | Toggles Direct Mode, rolls back last edit, opens Guide |
