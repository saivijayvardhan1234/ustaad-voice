import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const ts = require('typescript')

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')

const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ustaad-voice-suite-'))

function loadCompiledModule(relPath, replacements = {}) {
  const absPath = path.join(repoRoot, relPath)
  let source = fs.readFileSync(absPath, 'utf8')
  for (const [from, to] of Object.entries(replacements)) {
    source = source.replaceAll(from, to)
  }
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const outFile = path.join(buildDir, `${path.basename(relPath, '.ts')}.cjs`)
  fs.writeFileSync(outFile, compiled.outputText, 'utf8')
  return require(outFile)
}

const { PARTS_CATALOG } = loadCompiledModule('src/lib/partsCatalog.ts')
const { parseVoiceCommands } = loadCompiledModule('src/lib/voiceParser.ts', {
  "'@/lib/partsCatalog'": "'./partsCatalog.cjs'",
})

const liveStock = PARTS_CATALOG.map((p) => ({
  id: p.id,
  name: p.name,
  price: p.defaultPrice,
  inStock: true,
  aliases: p.aliases,
}))

const options = {
  defaultLabourRate: 350,
  defaultRtoPrefix: 'TS 09',
  liveStock,
  activePlates: ['TS 09 EF 4821', 'TS 09 AB 1192', 'TS 09 CD 3304', 'TS 09 GH 4421'],
  activeCustomerNames: ['Ramesh Yadav', 'Karthik Gowda', 'Priya Nair', 'Imran Shaikh', 'Suresh Reddy'],
  activeItemNames: [
    'Engine Oil',
    'Front Brake Pad',
    'Rear Brake Shoe',
    'Clutch Plate Kit',
    'Spark Plug',
    'General Service Labour',
  ],
}

const ACTIVE_PLATE = 'TS 09 EF 4821'

const tests = [
  // --- 1. Pan-India Happy Paths ---
  {
    group: 'Pan-India Happy Path',
    name: 'Hinglish create Pulsar bay with parts & labour',
    input: 'TS09 8877 Pulsar 150 front brake pad engine oil labour 300',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CREATE_JOB_CARD')
      assert.match(cmds[0].plate, /8877/)
      assert.match(cmds[0].vehicleModel, /Pulsar/i)
      assert.ok(cmds[0].items.length >= 2)
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Telugu/Tenglish Activa clutch plate job card',
    input: 'AP 28 CD 7712 Activa clutch plate change 950',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CREATE_JOB_CARD')
      assert.equal(cmds[0].plate, 'AP 28 CD 7712')
      assert.match(cmds[0].vehicleModel, /Activa/i)
      assert.equal(cmds[0].items[0].price, 950)
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Kannada/Bangalore Splendor chain sprocket replacement',
    input: 'KA 01 EF 2290 Splendor chain sprocket badlisu 850',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CREATE_JOB_CARD')
      assert.equal(cmds[0].plate, 'KA 01 EF 2290')
      assert.match(cmds[0].vehicleModel, /Splendor/i)
      assert.ok(cmds[0].items.some((i) => /Chain/i.test(i.name) && i.price === 850))
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Tamil Shine spark plug job card',
    input: 'TN 09 AB 1122 Shine spark plug maathu 180',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CREATE_JOB_CARD')
      assert.equal(cmds[0].plate, 'TN 09 AB 1122')
      assert.ok(cmds[0].items.some((i) => /Spark Plug/i.test(i.name) && i.price === 180))
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Hindi Devanagari Activa engine oil & brake shoe',
    input: 'एक्टिवा 3344 इंजन ऑयल और ब्रेक शू बदलो',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CREATE_JOB_CARD')
      assert.match(cmds[0].plate, /3344/)
      assert.ok(cmds[0].items.some((i) => /Engine Oil/i.test(i.name)))
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Marathi Activa brake shoe change',
    input: 'MH 12 PQ 4321 Activa brake shoe badla 350',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CREATE_JOB_CARD')
      assert.equal(cmds[0].plate, 'MH 12 PQ 4321')
      assert.ok(cmds[0].items.some((i) => /Brake Shoe/i.test(i.name) && i.price === 350))
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Recall vehicle service history by 4 digits',
    input: '4421 pichli baar oil kab badla tha',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'RECALL_HISTORY')
      assert.match(cmds[0].plateQuery ?? '', /4421/)
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Read daily khata summary',
    input: 'aaj ka hisab batao',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'READ_SUMMARY')
      assert.equal(cmds[0].scope, 'DAILY_KHATA')
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Set delivery deadline in Hinglish',
    input: 'shaam 6 baje tak ready karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'SET_DEADLINE')
      assert.match(cmds[0].deadline, /6/i)
    },
  },
  {
    group: 'Pan-India Happy Path',
    name: 'Customer approval in Bangalore Kannada',
    input: 'bill close madu',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'WORKFLOW_ACTION')
      assert.equal(cmds[0].action, 'MARK_PAID')
    },
  },

  // --- 2. Wild & Untrained Judge Inputs ---
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'ASR typo: cluch + brack',
    input: 'cluch plate aur brack pad dal do',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.ok(cmds[0].items.some((i) => /Clutch Plate/i.test(i.name)))
      assert.ok(cmds[0].items.some((i) => /Brake Pad/i.test(i.name)))
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'ASR typo: sprak + ingine oil',
    input: 'ingine oil aur sprak plug add karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.ok(cmds[0].items.some((i) => /Engine Oil/i.test(i.name)))
      assert.ok(cmds[0].items.some((i) => /Spark Plug/i.test(i.name)))
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Phone number never parsed as item price',
    input: 'Ramesh phone number 9876543210 save karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'SET_CUSTOMER_PHONE')
      assert.equal(cmds[0].phone, '9876543210')
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Spaced 4-digit registration plate TS 09 44 21',
    input: 'TS 09 44 21 ka rear brake shoe 320 add karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.match((cmds[0].targetPlate ?? '').replace(/\s+/g, ''), /4421/)
      assert.equal(cmds[0].items[0].price, 320)
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Uncataloged custom repair WITH explicit price',
    input: 'rear mudguard welding 400',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.equal(cmds[0].items[0].price, 400)
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Noisy uncertain ASR input flags for confirmation (or low confidence)',
    input: 'uhh... khrr... brake maybe 50 rupees?',
    check: (cmds) => {
      assert.ok(
        cmds[0]?.intent === 'UNCERTAIN_INPUT' || cmds[0]?.confidence === 'low' || cmds[0]?.confidence === 'medium',
      )
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Absurd price >15000 does not inject bogus INR amount',
    input: 'engine oil 95000 rupees',
    check: (cmds) => {
      if (cmds[0]?.intent === 'ADD_ITEM') {
        assert.ok(cmds[0].items[0].price <= 15000, `Unexpected absurd price ${cmds[0].items[0].price}`)
      } else {
        assert.equal(cmds[0]?.intent, 'UNCERTAIN_INPUT')
      }
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Accidental wake chatter ("arey chai leke aa") does not mutate job card',
    input: 'Ustaad arey chai leke aa',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UNCERTAIN_INPUT')
      assert.equal(cmds[0].shouldFlagOnCard, false)
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Off-topic chatter ("the weight loss 300") never creates fake part',
    input: 'the weight loss 300',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UNCERTAIN_INPUT')
      assert.equal(cmds[0].shouldFlagOnCard, false)
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Correction / removal ("arre nahi nahi spark plug nikal do")',
    input: 'arre nahi nahi spark plug nikal do',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'REMOVE_ITEM')
      assert.match(cmds[0].targetName, /spark/i)
    },
  },
  {
    group: 'Wild & Untrained Judge Inputs',
    name: 'Vague noise without repair ("drop it") stays unflagged UNCERTAIN_INPUT',
    input: 'drop it',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UNCERTAIN_INPUT')
      assert.equal(cmds[0].shouldFlagOnCard, false)
    },
  },

  // --- 3. Multi-Intent Chains & Non-Split Multi-Part Lists ---
  {
    group: 'Multi-Intent & Lists',
    name: 'Chain: customer name + add brake pad 550 on bay 4421',
    input: 'TS 09 4421 ka customer naam Suresh rakho aur brake pad dal do 550',
    check: (cmds) => {
      assert.ok(cmds.length >= 2, `Expected >=2 chained intents, got ${cmds.length}`)
      assert.equal(cmds[0]?.intent, 'SET_CUSTOMER_NAME')
      assert.match(cmds[0].customerName, /Suresh/i)
      assert.equal(cmds[1]?.intent, 'ADD_ITEM')
      assert.ok(cmds[1].items.some((i) => /Brake Pad/i.test(i.name) && i.price === 550))
    },
  },
  {
    group: 'Multi-Intent & Lists',
    name: 'Non-split multi-part list stays unified ADD_ITEM',
    input: 'engine oil aur brake pad add karo',
    check: (cmds) => {
      assert.equal(cmds.length, 1)
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.ok(cmds[0].items.length >= 2)
    },
  },
  {
    group: 'Multi-Intent & Lists',
    name: 'Chain: save phone + set deadline',
    input: 'Ramesh ka number 9848012345 save karo aur shaam 6 baje tak ready karo',
    check: (cmds) => {
      assert.ok(cmds.length >= 2)
      assert.equal(cmds[0]?.intent, 'SET_CUSTOMER_PHONE')
      assert.equal(cmds[0].phone, '9848012345')
      assert.equal(cmds[1]?.intent, 'SET_DEADLINE')
    },
  },

  // --- 4. Universal Customer / Model / Price Targeting ---
  {
    group: 'Universal Targeting',
    name: 'Customer + Model target price edit ("Priya ki Activa ka brake shoe 750 karo")',
    input: 'Priya ki Activa ka brake shoe 750 karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UPDATE_PRICE')
      assert.equal(cmds[0].newPrice, 750)
      assert.match(cmds[0].targetCustomer ?? '', /Priya/i)
      assert.match(cmds[0].targetModel ?? '', /Activa/i)
    },
  },
  {
    group: 'Universal Targeting',
    name: 'Send WhatsApp estimate by customer name',
    input: 'Ramesh ko WhatsApp bhejo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'WORKFLOW_ACTION')
      assert.equal(cmds[0].action, 'SEND_ESTIMATE')
      assert.match(cmds[0].targetCustomer ?? '', /Ramesh/i)
    },
  },
  {
    group: 'Universal Targeting',
    name: 'Select bay by customer + vehicle name',
    input: 'Karthik ki Splendor kholo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'SELECT_BAY')
      assert.match(cmds[0].customerQuery ?? '', /Karthik/i)
    },
  },
  {
    group: 'Universal Targeting',
    name: 'Add item targeted by customer + model name',
    input: 'Imran ke Pulsar mein spark plug add karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.match(cmds[0].targetCustomer ?? '', /Imran/i)
      assert.match(cmds[0].targetModel ?? '', /Pulsar/i)
    },
  },
  {
    group: 'Universal Targeting',
    name: 'Inline bay labour correction ("350 nahi 450 labour karo")',
    input: '350 nahi 450 labour karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UPDATE_PRICE')
      assert.equal(cmds[0].newPrice, 450)
    },
  },

  // --- 5. Stock Inventory CRUD (Chunk 7) ---
  {
    group: 'Stock CRUD',
    name: 'Add new custom stock item with 4-digit price and qty',
    input: 'add new stock Alloy Rim 1200 qty 3',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'ADD_PART')
      assert.equal(cmds[0].price, 1200)
      assert.equal(cmds[0].qty, 3)
    },
  },
  {
    group: 'Stock CRUD',
    name: 'Update stock catalog price',
    input: 'stock mein engine oil ka price 520 karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'UPDATE_PRICE')
      assert.equal(cmds[0].price, 520)
    },
  },
  {
    group: 'Stock CRUD',
    name: 'Update stock quantity',
    input: 'spark plug qty 8 karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'UPDATE_QTY')
      assert.equal(cmds[0].qty, 8)
    },
  },
  {
    group: 'Stock CRUD',
    name: 'Mark stock part out of stock',
    input: 'clutch plate out of stock karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'SET_STATUS')
      assert.equal(cmds[0].inStock, false)
    },
  },
  {
    group: 'Stock CRUD',
    name: 'Mark stock part back in stock',
    input: 'clutch plate in stock karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'SET_STATUS')
      assert.equal(cmds[0].inStock, true)
    },
  },
  {
    group: 'Stock CRUD',
    name: 'Filter out of stock parts',
    input: 'out of stock parts dikhao',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'FILTER')
      assert.equal(cmds[0].filterQuery, 'out')
    },
  },

  // --- 6. Admin Settings (Chunk 7) ---
  {
    group: 'Admin Settings',
    name: 'Set UPI ID with spoken "at"',
    input: 'UPI ID balaji at okaxis set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_UPI')
      assert.equal(cmds[0].upiId, 'balaji@okaxis')
    },
  },
  {
    group: 'Admin Settings',
    name: 'Set shop name',
    input: 'shop name Sharma Auto Works set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_SHOP_NAME')
      assert.match(cmds[0].shopName ?? '', /Sharma Auto Works/i)
    },
  },
  {
    group: 'Admin Settings',
    name: 'Set default labour rate',
    input: 'default labour 450 karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_DEFAULT_LABOUR')
      assert.equal(cmds[0].defaultLabourRate, 450)
    },
  },
  {
    group: 'Admin Settings',
    name: 'Set mechanic name',
    input: 'mechanic name Raju set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_MECH_NAME')
      assert.match(cmds[0].mechName ?? '', /Raju/i)
    },
  },
  {
    group: 'Admin Settings',
    name: 'Set admin WhatsApp number',
    input: 'admin whatsapp 9876543210 set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_WHATSAPP')
      assert.match(cmds[0].whatsapp ?? '', /9876543210/)
    },
  },

  // --- 7. Parts Runner, Garage Memory & Uncertain Row Confirm ---
  {
    group: 'Runner & Memory',
    name: 'Parts runner read list',
    input: 'kya kya mangwana hai',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'RUNNER_ACTION')
      assert.equal(cmds[0].runnerOp, 'READ_LIST')
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Parts runner mark all ordered',
    input: 'sab parts mangwa liye',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'RUNNER_ACTION')
      assert.equal(cmds[0].runnerOp, 'MARK_ALL_ORDERED')
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Parts runner copy WhatsApp order',
    input: 'shop order copy karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'RUNNER_ACTION')
      assert.equal(cmds[0].runnerOp, 'COPY_ORDER')
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Memory filter Paid Bills',
    input: 'paid bills dikhao',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'MEMORY_ACTION')
      assert.equal(cmds[0].memoryOp, 'FILTER')
      assert.equal(cmds[0].filter, 'Paid Bills')
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Memory live search Karthik',
    input: 'memory mein Karthik search karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'MEMORY_ACTION')
      assert.equal(cmds[0].memoryOp, 'SEARCH')
      assert.match(cmds[0].query ?? '', /Karthik/i)
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Guarded reset demo command',
    input: 'reset demo karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'MEMORY_ACTION')
      assert.equal(cmds[0].memoryOp, 'RESET_DEMO')
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Confirm uncertain row price',
    input: 'price confirm karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CONFIRM_ROW_ACTION')
      assert.equal(cmds[0].rowOp, 'CONFIRM')
    },
  },
  {
    group: 'Runner & Memory',
    name: 'Reject uncertain row item',
    input: 'uncertain item hata do',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'CONFIRM_ROW_ACTION')
      assert.equal(cmds[0].rowOp, 'REJECT')
    },
  },

  // --- 8. Voice Dock Controls & Chunk 8 UI Actions (Help, Print, CSV Export) ---
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Switch recognition language to Telugu',
    input: 'Telugu mode on karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_DOCK_ACTION')
      assert.equal(cmds[0].dockOp, 'SET_LANGUAGE')
      assert.equal(cmds[0].language, 'Telugu')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Enable direct voice mode',
    input: 'direct mode on karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_DOCK_ACTION')
      assert.equal(cmds[0].dockOp, 'SET_VOICE_MODE')
      assert.equal(cmds[0].voiceMode, 'direct')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Mute TTS replies',
    input: 'mute voice',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_DOCK_ACTION')
      assert.equal(cmds[0].dockOp, 'SET_TTS')
      assert.equal(cmds[0].ttsEnabled, false)
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Open live customer WhatsApp feed',
    input: 'live customer feed kholo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'OPEN_LIVE_CUSTOMER')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Open Voice Guide via "Ustaad, help"',
    input: 'Ustaad, help',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'OPEN_HELP')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Open Voice Guide in Telugu ("em cheppali")',
    input: 'em cheppali',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'OPEN_HELP')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Trigger thermal bill receipt print ("bill print karo")',
    input: 'bill print karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'PRINT_RECEIPT')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Trigger Daily Khata CSV export ("khata download karo")',
    input: 'khata download karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'EXPORT_KHATA')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Open QR Pay modal ("QR dikhao")',
    input: 'QR dikhao',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'OPEN_PAY')
    },
  },
  {
    group: 'Dock & Chunk 8 Actions',
    name: 'Undo last command ("undo karo")',
    input: 'undo karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UNDO_LAST')
    },
  },

  // --- 9. Real Chrome ASR Mishearing Regressions (Chunk 8.5) ---
  {
    group: 'Chrome ASR Regressions',
    name: 'Khata ASR variant: "Kata download karo"',
    input: 'Kata download karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'EXPORT_KHATA')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Spaced phone number: "customer number 7036 749 408"',
    input: 'customer number 7036 749 408',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'SET_CUSTOMER_PHONE')
      assert.equal(cmds[0].phone, '7036749408')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'UPI + Suzuki Access collision guard: "UPA ID Vijay at ok access set karo"',
    input: 'UPA ID Vijay at ok access set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_UPI')
      assert.equal(cmds[0].upiId, 'vijay@okaxis')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'UPI Upadi variant + Suzuki Access guard: "Upadi Vijay at ok access set karo"',
    input: 'Upadi Vijay at ok access set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_UPI')
      assert.equal(cmds[0].upiId, 'vijay@okaxis')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Stock add ASR variant: "and new stock alloy room 1200 cutie three"',
    input: 'and new stock alloy room 1200 cutie three',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'ADD_PART')
      assert.equal(cmds[0].partName, 'Alloy Rim')
      assert.equal(cmds[0].price, 1200)
      assert.equal(cmds[0].qty, 3)
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Add Alloy Rim to job card: "alloy Rim add karo"',
    input: 'alloy Rim add karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADD_ITEM')
      assert.equal(cmds[0].items[0].name, 'Alloy Rim')
      assert.equal(cmds[0].items[0].price, 1200)
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Karo heard as crore: "Priya ka Activa ka brake shoe 750 crore"',
    input: 'Priya ka Activa ka brake shoe 750 crore',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UPDATE_PRICE')
      assert.equal(cmds[0].newPrice, 750)
      assert.equal(cmds[0].targetCustomer, 'Priya Nair')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'UPI upaid ASR prefix: "upaid Vijay at ok access set karo"',
    input: 'upaid Vijay at ok access set karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'ADMIN_ACTION')
      assert.equal(cmds[0].adminOp, 'SET_UPI')
      assert.equal(cmds[0].upiId, 'vijay@okaxis')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Khata ASR Qatar variant: "Qatar download karo"',
    input: 'Qatar download karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'VOICE_UI_ACTION')
      assert.equal(cmds[0].uiAction, 'EXPORT_KHATA')
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Stock out-of-stop ASR variant: "clutch plate out of stop karo"',
    input: 'clutch plate out of stop karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'STOCK_ACTION')
      assert.equal(cmds[0].stockOp, 'SET_STATUS')
      assert.equal(cmds[0].partName, 'Clutch Plate Kit')
      assert.equal(cmds[0].inStock, false)
    },
  },
  {
    group: 'Chrome ASR Regressions',
    name: 'Brake shoe ASR break Shu variant: "Priya ki Activa ka break Shu 750 karo"',
    input: 'Priya ki Activa ka break Shu 750 karo',
    check: (cmds) => {
      assert.equal(cmds[0]?.intent, 'UPDATE_PRICE')
      assert.equal(cmds[0].newPrice, 750)
      assert.equal(cmds[0].targetHint, 'Rear Brake Shoe')
      assert.equal(cmds[0].targetCustomer, 'Priya Nair')
      assert.match(cmds[0].targetModel ?? '', /Activa/i)
    },
  },
]

let passed = 0
let failed = 0
const startedAt = performance.now()

for (const tc of tests) {
  const cmds = parseVoiceCommands(tc.input, ACTIVE_PLATE, options)
  try {
    tc.check(cmds)
    passed++
    console.log(`PASS [${tc.group}] ${tc.name} -> ${cmds.map((c) => c.intent).join(' + ')}`)
  } catch (err) {
    failed++
    console.error(`FAIL [${tc.group}] ${tc.name}`)
    console.error(`  Input:  ${tc.input}`)
    console.error(`  Output: ${JSON.stringify(cmds)}`)
    console.error(`  Error:  ${err.message}`)
  }
}

const totalMs = (performance.now() - startedAt).toFixed(1)
try {
  fs.rmSync(buildDir, { recursive: true, force: true })
} catch {
  // ignore cleanup failure
}

console.log(`\nUstaadVoice Stress Suite Summary: ${passed}/${tests.length} passed, ${failed} failed (${totalMs}ms total)`)
if (failed > 0) {
  process.exitCode = 1
}
