import {
  detectVehicleModel,
  extractSpokenPrice,
  findCatalogParts,
  maskNonPriceTokens,
  normalizeHinglishNumbers,
  type LiveStockPartEntry,
  type PartCategory,
} from '@/lib/partsCatalog'

export interface ParseVoiceOptions {
  defaultLabourRate?: number
  liveStock?: LiveStockPartEntry[]
  activeItemNames?: string[]
  activeCustomerNames?: string[]
}

export type VoiceConfidence = 'high' | 'medium' | 'low'

export interface ParsedLineItem {
  name: string
  detail: string
  price: number
  category: PartCategory
  needsApproval: boolean
  stock: boolean
}

export type ParsedVoiceResult =
  | {
      intent: 'NAVIGATE_TAB'
      tab: 'floor' | 'parts' | 'log' | 'memory' | 'admin'
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'SELECT_BAY'
      ordinal?: number
      selectLast?: boolean
      plate?: string
      modelQuery?: string
      customerQuery?: string
      showHistory: boolean
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'SET_CUSTOMER_PHONE'
      phone: string
      plate?: string
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'CREATE_JOB_CARD'
      plate: string
      vehicleModel: string
      color: 'orange' | 'blue' | 'green'
      items: ParsedLineItem[]
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'RECALL_HISTORY'
      plateQuery?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'UPDATE_PRICE'
      oldPrice?: number
      newPrice: number
      targetHint?: string
      plate?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'REMOVE_ITEM'
      targetName: string
      plate?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'ADD_ITEM'
      items: ParsedLineItem[]
      plate?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'ORDER_PARTS'
      parts: ParsedLineItem[]
      plate?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'WORKFLOW_ACTION'
      action: 'SEND_ESTIMATE' | 'APPROVE_ESTIMATE' | 'MARK_PAID'
      plate?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'UNCERTAIN_INPUT'
      rawText: string
      suggestedName: string
      suggestedPrice: number
      shouldFlagOnCard: boolean
      clarificationPrompt: string
      confidence: 'low'
      spokenReply: string
      summary: string
    }

// Navigation tab regex — matches Hinglish / Telugu / English tab commands
const NAVIGATE_TAB_REGEX =
  /(?:\b(?:admin(?:\s+(?:panel|settings?|page|tab))?|shop\s+settings?|settings?|garage\s+memory|memory\s+(?:tab|vault|page|open|kholo|karo|cheyyi|choodu|chudu|jao)|(?:go\s+to|switch\s+to|open|show|kholo|dikhao|choodu|chudu|chupinchu)\s+(?:garage\s+memory|memory|parts\s+runner|stock|voice\s+log|activity\s+log|workshop(?:\s+floor)?|admin|settings?)|parts\s+runner(?:\s+(?:open|kholo|karo|cheyyi|tab))?|parts\s+tab|stock\s+(?:panel|table|tab|open|kholo|cheyyi|dikhao)|voice\s+log(?:\s+(?:open|kholo|karo|cheyyi))?|activity\s+log|workshop\s+floor|workshop(?:\s+(?:open|kholo|karo|cheyyi|tab))?|floor\s+(?:open|kholo|karo|cheyyi))\b|వర్క్‌షాప్|పార్ట్స్\s*రన్నర్|గ్యారేజ్\s*మెమరీ)/i

// Pure ordinal words (safe even before "di", "history", etc.) and cardinal words (require bay/bike/card/number context)
const PURE_ORDINAL_MAP: Record<string, number> = {
  first: 1, '1st': 1, pehla: 1, pehli: 1, pehle: 1, pahla: 1, modati: 1, modatu: 1,
  second: 2, '2nd': 2, doosra: 2, doosri: 2, dusra: 2, dusri: 2, rendava: 2, rendovu: 2,
  third: 3, '3rd': 3, teesra: 3, teesri: 3, tisra: 3, mudova: 3, muduva: 3, moodava: 3,
  fourth: 4, '4th': 4, chautha: 4, chauthi: 4, naalugava: 4,
  fifth: 5, '5th': 5, paanchva: 5, panchva: 5, aidava: 5,
}

const CARDINAL_BAY_MAP: Record<string, number> = {
  one: 1, ek: 1, okati: 1,
  two: 2, rendu: 2,
  three: 3, teen: 3, mudu: 3,
  four: 4, char: 4, chaar: 4, naalugu: 4,
  five: 5, panch: 5, paanch: 5, aidu: 5,
}

const PURE_ORDINAL_PATTERN = Object.keys(PURE_ORDINAL_MAP).join('|')
const CARDINAL_BAY_PATTERN = Object.keys(CARDINAL_BAY_MAP).join('|')

// Matches ordinals, "last/latest bay", or bay/card numbers 1-5
const SELECT_BAY_REGEX = new RegExp(
  `(?:\\b(${PURE_ORDINAL_PATTERN})(?:\\s+(?:di|ki|ka|bay|card|bike|number|wala|waala|wali|one|no\\.?))?\\b|\\b(${CARDINAL_BAY_PATTERN})\\s+(?:bay|card|bike|number|wala|waala|wali|no\\.?)\\b|\\b(?:bay|card|bike)\\s*(?:number|no\\.?)?\\s*([1-5])\\b|\\b(?:number|no\\.?)\\s*([1-5])\\b)`,
  'i',
)
const SELECT_LAST_BAY_REGEX =
  /\b(?:last|latest|aakhri|akhri)\s+(?:bay|card|bike|wala|waala|wali|history|record)\b/i
const BAY_NAV_VERB_REGEX =
  /\b(?:open|go\s+to|switch\s+to|kholo|karu|karo|select|batao|dikhao|show|chupinchu|history|past|previous|last\s+time|old|khata|cheyyi|choodu|chudu|bay|card|bike|memory|record|records)\b/i
const SHOW_HISTORY_IN_BAY =
  /\b(?:history|service\s+history|past|previous|last\s+time|old|pichli\s+baar|pichla|purana|records?|khata|vault|memory|mundu)\b/i

const NOISE_MARKER_REGEX =
  /\b(?:uh+|um+|hmm+|khrr+|shhh+|noisy|noise|garbled|unclear|shayad|maybe|pata nahi)\b/i

const APPROVAL_ADDON_REGEX =
  /\b(?:jal gaya|add-?on|addon|extra|kharab|mid-?repair|needs? approval|approval|toot gaya|broken|damaged|worn|poyindi)\b/i

const ORDER_PARTS_REGEX =
  /(?:\b(?:shop\s+se\s+mangwa\w*|mangwa\w*|order\s+from\s+shop|parts\s+runner|out\s+of\s+stock|dukhan\s+se|dukaan\s+se|shop\s+nunchi|shop\s+lo\s+teesukura|market\s+se|order\s+karo)\b|షాప్\s*నుంచి)/i

const RECALL_HISTORY_REGEX =
  /(?:\b(?:pichli\s+baar|pichla|last\s+time(?:\s+em\s+chesam)?|history|memory|oil\s+kab|mundu(?:\s+em)?|record|khata|purana|previous|past|kab\s+badla|kab\s+hua)\b|హిస్టరీ)/i

const REMOVE_ITEM_REGEX =
  /(?:\b(?:hata\s+do|hatado|hatao|remove|nikal\s+do|nikaldo|nikalo|cancel|delete|teeseyi|teesei|theesey|drop)\b|తీయండి|తీసేయండి)/i

const CREATE_CUE_REGEX =
  /\b(?:naya card|new card|new job|create|banao|bana do|entry karo|open bay)\b/i

const MARK_PAID_REGEX =
  /(?:^paid[.!?…]*$|(?:\b(?:pe\s+kar\s+diy[ae]|pe\s+kar\s+do|pe\s+kardiya|pay\s+kar\s+diy[ae]|pay\s+kardiye|pay\s+kardiya|pay\s+kar\s+do|paid\s+kar\s+do|paid\s+ho\s+gaya|mark(?:ed)?\s+paid|payment\s+done|payment\s+received|payment\s+ho\s+gaya|settled|cleared|cash\s+received|upi\s+done|gpay\s+done|phonepe\s+done|paytm\s+done|paisa\s+aa\s+gaya|paise\s+aa\s+gaye|paise\s+mil\s+gaye|paise\s+de\s+diye|paisa\s+de\s+diya|hisab\s+clear|hisaab\s+clear|bill\s+paid|bill\s+clear|bill\s+zala|kaasu\s+kuduthutan|paisa\s+aaya|dabbulu\s+ichadu|dabbulu\s+ichaadu|paisalu\s+ichadu|dabbulu\s+vachayi|dabbulu\s+vachaayi|pay\s+chesadu|pay\s+chesaadu|payment\s+aipoyindi|payment\s+ayipoyindi|bill\s+kattesadu|bill\s+kattesaadu|bill\s+kattaru)\b|పేమెంట్\s*అయిపోయింది|డబ్బులు\s*ఇచ్చాడు|పేమెంట్\s*అయ్యింది|బిల్\s*కట్టేశాడు))/i

const APPROVE_ESTIMATE_REGEX =
  /(?:\b(?:approve|approved|confirm|confirmed|customer\s+agreed|customer\s+said\s+yes|customer\s+approved|ok\s+bol\s+diya|ok\s+kar\s+diya|haan\s+bol\s+diya|manzoor|approve\s+chesadu|approve\s+chesaadu|ok\s+cheppadu|ok\s+cheppaadu)\b|సరే\s*చెప్పాడు|అప్రూవ్)/i

const SEND_ESTIMATE_REGEX =
  /(?:\b(?:send\s+estimate|customer\s+ko\s+bhejo|whatsapp\s+bhejo|estimate\s+bhejo|whatsapp\s+estimate|estimate\s+send|bill\s+bhejo|whatsapp\s+pampu|bill\s+pampu|estimate\s+pampu)\b|వాట్సాప్\s*పంపు|బిల్\s*పంపు)/i

function hasCardFlagSignal(text: string): boolean {
  const hasPriceCue = /₹|\b(?:rs\.?|rupees?|rupaye)\b|\d+/i.test(text)
  const hasHardwareNoun =
    /\b(?:change|replace|bracket|part|nut|bolt|wire|cable|brake|oil|clutch|plug|filter|chain|shoe|pad|bulb|horn|battery|tyre|tire|tube|mirror|relay|gasket|shocker|bearing)\b/i.test(
      text,
    ) || /(?:ఆయిల్|బ్రేక్|క్లచ్|ప్లగ్|చైన్|బ్యాటరీ|పంక్చర్)/.test(text)
  return hasPriceCue || hasHardwareNoun
}

function extractFullPlate(text: string): string | null {
  const match = text
    .toUpperCase()
    .match(/\b([A-Z]{2})\s*[-]?\s*(\d{1,2})\s*(?:[-]?\s*([A-Z]{1,3}))?\s*[-]?\s*(\d{4})\b/)
  if (!match) return null
  const state = match[1]
  const rto = match[2].padStart(2, '0')
  const series = match[3] ? ` ${match[3]}` : ''
  const digits = match[4]
  return `${state} ${rto}${series} ${digits}`
}

function extractFourDigits(text: string): string | null {
  const cleaned = text.replace(/\b(?:10w-?30|20w-?50|10w-?40|202\d)\b/gi, ' ')
  const match = cleaned.match(/\b(\d{4})\b/)
  return match ? match[1] : null
}

function cleanCustomName(raw: string): string {
  return raw
    .replace(
      /\b(?:uh+|um+|hmm+|khrr+|shhh+|maybe|shayad|rupees|rupaye|rupayalu|rs\.?|add\s+karo|add\s+cheyyi|add|put|include|install|replace|change|need|needs|broken|damaged|worn|new|daal\s+do|daal|dal|laga\s+do|laga|lagao|badal\s+do|badal|badla|taka|lava|podu|maathu|veyyi|veseyi|pettu|petteseyi|marchali|marchu|marcheyi|kavali|poyindi|chahiye|khatam|toot\s+gaya|jal\s+gaya|kharab|karo|kar\s+do|cheyyi|daalo|jodo|extra|remove|hata\s+do|nikal\s+do|teeseyi|please|bhai)\b/gi,
      ' ',
    )
    .replace(/₹|\d+/g, ' ')
    .replace(/[.?…!]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractCustomerPhone(text: string): string | null {
  const withCue = text.match(
    /(?:customer|phone|mobile|whatsapp|contact|number|nambar|no\.?|నెంబర్)\s*(?:is|hai|:|-|=)?\s*(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})/i,
  )
  const standalone = text.match(/(?:^|\s)(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})(?:\s|$)/)
  const raw = withCue?.[1] ?? standalone?.[1]
  if (!raw) return null
  const digits = raw.replace(/\D/g, '')
  return digits.length === 10 ? digits : null
}

export function parseVoiceCommand(
  rawText: string,
  activePlate?: string,
  optionsOrLabourRate: number | ParseVoiceOptions = 350,
): ParsedVoiceResult {
  const options: ParseVoiceOptions =
    typeof optionsOrLabourRate === 'number'
      ? { defaultLabourRate: optionsOrLabourRate }
      : optionsOrLabourRate
  const defaultLabourRate = options.defaultLabourRate ?? 350
  const liveStock = options.liveStock
  const activeItemNames = options.activeItemNames ?? []
  const activeCustomerNames = options.activeCustomerNames ?? []

  const trimmed = rawText.trim()
  if (!trimmed || trimmed.length < 3) {
    return {
      intent: 'UNCERTAIN_INPUT',
      rawText: trimmed,
      suggestedName: 'Unclear voice note',
      suggestedPrice: 50,
      shouldFlagOnCard: false,
      clarificationPrompt: 'Awaz clear nahi aayi — price ya part dobara bolo?',
      confidence: 'low',
      spokenReply: 'Awaz clear nahi aayi — price ya part dobara bolo?',
      summary: 'Empty or too-short voice input',
    }
  }

  const normalized = normalizeHinglishNumbers(trimmed)
  const fullPlate = extractFullPlate(trimmed)
  const fourDigits = extractFourDigits(trimmed)
  const targetPlate = fullPlate ?? (fourDigits ? undefined : activePlate)
  const matchedParts = findCatalogParts(trimmed, liveStock)
  const vehicle = detectVehicleModel(trimmed)
  const shouldFlagOnCard = hasCardFlagSignal(trimmed)

  // 0. Customer phone assignment (must come BEFORE absurdNumberMatch guard!)
  const customerPhone = extractCustomerPhone(trimmed)
  if (customerPhone) {
    const plateRef = fullPlate ?? fourDigits ?? activePlate
    return {
      intent: 'SET_CUSTOMER_PHONE',
      phone: customerPhone,
      plate: plateRef,
      confidence: 'high',
      spokenReply: `Customer number ${customerPhone} save kar diya${plateRef ? ` ${plateRef} par` : ''}.`,
      summary: `Customer phone ${customerPhone}${plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  // 0a. Navigate to a tab by voice (must come before all other checks)
  if (
    NAVIGATE_TAB_REGEX.test(trimmed) &&
    !MARK_PAID_REGEX.test(normalized) &&
    !APPROVE_ESTIMATE_REGEX.test(normalized) &&
    !SEND_ESTIMATE_REGEX.test(normalized) &&
    !/\b(?:mangwa\w*|order\s+from|shop\s+se|shop\s+nunchi|dukhan\s+se|dukaan\s+se|market\s+se|order\s+karo)\b/i.test(
      normalized,
    ) &&
    !fullPlate &&
    !fourDigits &&
    matchedParts.length === 0 &&
    !CREATE_CUE_REGEX.test(normalized) &&
    !SELECT_BAY_REGEX.test(trimmed)
  ) {
    const lower = trimmed.toLowerCase()
    let tab: 'floor' | 'parts' | 'log' | 'memory' | 'admin' = 'floor'
    let tabLabel = 'Workshop Floor'
    if (/\b(?:admin|settings?|setup|dukaan|shop\s+settings?)\b/i.test(lower)) {
      tab = 'admin'; tabLabel = 'Admin Settings'
    } else if (/parts?\s*runner|parts?\s*tab|\bstock\b|పార్ట్స్/i.test(lower)) {
      tab = 'parts'; tabLabel = 'Parts Runner'
    } else if (/voice\s*log|activity\s*log|\blog\b/i.test(lower)) {
      tab = 'log'; tabLabel = 'Voice Log'
    } else if (/garage\s*memory|\bmemory\b|\bvault\b|గ్యారేజ్/i.test(lower)) {
      tab = 'memory'; tabLabel = 'Garage Memory'
    } else if (/workshop|floor|వర్క్/i.test(lower)) {
      tab = 'floor'; tabLabel = 'Workshop Floor'
    }
    return {
      intent: 'NAVIGATE_TAB',
      tab,
      confidence: 'high',
      spokenReply: `${tabLabel} khol diya.`,
      summary: `Navigate → ${tabLabel}`,
    }
  }

  // 0b. Select a bay by ordinal or "last/latest" mention
  const bayMatch = SELECT_BAY_REGEX.exec(trimmed)
  const isLastBay = SELECT_LAST_BAY_REGEX.test(trimmed)
  if (
    (bayMatch || isLastBay) &&
    BAY_NAV_VERB_REGEX.test(trimmed) &&
    !MARK_PAID_REGEX.test(normalized) &&
    !APPROVE_ESTIMATE_REGEX.test(normalized) &&
    !SEND_ESTIMATE_REGEX.test(normalized) &&
    !fullPlate &&
    !fourDigits &&
    matchedParts.length === 0 &&
    !CREATE_CUE_REGEX.test(normalized)
  ) {
    const showHistory = SHOW_HISTORY_IN_BAY.test(trimmed)
    if (isLastBay) {
      return {
        intent: 'SELECT_BAY',
        selectLast: true,
        showHistory,
        confidence: 'high',
        spokenReply: `Last bay select kar diya${showHistory ? ' — history dikh rahi hai' : ''}.`,
        summary: `Select last bay${showHistory ? ' + history' : ''}`,
      }
    }
    const pureOrdinalWord = bayMatch?.[1]?.toLowerCase()
    const cardinalWord = bayMatch?.[2]?.toLowerCase()
    const bayNumStr = bayMatch?.[3] ?? bayMatch?.[4]
    const ordinal = pureOrdinalWord
      ? (PURE_ORDINAL_MAP[pureOrdinalWord] ?? null)
      : cardinalWord
        ? (CARDINAL_BAY_MAP[cardinalWord] ?? null)
        : bayNumStr
          ? Number.parseInt(bayNumStr, 10)
          : null
    if (ordinal !== null) {
      return {
        intent: 'SELECT_BAY',
        ordinal,
        showHistory,
        confidence: 'high',
        spokenReply: `Bay ${ordinal} select kar diya${showHistory ? ' — history dikh rahi hai' : ''}.`,
        summary: `Select bay ${ordinal}${showHistory ? ' + history' : ''}`,
      }
    }
  }

  // 0c. Plate, bike-model, or customer-targeted bay/history select
  const matchedCustomer = activeCustomerNames.find((fullName) => {
    const tokens = fullName.toLowerCase().split(/\s+/).filter((t) => t.length >= 3)
    return tokens.some((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(trimmed))
  })
  if (
    (fourDigits || fullPlate || vehicle || matchedCustomer) &&
    BAY_NAV_VERB_REGEX.test(trimmed) &&
    matchedParts.length === 0 &&
    !CREATE_CUE_REGEX.test(normalized) &&
    !MARK_PAID_REGEX.test(normalized) &&
    !APPROVE_ESTIMATE_REGEX.test(normalized) &&
    !SEND_ESTIMATE_REGEX.test(normalized)
  ) {
    const showHistory = SHOW_HISTORY_IN_BAY.test(trimmed)
    if (fullPlate || fourDigits) {
      const plateRef = fullPlate ?? fourDigits!
      return {
        intent: 'SELECT_BAY',
        plate: plateRef,
        showHistory,
        confidence: 'high',
        spokenReply: `${plateRef} bay ${showHistory ? 'history ke saath ' : ''}open kar diya.`,
        summary: `Select bay ${plateRef}${showHistory ? ' + history' : ''}`,
      }
    }
    if (vehicle) {
      return {
        intent: 'SELECT_BAY',
        modelQuery: vehicle.model,
        showHistory,
        confidence: 'high',
        spokenReply: `${vehicle.model} ${showHistory ? 'history dikha raha hoon' : 'bay open kar diya'}.`,
        summary: `Select ${vehicle.model}${showHistory ? ' + history' : ''}`,
      }
    }
    if (matchedCustomer) {
      return {
        intent: 'SELECT_BAY',
        customerQuery: matchedCustomer,
        showHistory,
        confidence: 'high',
        spokenReply: `${matchedCustomer} ki bike ${showHistory ? 'history ke saath ' : ''}open kar di.`,
        summary: `Select ${matchedCustomer}${showHistory ? ' + history' : ''}`,
      }
    }
  }

  // 1. Noisy / uncertain input check (explicit hesitation/noise markers without a clear create/recall/workflow command)
  if (
    NOISE_MARKER_REGEX.test(trimmed) &&
    !CREATE_CUE_REGEX.test(normalized) &&
    !RECALL_HISTORY_REGEX.test(normalized) &&
    !MARK_PAID_REGEX.test(normalized)
  ) {
    const guessedPrice = extractSpokenPrice(trimmed) ?? matchedParts[0]?.price ?? 50
    const cleanedPart = matchedParts[0]?.part.name ?? cleanCustomName(trimmed)
    const suggestedName = cleanedPart
      ? `${cleanedPart.charAt(0).toUpperCase()}${cleanedPart.slice(1)} (Unclear)`
      : 'Unclear item (Noisy audio)'

    return {
      intent: 'UNCERTAIN_INPUT',
      rawText: trimmed,
      suggestedName,
      suggestedPrice: guessedPrice,
      shouldFlagOnCard,
      clarificationPrompt: `Voice unclear: "${trimmed}"`,
      confidence: 'low',
      spokenReply: 'Awaz clear nahi aayi — price ya part dobara bolo?',
      summary: `${suggestedName} · ₹${guessedPrice} (Confirm?)`,
    }
  }

  // 1b. Guard against absurd ASR number-mashing (e.g. "300 nahi 400" -> "30900" or > ₹15,000)
  const maskedPrices = maskNonPriceTokens(trimmed)
  const absurdNumberMatch = maskedPrices.match(/\b(\d{5,})\b(?!\s*km\b)/i)
  const absurdValue = absurdNumberMatch ? Number.parseInt(absurdNumberMatch[1], 10) : 0
  if (absurdValue > 15000 || matchedParts.some((m) => m.hasExplicitPrice && m.price > 15000)) {
    const safePrice = matchedParts[0]?.part.defaultPrice ?? 50
    const label = matchedParts[0]?.part.name ?? (cleanCustomName(trimmed) || 'Unclear price')
    return {
      intent: 'UNCERTAIN_INPUT',
      rawText: trimmed,
      suggestedName: `${label} (Confirm Price?)`,
      suggestedPrice: safePrice,
      shouldFlagOnCard: true,
      clarificationPrompt: `Unusual amount detected (${absurdValue > 15000 ? `₹${absurdValue.toLocaleString('en-IN')}` : 'check price'}) — "${trimmed}"`,
      confidence: 'low',
      spokenReply: 'Price bahut zyada ya unclear lag raha hai — dobara confirm karo?',
      summary: `${label} · Confirm Price?`,
    }
  }

  // 2. Workflow actions (Mark Paid / Approve Estimate / Send Estimate)
  if (MARK_PAID_REGEX.test(normalized)) {
    const plateRef = fullPlate ?? fourDigits ?? activePlate
    return {
      intent: 'WORKFLOW_ACTION',
      action: 'MARK_PAID',
      plate: plateRef,
      confidence: 'high',
      spokenReply: `Payment mark ho gaya${plateRef ? ` ${plateRef} ke liye` : ''}.`,
      summary: `Payment settled${plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  if (
    APPROVE_ESTIMATE_REGEX.test(normalized) &&
    !/\b(?:needs?\s+approval|approval\s+chahiye|add|jal\s+gaya|lagao)\b/i.test(normalized)
  ) {
    const plateRef = fullPlate ?? fourDigits ?? activePlate
    return {
      intent: 'WORKFLOW_ACTION',
      action: 'APPROVE_ESTIMATE',
      plate: plateRef,
      confidence: 'high',
      spokenReply: `Estimate approve ho gaya${plateRef ? ` ${plateRef} ke liye` : ''}. UPI bill ready hai.`,
      summary: `Estimate approved${plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  if (SEND_ESTIMATE_REGEX.test(normalized)) {
    const plateRef = fullPlate ?? fourDigits ?? activePlate
    return {
      intent: 'WORKFLOW_ACTION',
      action: 'SEND_ESTIMATE',
      plate: plateRef,
      confidence: 'high',
      spokenReply: `WhatsApp estimate bhej diya${plateRef ? ` ${plateRef} customer ko` : ''}.`,
      summary: `WhatsApp estimate sent${plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  // 3. Garage Memory / Recall History
  if (RECALL_HISTORY_REGEX.test(normalized)) {
    const plateQuery = fullPlate ?? fourDigits ?? activePlate
    return {
      intent: 'RECALL_HISTORY',
      plateQuery,
      confidence: 'high',
      spokenReply: `Garage memory khol raha hoon${plateQuery ? ` ${plateQuery} ke liye` : ''}.`,
      summary: `Recalled history${plateQuery ? ` · ${plateQuery}` : ''}`,
    }
  }

  // 4. Inline Price Correction (e.g. "350 nahi 450", "350 kadu 450 cheyyi", "make it 450", "change to 450", "350 to 450", "labour 450")
  const twoNumberFixMatch = normalized.match(
    /\b(\d{2,4})\s*(?:nahi|nai|nahin|na|kadu|kaadu|ko|se|to|->|→)\s*(?:[a-z]+\s+){0,3}(\d{2,4})\b/i,
  )
  const teluguTwoNumberMatch = normalized.match(/(\d{2,4})\s*కాదు\s*(\d{2,4})/)
  const notOldNewMatch = normalized.match(
    /\b(?:not|no)\s+(\d{2,4})[,\s]+(?:make\s+it\s+|make\s+|change\s+to\s+|set\s+to\s+|it'?s\s+)?(\d{2,4})\b/i,
  )
  const insteadOfMatch = normalized.match(
    /\b(\d{2,4})\s+instead\s+of\s+(\d{2,4})\b/i,
  )
  const insteadPrefixMatch = normalized.match(
    /\binstead\s+of\s+(\d{2,4})[,\s]+(?:make\s+it\s+|make\s+|put\s+)?(\d{2,4})\b/i,
  )
  const makeItFixMatch = normalized.match(
    /\b(?:make\s+it|change\s+to|set\s+to|update\s+to)\s+(\d{2,4})\b/i,
  )
  const singleTargetFixMatch = normalized.match(
    /(?:\b(?:labour|labor|oil|pad|shoe|clutch|plug|filter|service|price|rate|amount)\s*(?:is|ko|ka|to|for|price|rate|charge)?\s*(\d{2,4})\s*(?:karo|kardo|kar\s+do|cheyyi|pettu|marchu|marchali|lagao|fix|update|set)?\b|(?:లేబర్|పని)\s*(\d{2,4}))/i,
  )
  const cheyyiFixMatch = normalized.match(
    /(?:\b(\d{2,4})\s*(?:karo|kardo|kar\s+do|cheyyi|pettu|marchu|marchali)\b|(\d{2,4})\s*(?:చెయ్యి|పెట్టు|మార్చాలి))/i,
  )

  if (
    twoNumberFixMatch ||
    teluguTwoNumberMatch ||
    notOldNewMatch ||
    insteadOfMatch ||
    insteadPrefixMatch ||
    makeItFixMatch ||
    (/(?:\b(?:nahi|nai|nahin|kadu|kaadu|fix|update|change|set|make|karo|kardo|cheyyi|pettu|marchu|marchali|instead)\b|కాదు|చెయ్యి|పెట్టు|మార్చాలి)/i.test(
      normalized,
    ) &&
      !/\b(?:add|jal gaya|kharab|extra|lagao|daalo|naya|veyyi|put|include|install|replace)\b/i.test(
        normalized,
      ) &&
      !/వెయ్యి/.test(normalized) &&
      (singleTargetFixMatch || cheyyiFixMatch) &&
      !CREATE_CUE_REGEX.test(normalized) &&
      !fullPlate)
  ) {
    const oldPrice = twoNumberFixMatch
      ? Number.parseInt(twoNumberFixMatch[1], 10)
      : teluguTwoNumberMatch
        ? Number.parseInt(teluguTwoNumberMatch[1], 10)
        : notOldNewMatch
          ? Number.parseInt(notOldNewMatch[1], 10)
          : insteadOfMatch
            ? Number.parseInt(insteadOfMatch[2], 10)
            : insteadPrefixMatch
              ? Number.parseInt(insteadPrefixMatch[1], 10)
              : undefined
    const newPrice = twoNumberFixMatch
      ? Number.parseInt(twoNumberFixMatch[2], 10)
      : teluguTwoNumberMatch
        ? Number.parseInt(teluguTwoNumberMatch[2], 10)
        : notOldNewMatch
          ? Number.parseInt(notOldNewMatch[2], 10)
          : insteadOfMatch
            ? Number.parseInt(insteadOfMatch[1], 10)
            : insteadPrefixMatch
              ? Number.parseInt(insteadPrefixMatch[2], 10)
              : makeItFixMatch
                ? Number.parseInt(makeItFixMatch[1], 10)
                : Number.parseInt(
                    (singleTargetFixMatch?.[1] ??
                      singleTargetFixMatch?.[2] ??
                      cheyyiFixMatch?.[1] ??
                      cheyyiFixMatch?.[2]) as string,
                    10,
                  )
    const targetHint =
      matchedParts[0]?.part.name ??
      (/(?:\b(?:labour|labor)\b|లేబర్|పని)/i.test(normalized) ? 'labour' : undefined)

    if (Number.isFinite(newPrice) && newPrice >= 10 && newPrice <= 15000) {
      return {
        intent: 'UPDATE_PRICE',
        oldPrice,
        newPrice,
        targetHint,
        plate: targetPlate,
        confidence: 'high',
        spokenReply: `${targetHint ?? 'Rate'} ₹${newPrice} par update kar diya.`,
        summary: `${targetHint ?? 'Price'} ${oldPrice ? `₹${oldPrice} → ` : ''}₹${newPrice}`,
      }
    }
  }

  // 5. Remove Item (guarded: require an actual catalog part, labour keyword, or active card item match)
  if (REMOVE_ITEM_REGEX.test(normalized)) {
    const cleanedTarget = cleanCustomName(trimmed)
    const hasLabourWord = /\b(?:labour|labor|service|charge|rattle|noise)\b/i.test(normalized)
    const matchingActiveItem =
      cleanedTarget.length >= 3
        ? activeItemNames.find((name) => {
            const lowerName = name.toLowerCase()
            const lowerTarget = cleanedTarget.toLowerCase()
            return (
              lowerName.includes(lowerTarget) ||
              lowerTarget.includes(lowerName) ||
              lowerTarget
                .split(/\s+/)
                .filter((w) => w.length >= 3)
                .some((w) => lowerName.includes(w))
            )
          })
        : undefined

    const resolvedTarget =
      matchedParts[0]?.part.name ??
      (hasLabourWord ? 'labour' : matchingActiveItem)

    if (resolvedTarget) {
      return {
        intent: 'REMOVE_ITEM',
        targetName: resolvedTarget,
        plate: targetPlate,
        confidence: matchedParts.length > 0 || matchingActiveItem ? 'high' : 'medium',
        spokenReply: `${resolvedTarget} job card se hata diya.`,
        summary: `Removed ${resolvedTarget}${targetPlate ? ` · ${targetPlate}` : ''}`,
      }
    }
  }

  // 6. Create Job Card (full Indian plate OR 4-digit plate + vehicle/parts OR explicit create cue + vehicle)
  const hasExplicitCreate = CREATE_CUE_REGEX.test(normalized)
  const hasPlateAndContext = Boolean(fullPlate || (fourDigits && (vehicle || matchedParts.length > 0)))
  if (hasPlateAndContext || (hasExplicitCreate && (vehicle || matchedParts.length > 0))) {
    const plate =
      fullPlate ?? (fourDigits ? `TS 09 ${fourDigits}` : 'TS 09 8877')
    const detectedVehicle = vehicle ?? { model: 'Two-Wheeler (General)', color: 'orange' as const }

    const items: ParsedLineItem[] =
      matchedParts.length > 0
        ? matchedParts.map((m) => {
            const resolvedPrice =
              m.part.id === 'general-service-labour' && !m.hasExplicitPrice
                ? defaultLabourRate
                : m.price
            const needsApproval =
              APPROVAL_ADDON_REGEX.test(normalized) ||
              (m.part.category === 'part' && resolvedPrice >= 500)
            const stock =
              ORDER_PARTS_REGEX.test(normalized) ||
              Boolean(m.stockOut) ||
              (liveStock ? false : Boolean(m.part.commonStockOrder))
            return {
              name: m.part.name,
              detail: m.part.detail,
              price: resolvedPrice,
              category: m.part.category,
              needsApproval,
              stock: m.part.category === 'part' ? stock : false,
            }
          })
        : [
            {
              name: 'General Service Labour',
              detail: 'Created by voice command',
              price: extractSpokenPrice(trimmed) ?? defaultLabourRate,
              category: 'labour',
              needsApproval: false,
              stock: false,
            },
          ]

    return {
      intent: 'CREATE_JOB_CARD',
      plate,
      vehicleModel: detectedVehicle.model,
      color: detectedVehicle.color,
      items,
      confidence: fullPlate || vehicle ? 'high' : 'medium',
      spokenReply: `${plate} ${detectedVehicle.model} ka naya job card ban gaya, ${items.length} items added.`,
      summary: `${detectedVehicle.model} · ${plate} (${items.length} items)`,
    }
  }

  // 7. Order Parts from Spare-Parts Shop Runner
  if (ORDER_PARTS_REGEX.test(normalized) && matchedParts.length > 0) {
    const parts: ParsedLineItem[] = matchedParts.map((m) => ({
      name: m.part.name,
      detail: m.part.detail,
      price: m.price,
      category: m.part.category,
      needsApproval: APPROVAL_ADDON_REGEX.test(normalized) || m.price >= 500,
      stock: true,
    }))

    return {
      intent: 'ORDER_PARTS',
      parts,
      plate: targetPlate,
      confidence: 'high',
      spokenReply: `${parts.map((p) => p.name).join(', ')} Parts Runner list mein add kar diya.`,
      summary: `Order: ${parts.map((p) => `${p.name} ₹${p.price}`).join(', ')}`,
    }
  }

  // 8. Add Parts / Labour to Active Bay
  if (matchedParts.length > 0) {
    const isExplicitAddon = APPROVAL_ADDON_REGEX.test(normalized)
    const isOrderRequested = ORDER_PARTS_REGEX.test(normalized)
    const items: ParsedLineItem[] = matchedParts.map((m) => {
      const resolvedPrice =
        m.part.id === 'general-service-labour' && !m.hasExplicitPrice
          ? defaultLabourRate
          : m.price
      const needsApproval =
        isExplicitAddon || (m.part.category === 'part' && resolvedPrice >= 500)
      const stock =
        m.part.category === 'part' &&
        (isOrderRequested ||
          Boolean(m.stockOut) ||
          (liveStock ? false : Boolean(m.part.commonStockOrder)))
      return {
        name: m.part.name,
        detail: needsApproval ? 'Added mid-repair · Needs approval' : m.part.detail,
        price: resolvedPrice,
        category: m.part.category,
        needsApproval,
        stock,
      }
    })

    return {
      intent: 'ADD_ITEM',
      items,
      plate: targetPlate,
      confidence: 'high',
      spokenReply: `${items.map((i) => `${i.name} ₹${i.price}`).join(', ')} add kar diya${items.some((i) => i.needsApproval) ? ', customer approval chahiye' : ''}.`,
      summary: items.map((i) => `${i.name} ₹${i.price}`).join(', '),
    }
  }

  // Fallback custom add if user speaks a Pan-India add/replace verb with a numeric price
  const customPrice = extractSpokenPrice(trimmed)
  const customName = cleanCustomName(trimmed)
  if (
    (/(?:\b(?:add|add\s+cheyyi|put|include|install|replace|change|need|needs|broken|damaged|worn|new|daal\s+do|daal|dal|laga\s+do|laga|badal\s+do|badal|kar\s+do|karo|chahiye|khatam|toot\s+gaya|jal\s+gaya|kharab|taka|lava|podu|maathu|veyyi|veseyi|cheyyi|pettu|petteseyi|marchali|marchu|marcheyi|kavali|poyindi|lagao|daalo|jodo|extra)\b|వెయ్యి|వేయండి|మార్చాలి)/i.test(
      normalized,
    )) &&
    customPrice !== null &&
    customPrice <= 15000 &&
    customName.length >= 2
  ) {
    const formattedName = customName.charAt(0).toUpperCase() + customName.slice(1)
    const needsApproval = APPROVAL_ADDON_REGEX.test(normalized) || customPrice >= 500
    return {
      intent: 'ADD_ITEM',
      items: [
        {
          name: formattedName,
          detail: needsApproval ? 'Added mid-repair · Needs approval' : 'Voice custom item',
          price: customPrice,
          category: 'part',
          needsApproval,
          stock: false,
        },
      ],
      plate: targetPlate,
      confidence: 'medium',
      spokenReply: `${formattedName} ₹${customPrice} add kar diya.`,
      summary: `${formattedName} ₹${customPrice}`,
    }
  }

  // 9. Uncertain / Unrecognized Input
  return {
    intent: 'UNCERTAIN_INPUT',
    rawText: trimmed,
    suggestedName: customName
      ? `${customName.charAt(0).toUpperCase()}${customName.slice(1)} (Confirm?)`
      : 'Unclear voice item',
    suggestedPrice: customPrice ?? 50,
    shouldFlagOnCard,
    clarificationPrompt: `Voice note: “${trimmed}”`,
    confidence: 'low',
    spokenReply: 'Awaz clear nahi aayi — price ya part dobara bolo?',
    summary: `“${trimmed}” · Confirm Price?`,
  }
}
