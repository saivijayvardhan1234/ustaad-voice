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
  defaultRtoPrefix?: string
  liveStock?: LiveStockPartEntry[]
  activePlates?: string[]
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
      bayIndex?: number
      selectLast?: boolean
      plate?: string
      targetPlate?: string
      modelQuery?: string
      targetModel?: string
      customerQuery?: string
      targetCustomer?: string
      showHistory: boolean
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'SET_CUSTOMER_PHONE'
      phone: string
      plate?: string
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'SET_CUSTOMER_NAME'
      customerName: string
      plate?: string
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'SET_DEADLINE'
      deadline: string
      plate?: string
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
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
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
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
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'REMOVE_ITEM'
      targetName: string
      plate?: string
      targetPlate?: string
      modelQuery?: string
      targetModel?: string
      customerQuery?: string
      targetCustomer?: string
      explicitTarget?: boolean
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'ADD_ITEM'
      items: ParsedLineItem[]
      plate?: string
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'ORDER_PARTS'
      parts: ParsedLineItem[]
      plate?: string
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'WORKFLOW_ACTION'
      action: 'SEND_ESTIMATE' | 'APPROVE_ESTIMATE' | 'MARK_PAID'
      plate?: string
      targetPlate?: string
      modelQuery?: string
      targetModel?: string
      customerQuery?: string
      targetCustomer?: string
      explicitTarget?: boolean
      confidence: VoiceConfidence
      spokenReply: string
      summary: string
    }
  | {
      intent: 'UNDO_LAST'
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'VOICE_UI_ACTION'
      uiAction:
        | 'NEXT_BAY'
        | 'PREV_BAY'
        | 'OPEN_PAY'
        | 'CLOSE_MODAL'
        | 'OPEN_LIVE_CUSTOMER'
        | 'OPEN_HELP'
        | 'PRINT_RECEIPT'
        | 'EXPORT_KHATA'
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'STOCK_ACTION'
      stockOp: 'ADD_PART' | 'UPDATE_PRICE' | 'UPDATE_QTY' | 'SET_STATUS' | 'FILTER'
      partName?: string
      price?: number
      qty?: number
      inStock?: boolean
      filterQuery?: string
      confidence: 'high' | 'medium'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'ADMIN_ACTION'
      adminOp: 'SET_UPI' | 'SET_SHOP_NAME' | 'SET_DEFAULT_LABOUR' | 'SET_MECH_NAME' | 'SET_WHATSAPP'
      upiId?: string
      shopName?: string
      defaultLabourRate?: number
      mechName?: string
      whatsapp?: string
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'RUNNER_ACTION'
      runnerOp: 'READ_LIST' | 'MARK_ALL_ORDERED' | 'COPY_ORDER'
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'MEMORY_ACTION'
      memoryOp: 'FILTER' | 'SEARCH' | 'EXPAND_RECORD' | 'COLLAPSE_RECORD' | 'RESET_DEMO'
      filter?: 'All Records' | 'Active Bays' | 'Paid Bills' | 'Past Service History'
      query?: string
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'CONFIRM_ROW_ACTION'
      rowOp: 'CONFIRM' | 'REJECT'
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'VOICE_DOCK_ACTION'
      dockOp: 'SET_LANGUAGE' | 'SET_VOICE_MODE' | 'SET_TTS'
      language?: 'Auto' | 'Hindi' | 'Telugu' | 'English'
      voiceMode?: 'wake' | 'direct'
      ttsEnabled?: boolean
      confidence: 'high'
      spokenReply: string
      summary: string
    }
  | {
      intent: 'READ_SUMMARY'
      scope: 'ACTIVE_BILL' | 'DAILY_KHATA'
      targetPlate?: string
      targetCustomer?: string
      targetModel?: string
      confidence: 'high'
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

// Navigation tab regex — matches Hinglish / Telugu / Kannada / Hindi / English tab commands
const NAVIGATE_TAB_REGEX =
  /(?:\b(?:admin(?:\s+(?:panel|settings?|page|tab))?|shop\s+settings?|settings?|garage\s+memory|memory\s+(?:tab|vault|page|open|kholo|karo|cheyyi|choodu|chudu|torisu|thorisu|torsi|nodu|jao)|history\s+(?:torisu|thorisu|torsi|kholo|tab|vault)|(?:go\s+to|switch\s+to|open|show|kholo|dikhao|choodu|chudu|chupinchu|torisu|thorisu|torsi)\s+(?:garage\s+memory|memory|history|parts\s+runner|stock|voice\s+log|activity\s+log|workshop(?:\s+floor)?|admin|settings?)|parts\s+runner(?:\s+(?:open|kholo|karo|cheyyi|torisu|tab))?|parts\s+tab|stock\s+(?:panel|table|tab|open|kholo|cheyyi|dikhao|torisu)|voice\s+log(?:\s+(?:open|kholo|karo|cheyyi|torisu))?|activity\s+log|workshop\s+floor|workshop(?:\s+(?:open|kholo|karo|cheyyi|tab))?|floor\s+(?:open|kholo|karo|cheyyi))\b|వర్క్‌షాప్|పార్ట్స్\s*రన్నర్|గ్యారేజ్\s*మెమరీ)/i

// Pure ordinal words (safe even before "di", "history", etc.) and cardinal words (require bay/bike/card/number context)
const PURE_ORDINAL_MAP: Record<string, number> = {
  first: 1, '1st': 1, pehla: 1, pehli: 1, pehle: 1, pahla: 1, modati: 1, modatu: 1,
  second: 2, '2nd': 2, doosra: 2, doosri: 2, dusra: 2, dusri: 2, rendava: 2, rendovu: 2,
  third: 3, '3rd': 3, teesra: 3, teesri: 3, tisra: 3, mudova: 3, muduva: 3, moodava: 3,
  fourth: 4, '4th': 4, chautha: 4, chauthi: 4, naalugava: 4,
  fifth: 5, '5th': 5, paanchva: 5, panchva: 5, aidava: 5,
  sixth: 6, '6th': 6, chhata: 6, chhatha: 6, arava: 6,
  seventh: 7, '7th': 7, saatva: 7, satva: 7, edava: 7,
  eighth: 8, '8th': 8, aathva: 8, athva: 8, enimidava: 8,
  ninth: 9, '9th': 9, nauva: 9, navva: 9, tommidava: 9,
  tenth: 10, '10th': 10, dasva: 10, daswa: 10, padava: 10,
  eleventh: 11, '11th': 11, gyarahva: 11,
  twelfth: 12, '12th': 12, barahva: 12,
}

const CARDINAL_BAY_MAP: Record<string, number> = {
  one: 1, ek: 1, okati: 1,
  two: 2, rendu: 2,
  three: 3, teen: 3, mudu: 3,
  four: 4, char: 4, chaar: 4, naalugu: 4,
  five: 5, panch: 5, paanch: 5, aidu: 5,
  six: 6, chhe: 6, che: 6, aaru: 6,
  seven: 7, saat: 7, sat: 7, edu: 7, eedu: 7,
  eight: 8, aath: 8, enimidi: 8,
  nine: 9, nau: 9, tommidi: 9,
  ten: 10, das: 10, padi: 10,
  eleven: 11, gyarah: 11,
  twelve: 12, barah: 12,
}

const PURE_ORDINAL_PATTERN = Object.keys(PURE_ORDINAL_MAP).join('|')
const CARDINAL_BAY_PATTERN = Object.keys(CARDINAL_BAY_MAP).join('|')

// Matches ordinals, "last/latest bay", or bay/card numbers 1-12
const SELECT_BAY_REGEX = new RegExp(
  `(?:\\b(${PURE_ORDINAL_PATTERN})(?:\\s+(?:di|ki|ka|bay|card|bike|number|wala|waala|wali|one|no\\.?))?\\b|\\b(${CARDINAL_BAY_PATTERN})\\s+(?:bay|card|bike|number|wala|waala|wali|no\\.?)\\b|\\b(?:bay|card|bike)\\s*(?:number|no\\.?)?\\s*(1[0-2]|[1-9])\\b|\\b(?:number|no\\.?)\\s*(1[0-2]|[1-9])\\b)`,
  'i',
)
const SELECT_LAST_BAY_REGEX =
  /\b(?:last|latest|aakhri|akhri)\s+(?:bay|card|bike|wala|waala|wali|history|record)\b/i
const BAY_NAV_VERB_REGEX =
  /\b(?:open|go\s+to|switch\s+to|kholo|karu|karo|select|batao|dikhao|show|chupinchu|torisu|thorisu|torsi|nodu|history|past|previous|last\s+time|old|khata|cheyyi|choodu|chudu|bay|card|bike|memory|record|records)\b/i
const SHOW_HISTORY_IN_BAY =
  /\b(?:history|service\s+history|past|previous|last\s+time|old|pichli\s+baar|pichla|purana|records?|khata|vault|memory|mundu)\b/i

const NOISE_MARKER_REGEX =
  /\b(?:uh+|um+|hmm+|khrr+|shhh+|noisy|noise|garbled|unclear|shayad|maybe|pata nahi)\b/i

const APPROVAL_ADDON_REGEX =
  /\b(?:jal gaya|add-?on|addon|extra|kharab|mid-?repair|needs? approval|approval|toot gaya|broken|damaged|worn|poyindi)\b/i

const ORDER_PARTS_REGEX =
  /(?:\b(?:shop\s+se\s+mangwa\w*|mangwa\w*|order\s+from\s+shop|parts\s+runner|out\s+of\s+stock|dukhan\s+se|dukaan\s+se|shop\s+nunchi|shop\s+lo\s+teesukura|market\s+se|order\s+karo)\b|షాప్\s*నుంచి)/i

const RECALL_HISTORY_REGEX =
  /(?:\b(?:pichli\s+baar|pichla|last\s+time(?:\s+em\s+chesam)?|history|memory|oil\s+kab|mundu(?:\s+em)?|record|khata|purana|previous|past|kab\s+badla|kab\s+hua|torisu|thorisu|torsi)\b|హిస్టరీ)/i

const REMOVE_ITEM_REGEX =
  /(?:\b(?:hata\s+do|hatado|hatao|remove|nikal\s+do|nikaldo|nikalo|galti\s+se|mat\s+lagao|cancel|delete|teeseyi|teesei|theesey|tegiyiri|tegi|drop)\b|తీయండి|తీసేయండి|निकाल\s*दो|हटा\s*दो)/i

const CREATE_CUE_REGEX =
  /\b(?:naya card|new card|new job|create|banao|bana do|entry karo|open bay)\b/i

const MARK_PAID_REGEX =
  /(?:^paid[.!?…]*$|(?:\b(?:pe\s+kar\s+diy[ae]|pe\s+kar\s+do|pe\s+kardiya|pay\s+kar\s+diy[ae]|pay\s+kardiye|pay\s+kardiya|pay\s+kar\s+do|paid\s+kar\s+do|paid\s+ho\s+gaya|mark(?:ed)?\s+paid|payment\s+done|payment\s+received|payment\s+ho\s+gaya|payment\s+(?:aythu|aaythu)|settled|cleared|cash\s+received|upi\s+done|gpay\s+done|gpay\s+se(?:\s+bhej\s+diya|\s+kiya)?|phonepe\s+(?:done|se|chesadu|chesaadu|aythu)|paytm\s+(?:done|se)|paise\s+bhej\s+diye|paisa\s+bhej\s+diya|bhej\s+diye|paisa\s+aa\s+gaya|paise\s+aa\s+gaye|paise\s+mil\s+gaye|paise\s+de\s+diye|paisa\s+de\s+diya|hisab\s+clear|hisaab\s+clear|bill\s+paid|bill\s+clear|bill\s+band(?:\s+karo|\s+kar\s+do)?|bill\s+close(?:\s+madu|\s+maadu|\s+karo)?|close\s+(?:the\s+)?bill(?:\s+madu|\s+karo)?|bill\s+(?:aythu|aaythu|weight\s+loss)|bill\s+zala|kaasu\s+kuduthutan|duddu\s+(?:kotru|kottaru)|paisa\s+aaya|dabbulu\s+ichadu|dabbulu\s+ichaadu|paisalu\s+ichadu|dabbulu\s+vachayi|dabbulu\s+vachaayi|pay\s+chesadu|pay\s+chesaadu|payment\s+aipoyindi|payment\s+ayipoyindi|bill\s+kattesadu|bill\s+kattesaadu|bill\s+kattaru)\b|పేమెంట్\s*అయిపోయింది|డబ్బులు\s*ఇచ్చాడు|పేమెంట్\s*అయ్యింది|బిల్\s*కట్టేశాడు|बिल\s*बंद(?:\s*करो)?|पैसे\s*भेज\s*दिए|पैसा\s*मिल\s*गया))/i

const APPROVE_ESTIMATE_REGEX =
  /(?:\b(?:approve|approved|confirm|confirmed|customer\s+agreed|customer\s+said\s+yes|customer\s+approved|ok\s+bol\s+diya|ok\s+bola|ok\s+kar\s+diya|phone\s+pe\s+ok(?:\s+bola)?|haan\s+bol\s+diya|manzoor|theek\s+hai|thik\s+hai|kaam\s+shuru(?:\s+kar\s+do)?|shuru\s+kar\s+do|start\s+work|go\s+ahead|chalu\s+karo|pani\s+start\s+cheyyi|sare\s+chesey|kelsa\s+start\s+madu|start\s+madu|sari|approve\s+chesadu|approve\s+chesaadu|ok\s+cheppadu|ok\s+cheppaadu)\b|సరే\s*చెప్పాడు|అప్రూవ్)/i

const SEND_ESTIMATE_REGEX =
  /(?:\b(?:send\s+estimate|customer\s+ko\s+bhejo|whatsapp\s+bhejo|estimate\s+bhejo|whatsapp\s+estimate|estimate\s+send|bill\s+bhejo|whatsapp\s+pampu|bill\s+pampu|estimate\s+pampu)\b|వాట్సాప్\s*పంపు|బిల్\s*పంపు)/i

const WORKSHOP_REPAIR_NOUN_REGEX =
  /\b(?:welding|weld|straighten|bend|repair|stitch(?:ing)?|paint|polish|wash|bracket|holder|cover|guard|stand|light|lamp|lock|key|switch|nut|bolt|pipe|tube|rubber|glass|panel|fender|mudguard|seat|tank|rim|spoke|piston|silencer|exhaust|footrest|lever|mount|clamp|relay|fuse|motor|coil|bearing|seal|gasket|grip|brake|oil|clutch|plug|filter|chain|shoe|pad|bulb|horn|battery|tyre|tire|tube|mirror|shocker|wire|cable)\b/i

const UNDO_REGEX =
  /\b(?:undo(?:\s+karo|\s+cheyyi|\s+madu)?|wapas\s+lo|pichla\s+hatao|cancel\s+last|mundu\s+di\s+teeseyi|last\s+hatao)\b/i

const READ_DAILY_KHATA_REGEX =
  /\b(?:aaj\s+ka\s+hisab(?:\s+batao)?|today\s+summary|kitni\s+kamai\s+hui|kamai\s+batao|dashboard\s+summary|daily\s+khata|aaj\s+ki\s+kamai)\b/i

const READ_ACTIVE_BILL_REGEX =
  /\b(?:total\s+kitna\s+hua|kitna\s+hua|bill\s+batao|amount\s+batao|total\s+batao|kitna\s+bill)\b/i

function stripTrailingSubmitNoise(raw: string): string {
  let current = raw.trim()
  if (!current) return ''
  for (let i = 0; i < 4; i++) {
    if (
      /\b(?:laga\s*do|laga|karo|kardo|kar\s*do|add\s*karo|rakho|cheyyi|madu|maadu|haaku|bhejo|kholo|band\s*karo|close\s*madu|badlo|badal\s*do|hatao|hata\s*do|nikal\s*do|dikhao|pettu|veyyi|set\s*karo)\s+10[.!?…]*$/i.test(
        current,
      )
    ) {
      current = current.replace(/\s+10[.!?…]*$/, '').trim()
      continue
    }
    if (
      /\b(?:whatsapp|estimate|ko)\s+bhejo[.!?…]*$/i.test(current) ||
      /\bestimate\s+send[.!?…]*$/i.test(current)
    ) {
      break
    }
    const wordMatch = current.match(
      /(?:(?:\s+|[,;]+\s*|\s+and\s+)(?:ok\s+done|done|dhan|dan|than|don|ten|bas|bus|over|send|save|finish|ho\s+gaya)|(?:^|\s)(?:डन|बस|सेव|हो\s+गया|డన్|బస్|అయిపోయింది))[.!?…।]*$/iu,
    )
    if (wordMatch) {
      current = current
        .slice(0, current.length - wordMatch[0].length)
        .replace(/[\s,]+$/, '')
        .trim()
      continue
    }
    break
  }
  return current
}

function hasCardFlagSignal(text: string): boolean {
  const hasHardwareNoun =
    WORKSHOP_REPAIR_NOUN_REGEX.test(text) ||
    /(?:ఆయిల్|బ్రేక్|క్లచ్|ప్లగ్|చైన్|బ్యాటరీ|పంక్చర్)/.test(text) ||
    /(?:हॉर्न|मिरर|आईना|शीशा|बैटरी|स्पार्क|क्लच|ब्रेक|ऑयल|चेन|फिल्टर|बल्ब|पंचर)/.test(text)
  return hasHardwareNoun
}

function extractFullPlate(text: string): string | null {
  const match = text
    .toUpperCase()
    .match(/\b([A-Z]{2})\s*[-]?\s*(\d{1,2})\s*(?:[-]?\s*([A-Z]{1,3}))?\s*[-]?\s*(?:(\d{4})|(\d{2})\s+(\d{2}))\b/)
  if (!match) return null
  const state = match[1]
  const rto = match[2].padStart(2, '0')
  const series = match[3] ? ` ${match[3]}` : ''
  const digits = match[4] ?? `${match[5]}${match[6]}`
  return `${state} ${rto}${series} ${digits}`
}

function extractFourDigits(text: string): string | null {
  const cleaned = text
    .replace(/(?:\+?91[\s.-]?)?[6-9](?:[\s.-]*\d){9}/g, ' ')
    .replace(/\b(?:10w-?30|20w-?50|10w-?40|202\d)\b/gi, ' ')
    .replace(/(?:₹|rs\.?|rupees?|rupaye|rupayalu)\s*\d{2,5}/gi, ' ')
    .replace(/\b\d{2,5}\s*(?:rs\.?|rupees?|rupaye|rupayalu|baje|pm|am|ghante|hrs?|gante)\b/gi, ' ')
    .replace(/\b(?:labour|labor|rate|price|amount|bill|total|cost|charge|pettu)\s*(?:is|of|hai|:)?\s*\d{2,5}\b/gi, ' ')
  const match = cleaned.match(/\b(\d{4})\b/)
  if (!match) return null
  const digits = match[1]
  const hasPlateContext =
    detectVehicleModel(text) !== null ||
    /\b(?:plate|number|no\.?|bay|card|bike|scooter|scooty|auto|naya|new|history|memory|khata|purana|pichli|pichla|last|previous|kab|service|bill|paid|approve|estimate|hata|remove)\b/i.test(
      text,
    ) ||
    /(?:गाड़ी|बाइक|स्कूटर|एक्टिवा|पल्सर|पिछली|बदलो)/.test(text)
  if (!hasPlateContext) return null
  const beforeDigits = cleaned.slice(0, match.index ?? 0)
  // Avoid mistaking a big standalone part price ("clutch plate 1200") for a plate
  const trailingWord = beforeDigits.trim().split(/\s+/).pop()?.toLowerCase() ?? ''
  const looksLikeRoundPrice = Number.parseInt(digits, 10) % 50 === 0
  if (
    looksLikeRoundPrice &&
    /(?:oil|pad|shoe|clutch|plug|filter|chain|battery|bulb|horn|mirror|tyre|tube|labour|labor|grip|welding|stitching|cover)/.test(
      trailingWord,
    )
  ) {
    return null
  }
  return digits
}

function cleanCustomName(raw: string): string {
  return raw
    .replace(
      /\b(?:uh+|um+|hmm+|khrr+|shhh+|maybe|shayad|rupees|rupaye|rupayalu|rs\.?|add\s+karo|add\s+cheyyi|add|put|include|install|replace|change|need|needs|broken|damaged|worn|new|daal\s+do|daal|dal|laga\s+do|laga|lagao|badal\s+do|badal|badalna|badlisu|badla|taka|lava|podu|maathu|veyyi|veseyi|pettu|petteseyi|marchali|marchu|marchi|marcheyi|kavali|poyindi|chahiye|khatam|toot\s+gaya|jal\s+gaya|kharab|karo|kar\s+do|cheyyi|madu|maadu|haaku|haku|daalo|jodo|extra|remove|hata\s+do|nikal\s+do|teeseyi|tegiyiri|tegi|please|bhai|arey|arre|yaar|aur|hai|ka|ki|ke|ko|se|mein|par|pe)\b/gi,
      ' ',
    )
    .replace(/(?:लगाओ|बदलो|खराब|है|और|डालो|करो)/g, ' ')
    .replace(/₹|\d+/g, ' ')
    .replace(/[.?…!,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractCustomerName(text: string): string | null {
  const match = text.match(
    /(?:\b(?:customer(?:\s+(?:ka|ki|ke))?\s+(?:naam|name)|naam|name|peru|hesaru)\b(?:\s+(?:is|hai|rakho|set\s+karo|karo|pettu|madu|idi))?\s*[:=-]?\s*)([A-Za-z][A-Za-z\s]{1,36}?)(?=\s*(?:\b(?:rakho|set\s+karo|karo|pettu|madu|hai|is|dhan|dan|done|ko|ka|ki|ke)\b|[,.!?]|$))/i,
  )
  if (!match?.[1]) return null
  const cleaned = match[1]
    .replace(/\b(?:is|hai|rakho|set|karo|pettu|madu|customer|dhan|dan|done|ten|than|ko|ka|ki|ke|10)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (cleaned.length < 2) return null
  return cleaned
    .split(/\s+/)
    .map((w) => `${w.charAt(0).toUpperCase()}${w.slice(1)}`)
    .join(' ')
}

function extractDeadline(text: string): string | null {
  const durMatch = text.match(
    /\b(\d{1,2})\s*(?:ghante|hours?|hrs?|gante)\s*(?:mein|me|lo|olage|tak|tk)?\b/i,
  )
  if (durMatch) {
    return `In ${durMatch[1]} hrs`
  }
  const periodTimeMatch = text.match(
    /\b(kal\s+subah|kal\s+shaam|kal\s+sham|repu\s+morning|repu\s+evening|repu|kal|shaam|sham|evening|sanje|subah|morning|aaj|today|tomorrow)?\s*(\d{1,2}(?::\d{2})?)\s*(?:(am|pm)|(baje|o'clock|gante))\b/i,
  )
  if (periodTimeMatch) {
    const periodRaw = (periodTimeMatch[1] ?? '').toLowerCase()
    const timeToken = periodTimeMatch[2]
    const ampm = periodTimeMatch[3]?.toUpperCase()
    const isTomorrow = /(?:kal|repu|tomorrow)/.test(periodRaw)
    const isEvening = /(?:shaam|sham|evening|sanje)/.test(periodRaw)
    const isMorning = /(?:subah|morning)/.test(periodRaw)
    const dayPrefix = isTomorrow ? 'Tomorrow' : 'Today'
    const resolvedPeriod = ampm ?? (isEvening ? 'PM' : isMorning ? 'AM' : 'PM')
    const formattedTime = timeToken.includes(':') ? timeToken : `${timeToken}:00`
    return `${dayPrefix} ${formattedTime} ${resolvedPeriod}`
  }
  const keywordTimeMatch = text.match(
    /\b(?:deadline|delivery(?:\s+time)?|ready(?:\s+by)?|deliver(?:\s+by)?)\s*(?:is|hai|at|by|ko|par|:)?\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i,
  )
  if (keywordTimeMatch) {
    const rawTime = keywordTimeMatch[1].trim()
    const hasAmPm = /(?:am|pm)/i.test(rawTime)
    return `Today ${hasAmPm ? rawTime.toUpperCase() : `${rawTime}:00 PM`}`
  }
  return null
}

function extractCustomerPhone(text: string): string | null {
  const withCue = text.match(
    /(?:customer|phone|mobile|whatsapp|contact|number|nambar|no\.?|నెంబర్)\s*(?:is|hai|pe|par|ko|ki|:|-|=)?\s*(?:\+?91[\s.-]?)?([6-9](?:[\s.-]*\d){9})(?=$|\s|[,.!?])/i,
  )
  const standalone = text.match(
    /(?:^|\s)(?:\+?91[\s.-]?)?([6-9](?:[\s.-]*\d){9})(?=$|\s|[,.!?])/,
  )
  const raw = withCue?.[1] ?? standalone?.[1]
  if (!raw) return null
  const digits = raw.replace(/\D/g, '')
  return digits.length === 10 ? digits : null
}

const SPOKEN_SMALL_NUMBERS: Record<string, number> = {
  one: 1, won: 1, ek: 1, okati: 1,
  two: 2, do: 2, rendu: 2,
  three: 3, tree: 3, teen: 3, mudu: 3, moodu: 3,
  four: 4, char: 4, chaar: 4, naalugu: 4,
  five: 5, panch: 5, paanch: 5, aidu: 5,
  six: 6, che: 6, chhe: 6, aaru: 6,
  seven: 7, saat: 7, sat: 7, edu: 7, eedu: 7,
  eight: 8, aath: 8, enimidi: 8,
  nine: 9, nau: 9, tommidi: 9,
  ten: 10, das: 10, padi: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, twenty: 20,
}

function normalizeUpiDomainHandle(rawDomain: string): string {
  let d = rawDomain.toLowerCase().trim()
  d = d
    .replace(/\bok\s+access\b/g, 'okaxis')
    .replace(/\bok\s+axis\b/g, 'okaxis')
    .replace(/\bok\s+icici\b/g, 'okicici')
    .replace(/\bok\s+hdfc(?:\s+bank)?\b/g, 'okhdfcbank')
    .replace(/\bok\s+sbi\b/g, 'oksbi')
    .replace(/\by\s+b\s+l\b/g, 'ybl')
    .replace(/\bi\s+b\s+l\b/g, 'ibl')
    .replace(/\ba\s+x\s+l\b/g, 'axl')
    .replace(/\bpay\s+tm\b/g, 'paytm')
  return d.replace(/\s+/g, '')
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
  const defaultRtoPrefix = options.defaultRtoPrefix?.trim() || 'TS 09'
  const liveStock = options.liveStock
  const activePlates = options.activePlates ?? []
  const activeItemNames = options.activeItemNames ?? []
  const activeCustomerNames = options.activeCustomerNames ?? []

  const trimmed = stripTrailingSubmitNoise(rawText)
  if (!trimmed || trimmed.length < 3) {
    return {
      intent: 'UNCERTAIN_INPUT',
      rawText: trimmed,
      suggestedName: 'Unclear voice note',
      suggestedPrice: 50,
      shouldFlagOnCard: false,
      clarificationPrompt: 'Didn’t catch a garage command — say a bike, part, price, or tab name',
      confidence: 'low',
      spokenReply: 'Didn’t catch a garage command — say a bike, part, price, or tab name',
      summary: 'Empty or too-short voice input',
    }
  }

  const normalized = normalizeHinglishNumbers(trimmed).replace(
    /\b(\d{2,4})\s+(?:crore|coro|kero|caro)\b/gi,
    '$1 karo',
  )
  const fullPlate = extractFullPlate(trimmed)
  const fourDigits = extractFourDigits(trimmed)
  const matchedActivePlate = (() => {
    const query = (fullPlate ?? fourDigits)?.replace(/\s+/g, '').toLowerCase()
    if (!query) return undefined
    const exactOrSub = activePlates.find((p) => p.replace(/\s+/g, '').toLowerCase().includes(query))
    if (exactOrSub) return exactOrSub
    const tail4 = query.match(/(\d{4})$/)?.[1]
    const stateRto = query.match(/^([a-z]{2}\d{2})/)?.[1]
    if (!tail4) return undefined
    return activePlates.find((p) => {
      const cleanP = p.replace(/\s+/g, '').toLowerCase()
      return cleanP.endsWith(tail4) && (!stateRto || cleanP.startsWith(stateRto))
    })
  })()
  const matchedParts = findCatalogParts(trimmed, liveStock)
  const vehicle = detectVehicleModel(trimmed)
  const shouldFlagOnCard = hasCardFlagSignal(trimmed)
  const matchedCustomer = activeCustomerNames.find((fullName) => {
    const tokens = fullName.toLowerCase().split(/\s+/).filter((t) => t.length >= 3)
    return tokens.some((tok) =>
      new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(trimmed),
    )
  })
  const explicitPlateQuery = matchedActivePlate ?? fullPlate
  const hasExplicitNonPlateTarget = Boolean(
    !explicitPlateQuery && !fourDigits && (matchedCustomer || vehicle),
  )
  const targetPlate =
    explicitPlateQuery ?? (fourDigits || hasExplicitNonPlateTarget ? undefined : activePlate)
  const universalTargets = {
    ...(targetPlate ? { targetPlate } : {}),
    ...(matchedCustomer ? { targetCustomer: matchedCustomer } : {}),
    ...(vehicle ? { targetModel: vehicle.model } : {}),
  }

  // 0-undo & 0-summary & 0-ui-actions
  if (UNDO_REGEX.test(normalized) && !CREATE_CUE_REGEX.test(normalized)) {
    return {
      intent: 'UNDO_LAST',
      confidence: 'high',
      spokenReply: 'Last change undone.',
      summary: 'Undo last action',
    }
  }

  if (READ_DAILY_KHATA_REGEX.test(normalized)) {
    return {
      intent: 'READ_SUMMARY',
      scope: 'DAILY_KHATA',
      ...universalTargets,
      confidence: 'high',
      spokenReply: 'Reading today summary.',
      summary: 'Read daily khata summary',
    }
  }

  if (READ_ACTIVE_BILL_REGEX.test(normalized) && matchedParts.length === 0) {
    return {
      intent: 'READ_SUMMARY',
      scope: 'ACTIVE_BILL',
      ...universalTargets,
      confidence: 'high',
      spokenReply: 'Reading active bay total.',
      summary: 'Read active bay total',
    }
  }

  if (
    !MARK_PAID_REGEX.test(normalized) &&
    !CREATE_CUE_REGEX.test(normalized) &&
    matchedParts.length === 0
  ) {
    // Voice Dock Controls (Language / Wake vs Direct Mode / TTS Mute)
    const langMatch = trimmed.match(
      /^(?:switch\s+to\s+|set\s+language\s*(?:to\s+)?|use\s+)?(hindi|telugu|english|auto)\s*(?:mode|language|bhasha|mein|me)?(?:\s*(?:on\s+karo|on|karo|lagao|set\s+karo|chalu|enable))?[.!?…]*$/i,
    )
    if (
      langMatch &&
      /\b(?:mode|switch|language|bhasha|hindi|telugu|english|auto)\b/i.test(trimmed) &&
      (/\b(?:mode|switch|language|bhasha|enable|on\s+karo|set\s+karo)\b/i.test(trimmed) ||
        langMatch[0].toLowerCase().startsWith('switch'))
    ) {
      const langRaw = langMatch[1].toLowerCase()
      const nextLang = (langRaw.charAt(0).toUpperCase() + langRaw.slice(1)) as
        | 'Auto'
        | 'Hindi'
        | 'Telugu'
        | 'English'
      return {
        intent: 'VOICE_DOCK_ACTION',
        dockOp: 'SET_LANGUAGE',
        language: nextLang,
        confidence: 'high',
        spokenReply: `Voice language ${nextLang} mode par set kar diya.`,
        summary: `Voice language → ${nextLang}`,
      }
    }

    if (/\b(?:direct\s+mode(?:\s+on|\s+chalu|\s+karo)?|no\s+wake\s+word\s+mode|switch\s+to\s+direct)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_DOCK_ACTION',
        dockOp: 'SET_VOICE_MODE',
        voiceMode: 'direct',
        confidence: 'high',
        spokenReply: 'Direct voice mode chalu ho gaya.',
        summary: 'Voice mode → Direct',
      }
    }
    if (/\b(?:wake(?:\s+word)?\s+mode(?:\s+on|\s+chalu|\s+karo)?|ustaa?d\s+mode|switch\s+to\s+wake)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_DOCK_ACTION',
        dockOp: 'SET_VOICE_MODE',
        voiceMode: 'wake',
        confidence: 'high',
        spokenReply: 'Wake word mode Ustaad par set kar diya.',
        summary: 'Voice mode → Wake (Ustaad)',
      }
    }
    if (/\b(?:mute\s+voice|mute\s+tts|chup\s+raho|silent\s+mode|voice\s+band(?:\s+karo)?|stop\s+speaking)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_DOCK_ACTION',
        dockOp: 'SET_TTS',
        ttsEnabled: false,
        confidence: 'high',
        spokenReply: 'Voice replies muted.',
        summary: 'TTS → Muted',
      }
    }
    if (/\b(?:unmute\s+voice|unmute\s+tts|bolna\s+chalu(?:\s+karo)?|voice\s+on(?:\s+karo)?)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_DOCK_ACTION',
        dockOp: 'SET_TTS',
        ttsEnabled: true,
        confidence: 'high',
        spokenReply: 'Voice replies unmuted.',
        summary: 'TTS → Unmuted',
      }
    }

    // Confirm / Reject uncertain line-item row
    if (/\b(?:confirm\s+price|price\s+confirm(?:\s+karo)?|confirm\s+uncertain(?:\s+item)?|uncertain\s+(?:row|item)\s+confirm(?:\s+karo)?)\b/i.test(normalized)) {
      return {
        intent: 'CONFIRM_ROW_ACTION',
        rowOp: 'CONFIRM',
        confidence: 'high',
        spokenReply: 'Uncertain item price confirm kar diya.',
        summary: 'Confirm uncertain row',
      }
    }
    if (/\b(?:reject\s+uncertain(?:\s+item)?|confirm\s+item\s+hata\s+do|uncertain\s+(?:row|item)\s+hata\s+do|remove\s+uncertain(?:\s+item)?)\b/i.test(normalized)) {
      return {
        intent: 'CONFIRM_ROW_ACTION',
        rowOp: 'REJECT',
        confidence: 'high',
        spokenReply: 'Uncertain item hata diya.',
        summary: 'Remove uncertain row',
      }
    }

    // Parts Runner Actions
    if (/\b(?:parts\s+list\s+padho|read\s+parts\s+runner|kya\s+kya\s+mangwana\s+hai|parts\s+runner\s+(?:padho|read|batao|list)|kitne\s+parts\s+mangwane)\b/i.test(normalized)) {
      return {
        intent: 'RUNNER_ACTION',
        runnerOp: 'READ_LIST',
        confidence: 'high',
        spokenReply: 'Parts runner list padh raha hoon.',
        summary: 'Read Parts Runner list',
      }
    }
    if (/\b(?:all\s+parts\s+ordered|mark\s+all\s+ordered|sab\s+parts\s+mangwa\s+liye|parts\s+aa\s+gaye|sab\s+order\s+ho\s+gaya)\b/i.test(normalized)) {
      return {
        intent: 'RUNNER_ACTION',
        runnerOp: 'MARK_ALL_ORDERED',
        confidence: 'high',
        spokenReply: 'Sab parts ordered mark kar diye aur stock sync ho gaya.',
        summary: 'Mark all parts ordered',
      }
    }
    if (/\b(?:shop\s+order\s+copy(?:\s+karo)?|copy\s+(?:parts|shop)\s+order|parts\s+order\s+bhejo|shop\s+whatsapp\s+order)\b/i.test(normalized)) {
      return {
        intent: 'RUNNER_ACTION',
        runnerOp: 'COPY_ORDER',
        confidence: 'high',
        spokenReply: 'Shop parts order copy kar diya.',
        summary: 'Copy Parts Runner order',
      }
    }

    // Garage Memory Actions
    if (/\b(?:reset\s+demo(?:\s+karo)?|demo\s+reset(?:\s+karo)?|reset\s+workshop)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'RESET_DEMO',
        confidence: 'high',
        spokenReply: 'Confirm demo reset — say Haan or Cancel.',
        summary: 'Reset Demo (Confirmation)',
      }
    }
    if (/\b(?:full\s+history\s+(?:expand|kholo)|expand\s+history|expand\s+full\s+record)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'EXPAND_RECORD',
        confidence: 'high',
        spokenReply: 'Full history record khol diya.',
        summary: 'Expand memory record',
      }
    }
    if (/\b(?:full\s+record\s+band(?:\s+karo)?|collapse\s+history|hide\s+full\s+record|history\s+chhupao)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'COLLAPSE_RECORD',
        confidence: 'high',
        spokenReply: 'Full record band kar diya.',
        summary: 'Collapse memory record',
      }
    }
    if (/\bpaid\s+bills?\s+(?:dikhao|kholo|show|torisu|filter)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'FILTER',
        filter: 'Paid Bills',
        confidence: 'high',
        spokenReply: 'Paid bills dikh rahe hain.',
        summary: 'Memory filter → Paid Bills',
      }
    }
    if (/\bactive\s+bays?\s+(?:dikhao|kholo|show|filter)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'FILTER',
        filter: 'Active Bays',
        confidence: 'high',
        spokenReply: 'Active bays filter kar diya.',
        summary: 'Memory filter → Active Bays',
      }
    }
    if (/\bpast\s+service\s+history\s+(?:dikhao|kholo|show|filter)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'FILTER',
        filter: 'Past Service History',
        confidence: 'high',
        spokenReply: 'Past service history dikh rahi hai.',
        summary: 'Memory filter → Past Service History',
      }
    }
    if (/\ball\s+records?\s+(?:dikhao|kholo|show|filter)\b/i.test(normalized)) {
      return {
        intent: 'MEMORY_ACTION',
        memoryOp: 'FILTER',
        filter: 'All Records',
        confidence: 'high',
        spokenReply: 'All records khol diye.',
        summary: 'Memory filter → All Records',
      }
    }
    const memSearchMatch = trimmed.match(
      /(?:\b(?:memory|vault)\s+(?:mein|me|for)?\s*([A-Za-z0-9\s]{2,26}?)\s*(?:search|dhundho|find|dikhao)?\b|\bsearch\s+(?:memory\s+(?:for\s+)?)?([A-Za-z0-9\s]{2,26}))[.!?…]*$/i,
    )
    if (memSearchMatch && /\b(?:search|dhundho|find|memory|vault)\b/i.test(trimmed)) {
      const rawQ = (memSearchMatch[1] ?? memSearchMatch[2] ?? '')
        .replace(/\b(?:search|dhundho|find|dikhao|karo|mein|me|for|memory|vault)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (rawQ.length >= 2) {
        return {
          intent: 'MEMORY_ACTION',
          memoryOp: 'SEARCH',
          query: rawQ,
          confidence: 'high',
          spokenReply: `Garage memory mein ${rawQ} search kar raha hoon.`,
          summary: `Memory search: ${rawQ}`,
        }
      }
    }

    if (
      /\b(?:open\s+live\s+(?:customer|whatsapp)?\s*(?:link|feed|screen)|live\s+(?:customer|whatsapp)?\s*(?:link|feed|screen)\s*(?:kholo|open|dikhao|show|karo)?|customer\s+(?:screen|feed|link)\s+kholo)\b/i.test(
        normalized,
      )
    ) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'OPEN_LIVE_CUSTOMER',
        confidence: 'high',
        spokenReply: 'Opening Live Customer Screen.',
        summary: 'Open Live Customer Portal',
      }
    }
    if (
      /\b(?:help|commands?\s+(?:dikhao|batao|show|list|torisu)|kya\s+(?:kya\s+)?bol\s+sakte\s+(?:hain|ho)|voice\s+guide|madad|em\s+cheppali|sahaya|what\s+can\s+i\s+say|help\s+(?:kholo|dikhao|chahiye))\b/i.test(
        normalized,
      )
    ) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'OPEN_HELP',
        confidence: 'high',
        spokenReply: 'Voice Guide khol diya — koi bhi command tap ya bol sakte hain.',
        summary: 'Open Voice Command Guide',
      }
    }
    if (
      /\b(?:bill\s+print(?:\s+karo|\s+cheyyi|\s+madu)?|receipt\s+print(?:\s+karo|\s+cheyyi|\s+madu)?|print\s+(?:bill|receipt|karo|cheyyi|madu)|thermal\s+receipt)\b/i.test(
        normalized,
      )
    ) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'PRINT_RECEIPT',
        confidence: 'high',
        spokenReply: 'Receipt print preview khol raha hoon.',
        summary: 'Print thermal bill receipt',
      }
    }
    if (
      /\b(?:(?:khata|kata|katha|khatta|khatha|qatar|katar|account|ledger|report|csv)\s+(?:download|export|nikalo|save)(?:\s+karo)?|(?:download|export|nikalo|save)\s+(?:the\s+)?(?:khata|kata|katha|khatta|khatha|qatar|katar|account|ledger|report|csv)(?:\s+karo)?)\b/i.test(
        normalized,
      )
    ) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'EXPORT_KHATA',
        confidence: 'high',
        spokenReply: 'Daily Khata CSV download ho raha hai.',
        summary: 'Export Daily Khata CSV',
      }
    }
    if (/\b(?:next\s+bay|agla\s+(?:bike|bay|card)|next\s+bike|agla)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'NEXT_BAY',
        confidence: 'high',
        spokenReply: 'Opening next bay.',
        summary: 'Next bay',
      }
    }
    if (/\b(?:previous\s+bay|prev\s+bay|pichla\s+(?:bike|bay|card)|previous\s+bike)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'PREV_BAY',
        confidence: 'high',
        spokenReply: 'Opening previous bay.',
        summary: 'Previous bay',
      }
    }
    if (/\b(?:qr\s+dikhao|qr\s+kholo|qr\s+torisu|scanner\s+kholo|open\s+pay|zoom\s+pay|show\s+qr|upi\s+qr\s+dikhao|scanner\s+dikhao)\b/i.test(normalized)) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'OPEN_PAY',
        confidence: 'high',
        spokenReply: 'Opening UPI QR payment view.',
        summary: 'Open QR Pay modal',
      }
    }
    if (/^(?:back\s+jao|go\s+back|back|close(?:\s+(?:karo|it|modal|dialog))?|band\s+karo|wapas\s+jao)[.!?\s]*$/i.test(trimmed)) {
      return {
        intent: 'VOICE_UI_ACTION',
        uiAction: 'CLOSE_MODAL',
        confidence: 'high',
        spokenReply: 'Returning to Workshop Floor.',
        summary: 'Close modal / back to floor',
      }
    }
  }

  // 0-admin. Admin Settings Commands (explicit prefixes or spoken Indian UPI handles — never collides with job cards)
  const spokenUpiDomainPattern =
    '(?:ok\\s*access|ok\\s*axis|ok\\s*icici|ok\\s*hdfc(?:\\s*bank)?|ok\\s*sbi|y\\s*b\\s*l|i\\s*b\\s*l|a\\s*x\\s*l|pay\\s*tm|upi)'
  const hasExplicitUpiPrefix = /\b(?:upadi|upaid|upad|you\s*pay|up[ia]i?|u\.?\s*p\.?\s*i\.?|vpa)(?:\s+id)?\b/i.test(
    trimmed,
  )
  const spokenUpiHandleMatch = trimmed.match(
    new RegExp(
      `([a-z0-9._-]+(?:\\s+[a-z0-9._-]+){0,2})\\s+(?:at(?:\\s+the\\s+rate(?:\\s+of)?)?|@)\\s*(${spokenUpiDomainPattern})\\b`,
      'i',
    ),
  )
  const directEmailUpiMatch = trimmed.match(/\b([a-z0-9._-]+@[a-z0-9.-]+)\b/i)
  const hasSetVerbForUpi = /\b(?:set|change|update|karo|rakho|cheyyi|madu)\b/i.test(trimmed)

  if (
    (hasExplicitUpiPrefix || ((spokenUpiHandleMatch || directEmailUpiMatch) && hasSetVerbForUpi)) &&
    !/\b(?:done|se\b|bhej|scan|qr|dikhao|paid)\b/i.test(trimmed)
  ) {
    let upiBody = ''
    if (hasExplicitUpiPrefix) {
      const rawUpi = trimmed
        .replace(/.*\b(?:upadi|upaid|upad|you\s*pay|up[ia]i?|u\.?\s*p\.?\s*i\.?|vpa)(?:\s+id)?\b/i, '')
        .replace(/\b(?:is|hai|ko|to|as|set\s+karo|change\s+to|update\s+to|rakho|karo|cheyyi|madu|set)\b/gi, ' ')
        .replace(/\s+(?:at\s+the\s+rate(?:\s+of)?|at)\s+/gi, '@')
        .replace(/\s+dot\s+/gi, '.')
        .replace(/[.!?…]+$/, '')
        .trim()
      const [rawLocal = '', ...rawRest] = rawUpi.split('@')
      upiBody =
        rawRest.length > 0
          ? `${rawLocal.replace(/\s+/g, '').toLowerCase()}@${normalizeUpiDomainHandle(rawRest.join('@'))}`
          : ''
    } else if (directEmailUpiMatch?.[1]) {
      upiBody = directEmailUpiMatch[1].toLowerCase()
    } else if (spokenUpiHandleMatch) {
      const rawLocal = spokenUpiHandleMatch[1]
        .replace(/.*\b(?:is|hai|ko|to|as|set|change|update)\b/i, '')
        .replace(/\s+/g, '')
        .toLowerCase()
      const domain = normalizeUpiDomainHandle(spokenUpiHandleMatch[2])
      if (rawLocal && domain) {
        upiBody = `${rawLocal}@${domain}`
      }
    }
    if (/^[a-z0-9._-]+@[a-z0-9.-]+$/i.test(upiBody)) {
      return {
        intent: 'ADMIN_ACTION',
        adminOp: 'SET_UPI',
        upiId: upiBody,
        confidence: 'high',
        spokenReply: `Admin UPI ID ${upiBody} par update ho gaya.`,
        summary: `Admin UPI → ${upiBody}`,
      }
    }
  }

  const defaultLabourMatch = normalized.match(
    /\bdefault\s+labou?r(?:\s+rate)?\s*(?:is|hai|ko|to|set\s+to|=)?\s*(\d{2,4})\b/i,
  )
  if (defaultLabourMatch) {
    const rate = Number.parseInt(defaultLabourMatch[1], 10)
    if (Number.isFinite(rate) && rate >= 50 && rate <= 5000) {
      return {
        intent: 'ADMIN_ACTION',
        adminOp: 'SET_DEFAULT_LABOUR',
        defaultLabourRate: rate,
        confidence: 'high',
        spokenReply: `Default labour rate ₹${rate} par set kar diya.`,
        summary: `Default Labour → ₹${rate}`,
      }
    }
  }

  const shopNameMatch = trimmed.match(
    /(?:\b(?:shop(?:\s+ka)?\s+name|shop\s+naam|garage(?:\s+ka)?\s+naam|garage\s+name)\b(?:\s+(?:is|hai|rakho|set(?:\s+karo)?|karo|to))?\s*[:=-]?\s*)([A-Za-z0-9][A-Za-z0-9\s&'-]{1,40}?)(?=\s*(?:\b(?:rakho|set\s+karo|karo|set|hai|is)\b|[,.!?]|$))/i,
  )
  if (shopNameMatch?.[1]) {
    const cleanShop = shopNameMatch[1]
      .replace(/\b(?:is|hai|rakho|set|karo|to)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (cleanShop.length >= 2) {
      return {
        intent: 'ADMIN_ACTION',
        adminOp: 'SET_SHOP_NAME',
        shopName: cleanShop,
        confidence: 'high',
        spokenReply: `Shop name ${cleanShop} save kar diya.`,
        summary: `Shop Name → ${cleanShop}`,
      }
    }
  }

  const mechNameMatch = trimmed.match(
    /(?:\b(?:mechanic(?:\s+ka)?\s+naam|mechanic\s+name)\b(?:\s+(?:is|hai|rakho|set(?:\s+karo)?|karo|to))?\s*[:=-]?\s*)([A-Za-z][A-Za-z\s]{1,32}?)(?=\s*(?:\b(?:rakho|set\s+karo|karo|set|hai|is)\b|[,.!?]|$))/i,
  )
  if (mechNameMatch?.[1]) {
    const cleanMech = mechNameMatch[1]
      .replace(/\b(?:is|hai|rakho|set|karo|to)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (cleanMech.length >= 2) {
      return {
        intent: 'ADMIN_ACTION',
        adminOp: 'SET_MECH_NAME',
        mechName: cleanMech,
        confidence: 'high',
        spokenReply: `Mechanic name ${cleanMech} save kar diya.`,
        summary: `Mechanic → ${cleanMech}`,
      }
    }
  }

  const shopWhatsappMatch = trimmed.match(
    /\b(?:shop|garage|my|admin)\s+whatsapp(?:\s+(?:number|no))?.*?(?:\+?91[\s.-]?)?([6-9](?:[\s.-]*\d){9})(?=$|\s|[,.!?])/i,
  )
  if (shopWhatsappMatch?.[1]) {
    const digits = shopWhatsappMatch[1].replace(/\D/g, '')
    if (digits.length === 10) {
      return {
        intent: 'ADMIN_ACTION',
        adminOp: 'SET_WHATSAPP',
        whatsapp: digits,
        confidence: 'high',
        spokenReply: `Shop WhatsApp ${digits} save kar diya.`,
        summary: `Shop WhatsApp → ${digits}`,
      }
    }
  }

  // 0-stock. Voice-Controlled Stock Inventory CRUD (strictly requires explicit stock/qty/out-of-stock/in-stock cue)
  if (
    /\b(?:stock|inventory|qty|quantity|cutie|cuty|pieces?|pcs|out\s+of\s+(?:stock|stop)|in\s+stock|naya\s+stock|new\s+stock|new\s+part)\b/i.test(
      normalized,
    ) &&
    !/\b(?:mangwa\w*|parts\s+runner|order\s+karo|dukhan\s+se|shop\s+se)\b/i.test(normalized)
  ) {
    const qtyWordAlternation = Object.keys(SPOKEN_SMALL_NUMBERS).join('|')
    const qtyRegex = new RegExp(
      `\\b(?:qty|quantity|cutie|cuty|q\\s*t|pieces?|pcs|piece)\\s*(?:is|of|to|set|:)?\\s*(\\d{1,2}|${qtyWordAlternation})\\b`,
      'i',
    )
    const qtyGlobalRegex = new RegExp(qtyRegex.source, 'gi')
    const isAddNewStock =
      /\b(?:(?:add|and|an|at)\s+)?(?:new\s+stock|naya\s+(?:part|stock)|new\s+part(?:\s+in\s+stock)?|stock\s+mein\s+add)\b/i.test(
        normalized,
      )
    const qtyMatch = normalized.match(qtyRegex)
    const qtyToken = qtyMatch?.[1]?.toLowerCase()
    const qtyNum = qtyToken
      ? SPOKEN_SMALL_NUMBERS[qtyToken] ??
        (/^\d{1,2}$/.test(qtyToken) ? Number.parseInt(qtyToken, 10) : undefined)
      : undefined

    if (isAddNewStock) {
      const strippedForPrice = normalized.replace(qtyGlobalRegex, ' ')
      const explicitNumMatch = strippedForPrice.match(/\b(\d{2,5})\b/)
      const explicitNum = explicitNumMatch ? Number.parseInt(explicitNumMatch[1], 10) : null
      const safeExplicit =
        explicitNum && explicitNum >= 10 && explicitNum <= 25000 ? explicitNum : null
      const priceNum =
        extractSpokenPrice(strippedForPrice) ?? safeExplicit ?? matchedParts[0]?.price ?? 250
      const cleanedPart = strippedForPrice
        .replace(
          /\b(?:(?:add|and|an|at)\s+)?(?:new\s+stock|naya\s+part|naya\s+stock|new\s+part)\b|\b(?:stock\s+mein\s+add|stock|inventory|in\s+stock|add\s+karo|add|karo|rakho|rupees|rupaye|rs\.?|₹|set)\b/gi,
          ' ',
        )
        .replace(/^(?:add|and|an|at)\b/gi, ' ')
        .replace(/\d+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      const partName = matchedParts[0]
        ? matchedParts[0].part.name
        : cleanedPart
          ? cleanedPart
              .split(/\s+/)
              .map((w) => `${w.charAt(0).toUpperCase()}${w.slice(1)}`)
              .join(' ')
          : 'Custom Stock Part'
      const safeQty = qtyNum ?? 2
      return {
        intent: 'STOCK_ACTION',
        stockOp: 'ADD_PART',
        partName,
        price: priceNum,
        qty: safeQty,
        confidence: 'high',
        spokenReply: `${partName} ₹${priceNum} qty ${safeQty} stock mein add kar diya.`,
        summary: `Add Stock: ${partName} · ₹${priceNum} (Qty ${safeQty})`,
      }
    }

    if (
      /\b(?:out\s+of\s+stock\s+parts|out\s+stock|all\s+stock|stock\s+filter|filter\s+stock|(?:pulsar|activa|apache|splendor|jupiter)\s+stock)\b/i.test(
        normalized,
      ) ||
      (/\b(?:dikhao|show|torisu)\b/i.test(normalized) && !/\b(?:in\s+stock|out\s+of\s+(?:stock|stop))\b/i.test(normalized))
    ) {
      let filterQuery = ''
      if (/\bout\s*(?:of\s*)?stock\b/i.test(normalized)) {
        filterQuery = 'out'
      } else if (/\bpulsar\b/i.test(normalized)) {
        filterQuery = 'Pulsar'
      } else if (/\bactiva\b/i.test(normalized)) {
        filterQuery = 'Activa'
      } else if (/\bapache\b/i.test(normalized)) {
        filterQuery = 'Apache'
      } else if (/\bsplendor\b/i.test(normalized)) {
        filterQuery = 'Splendor'
      } else if (/\bjupiter\b/i.test(normalized)) {
        filterQuery = 'Jupiter'
      }
      return {
        intent: 'STOCK_ACTION',
        stockOp: 'FILTER',
        filterQuery,
        confidence: 'high',
        spokenReply: `Stock table ${filterQuery || 'All Parts'} par filter kar diya.`,
        summary: `Stock filter → ${filterQuery || 'All Parts'}`,
      }
    }

    const extractStockPartName = () => {
      if (matchedParts[0]) return matchedParts[0].part.name
      const cleaned = normalized
        .replace(qtyGlobalRegex, ' ')
        .replace(
          /\b(?:stock\s+mein|in\s+stock|out\s+of\s+(?:stock|stop)|stock\s+aa\s+gaya|stock\s+khatam|stock\s+nahi|stock|inventory|price|rate|ka|ki|ke|mein|set|mark|karo|to|is|rupees|rupaye|rs\.?|₹)\b/gi,
          ' ',
        )
        .replace(/\d+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      return cleaned
        ? cleaned
            .split(/\s+/)
            .map((w) => `${w.charAt(0).toUpperCase()}${w.slice(1)}`)
            .join(' ')
        : undefined
    }

    const stockPartName = extractStockPartName()

    if (/\b(?:out\s+of\s+(?:stock|stop)|in\s+stock|stock\s+aa\s+gaya|stock\s+khatam|stock\s+nahi)\b/i.test(normalized)) {
      const nextInStock = /\b(?:in\s+stock|stock\s+aa\s+gaya)\b/i.test(normalized)
      return {
        intent: 'STOCK_ACTION',
        stockOp: 'SET_STATUS',
        partName: stockPartName,
        inStock: nextInStock,
        confidence: stockPartName ? 'high' : 'medium',
        spokenReply: `${stockPartName ?? 'Stock item'} ${nextInStock ? 'In Stock' : 'Out of Stock'} mark kar diya.`,
        summary: `Stock ${nextInStock ? 'In' : 'Out'}: ${stockPartName ?? 'Item'}`,
      }
    }

    if (qtyNum !== undefined && Number.isFinite(qtyNum)) {
      return {
        intent: 'STOCK_ACTION',
        stockOp: 'UPDATE_QTY',
        partName: stockPartName,
        qty: Math.max(0, Math.min(99, qtyNum)),
        confidence: stockPartName ? 'high' : 'medium',
        spokenReply: `${stockPartName ?? 'Stock'} quantity ${qtyNum} set kar di.`,
        summary: `Stock Qty: ${stockPartName ?? 'Item'} → ${qtyNum}`,
      }
    }

    const stockPrice = extractSpokenPrice(normalized) ?? matchedParts[0]?.price
    if (stockPrice !== undefined && stockPartName) {
      return {
        intent: 'STOCK_ACTION',
        stockOp: 'UPDATE_PRICE',
        partName: stockPartName,
        price: stockPrice,
        confidence: 'high',
        spokenReply: `Stock mein ${stockPartName} ka price ₹${stockPrice} kar diya.`,
        summary: `Stock Price: ${stockPartName} → ₹${stockPrice}`,
      }
    }
  }

  // 0. Customer phone assignment (must come BEFORE absurdNumberMatch guard!)
  const customerPhone = extractCustomerPhone(trimmed)
  if (customerPhone) {
    const plateRef = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'SET_CUSTOMER_PHONE',
      phone: customerPhone,
      plate: plateRef,
      ...universalTargets,
      ...(plateRef ? { targetPlate: plateRef } : {}),
      confidence: 'high',
      spokenReply: `Customer number ${customerPhone} save kar diya${plateRef ? ` ${plateRef} par` : ''}.`,
      summary: `Customer phone ${customerPhone}${matchedCustomer ? ` · ${matchedCustomer}` : plateRef ? ` · ${plateRef}` : ''}`,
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
    } else if (/garage\s*memory|\bmemory\b|\bvault\b|\bhistory\b|గ్యారేజ్/i.test(lower)) {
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
        bayIndex: ordinal - 1,
        showHistory,
        confidence: 'high',
        spokenReply: `Bay ${ordinal} select kar diya${showHistory ? ' — history dikh rahi hai' : ''}.`,
        summary: `Select bay ${ordinal}${showHistory ? ' + history' : ''}`,
      }
    }
  }

  // 0c. Plate, bike-model, or customer-targeted bay/history select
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
        targetPlate: plateRef,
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
        targetModel: vehicle.model,
        ...(matchedCustomer
          ? { customerQuery: matchedCustomer, targetCustomer: matchedCustomer }
          : {}),
        showHistory,
        confidence: 'high',
        spokenReply: `${matchedCustomer ? `${matchedCustomer} (${vehicle.model})` : vehicle.model} ${showHistory ? 'history dikha raha hoon' : 'bay open kar diya'}.`,
        summary: `Select ${matchedCustomer ? `${matchedCustomer} · ` : ''}${vehicle.model}${showHistory ? ' + history' : ''}`,
      }
    }
    if (matchedCustomer) {
      return {
        intent: 'SELECT_BAY',
        customerQuery: matchedCustomer,
        targetCustomer: matchedCustomer,
        showHistory,
        confidence: 'high',
        spokenReply: `${matchedCustomer} ki bike ${showHistory ? 'history ke saath ' : ''}open kar di.`,
        summary: `Select ${matchedCustomer}${showHistory ? ' + history' : ''}`,
      }
    }
  }

  // 0d. Customer name or delivery deadline assignment
  const customerNameCandidate = extractCustomerName(trimmed)
  if (customerNameCandidate && matchedParts.length === 0 && !MARK_PAID_REGEX.test(normalized)) {
    const plateRef = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'SET_CUSTOMER_NAME',
      customerName: customerNameCandidate,
      plate: plateRef,
      ...universalTargets,
      ...(plateRef ? { targetPlate: plateRef } : {}),
      confidence: 'high',
      spokenReply: `Customer naam ${customerNameCandidate} update kar diya.`,
      summary: `Customer: ${customerNameCandidate}${plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  const deadlineCandidate = extractDeadline(trimmed)
  if (
    deadlineCandidate &&
    matchedParts.length === 0 &&
    !CREATE_CUE_REGEX.test(normalized) &&
    /\b(?:deadline|delivery|ready(?:\s+by)?|deliver(?:\s+by)?|dena\s+hai|dena|ivvali|kodu|baje|o'clock|ghante|hours?|hrs?|gante|shaam|sham|subah|sanje)\b/i.test(
      normalized,
    )
  ) {
    const plateRef = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'SET_DEADLINE',
      deadline: deadlineCandidate,
      plate: plateRef,
      ...universalTargets,
      ...(plateRef ? { targetPlate: plateRef } : {}),
      confidence: 'high',
      spokenReply: `Delivery deadline ${deadlineCandidate} set kar diya.`,
      summary: `Deadline: ${deadlineCandidate}${plateRef ? ` · ${plateRef}` : ''}`,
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
  const explicitWorkflowTarget = Boolean(fullPlate || fourDigits || vehicle || matchedCustomer)
  if (MARK_PAID_REGEX.test(normalized)) {
    const plateRef = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'WORKFLOW_ACTION',
      action: 'MARK_PAID',
      plate: plateRef,
      modelQuery: vehicle?.model,
      customerQuery: matchedCustomer,
      explicitTarget: explicitWorkflowTarget,
      ...universalTargets,
      ...(plateRef ? { targetPlate: plateRef } : {}),
      confidence: 'high',
      spokenReply: `Payment mark ho gaya${plateRef ? ` ${plateRef} ke liye` : ''}.`,
      summary: `Payment settled${matchedCustomer ? ` · ${matchedCustomer}` : plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  if (
    APPROVE_ESTIMATE_REGEX.test(normalized) &&
    !/\b(?:needs?\s+approval|approval\s+chahiye|add|jal\s+gaya|lagao)\b/i.test(normalized) &&
    (matchedParts.length === 0 ||
      /\b(?:approve|approved|customer|estimate|quote|kaam\s+shuru|shuru\s+kar|start\s+work|kelsa\s+start|pani\s+start|ok\s+bol|ok\s+bola|haan\s+bol|manzoor)\b/i.test(
        normalized,
      ))
  ) {
    const plateRef = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'WORKFLOW_ACTION',
      action: 'APPROVE_ESTIMATE',
      plate: plateRef,
      modelQuery: vehicle?.model,
      customerQuery: matchedCustomer,
      explicitTarget: explicitWorkflowTarget,
      ...universalTargets,
      ...(plateRef ? { targetPlate: plateRef } : {}),
      confidence: 'high',
      spokenReply: `Estimate approve ho gaya${plateRef ? ` ${plateRef} ke liye` : ''}. UPI bill ready hai.`,
      summary: `Estimate approved${matchedCustomer ? ` · ${matchedCustomer}` : plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  if (SEND_ESTIMATE_REGEX.test(normalized)) {
    const plateRef = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'WORKFLOW_ACTION',
      action: 'SEND_ESTIMATE',
      plate: plateRef,
      modelQuery: vehicle?.model,
      customerQuery: matchedCustomer,
      explicitTarget: explicitWorkflowTarget,
      ...universalTargets,
      ...(plateRef ? { targetPlate: plateRef } : {}),
      confidence: 'high',
      spokenReply: `WhatsApp estimate bhej diya${plateRef ? ` ${plateRef} customer ko` : ''}.`,
      summary: `WhatsApp estimate sent${plateRef ? ` · ${plateRef}` : ''}`,
    }
  }

  // 3. Garage Memory / Recall History
  if (RECALL_HISTORY_REGEX.test(normalized)) {
    const plateQuery = targetPlate ?? fourDigits ?? undefined
    return {
      intent: 'RECALL_HISTORY',
      plateQuery,
      ...universalTargets,
      confidence: 'high',
      spokenReply: `Garage memory khol raha hoon${plateQuery ? ` ${plateQuery} ke liye` : ''}.`,
      summary: `Recalled history${plateQuery ? ` · ${plateQuery}` : ''}`,
    }
  }

  // 4. Inline Price Correction match detection (checked against REMOVE_ITEM priority below)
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
  const hasExplicitTwoNumberFix = Boolean(
    twoNumberFixMatch || teluguTwoNumberMatch || notOldNewMatch || insteadOfMatch || insteadPrefixMatch,
  )

  // 5. Remove Item BEFORE single-number price fix unless there is an explicit 2-number price correction
  if (REMOVE_ITEM_REGEX.test(normalized) && !hasExplicitTwoNumberFix) {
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
        modelQuery: vehicle?.model,
        customerQuery: matchedCustomer,
        explicitTarget: explicitWorkflowTarget,
        ...universalTargets,
        confidence: matchedParts.length > 0 || matchingActiveItem ? 'high' : 'medium',
        spokenReply: `${resolvedTarget} job card se hata diya.`,
        summary: `Removed ${resolvedTarget}${targetPlate ? ` · ${targetPlate}` : ''}`,
      }
    }
  }

  const hasSingleTargetFixCue =
    (/(?:\b(?:nahi|nai|nahin|kadu|kaadu|fix|update|change|set|make|karo|kardo|cheyyi|pettu|marchu|marchali|instead)\b|కాదు|చెయ్యి|పెట్టు|మార్చాలి)/i.test(
      normalized,
    ) &&
      matchedParts.length <= 1 &&
      !/\b(?:add|jal gaya|kharab|extra|lagao|daalo|naya|veyyi|put|include|install|replace|tight|marchi|badlo|badalna|badlisu|haaku|haku|madu|maadu)\b/i.test(
        normalized,
      ) &&
      !/వెయ్యి/.test(normalized) &&
      (singleTargetFixMatch || cheyyiFixMatch) &&
      !CREATE_CUE_REGEX.test(normalized) &&
      !fullPlate)

  if (
    hasExplicitTwoNumberFix ||
    makeItFixMatch ||
    hasSingleTargetFixCue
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
        ...universalTargets,
        confidence: 'high',
        spokenReply: `${targetHint ?? 'Rate'} ₹${newPrice} par update kar diya.`,
        summary: `${targetHint ?? 'Price'} ${oldPrice ? `₹${oldPrice} → ` : ''}₹${newPrice}`,
      }
    }
  }

  // 6. Create Job Card (skip if the plate already belongs to an active open bay without explicit create cue)
  const hasExplicitCreate = CREATE_CUE_REGEX.test(normalized)
  const hasPlateAndContext = Boolean(fullPlate || (fourDigits && (vehicle || matchedParts.length > 0)))
  if (
    (!matchedActivePlate || hasExplicitCreate) &&
    (hasPlateAndContext || (hasExplicitCreate && (vehicle || matchedParts.length > 0)))
  ) {
    const plate =
      fullPlate ?? (fourDigits ? `${defaultRtoPrefix} ${fourDigits}` : `${defaultRtoPrefix} 8877`)
    const detectedVehicle = vehicle ?? { model: 'Two-Wheeler (General)', color: 'orange' as const }

    const items: ParsedLineItem[] = (() => {
      if (matchedParts.length === 0) {
        return [
          {
            name: 'General Service Labour',
            detail: 'Created by voice command',
            price: extractSpokenPrice(trimmed) ?? defaultLabourRate,
            category: 'labour',
            needsApproval: false,
            stock: false,
          },
        ]
      }
      const trailingTotal = extractSpokenPrice(trimmed)
      const shouldScaleToTrailing =
        trailingTotal !== null &&
        trailingTotal >= 10 &&
        trailingTotal <= 15000 &&
        matchedParts.every((m) => !m.hasExplicitPrice)
      const basePrices = matchedParts.map((m) =>
        m.part.id === 'general-service-labour' && !m.hasExplicitPrice
          ? defaultLabourRate
          : m.price,
      )
      const baseSum = basePrices.reduce((s, p) => s + p, 0)
      let assigned = 0
      return matchedParts.map((m, idx) => {
        const resolvedPrice =
          shouldScaleToTrailing && baseSum > 0
            ? idx === matchedParts.length - 1
              ? Math.max(10, trailingTotal! - assigned)
              : (() => {
                  const share = Math.max(10, Math.round((basePrices[idx] / baseSum) * trailingTotal!))
                  assigned += share
                  return share
                })()
            : basePrices[idx]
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
    })()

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
      ...universalTargets,
      confidence: 'high',
      spokenReply: `${parts.map((p) => p.name).join(', ')} Parts Runner list mein add kar diya.`,
      summary: `Order: ${parts.map((p) => `${p.name} ₹${p.price}`).join(', ')}`,
    }
  }

  // 8. Add Parts / Labour to Active Bay
  if (matchedParts.length > 0) {
    const isExplicitAddon = APPROVAL_ADDON_REGEX.test(normalized)
    const isOrderRequested = ORDER_PARTS_REGEX.test(normalized)
    const trailingTotal = extractSpokenPrice(trimmed)
    const shouldScaleToTrailing =
      trailingTotal !== null &&
      trailingTotal >= 10 &&
      trailingTotal <= 15000 &&
      matchedParts.every((m) => !m.hasExplicitPrice)
    const basePrices = matchedParts.map((m) =>
      m.part.id === 'general-service-labour' && !m.hasExplicitPrice
        ? defaultLabourRate
        : m.price,
    )
    const baseSum = basePrices.reduce((s, p) => s + p, 0)
    let assigned = 0
    const items: ParsedLineItem[] = matchedParts.map((m, idx) => {
      const resolvedPrice =
        shouldScaleToTrailing && baseSum > 0
          ? idx === matchedParts.length - 1
            ? Math.max(10, trailingTotal! - assigned)
            : (() => {
                const share = Math.max(10, Math.round((basePrices[idx] / baseSum) * trailingTotal!))
                assigned += share
                return share
              })()
          : basePrices[idx]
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
      ...universalTargets,
      confidence: 'high',
      spokenReply: `${items.map((i) => `${i.name} ₹${i.price}`).join(', ')} add kar diya${items.some((i) => i.needsApproval) ? ', customer approval chahiye' : ''}.`,
      summary: items.map((i) => `${i.name} ₹${i.price}`).join(', '),
    }
  }

  // Fallback custom add ONLY when BOTH an explicit price AND a genuine workshop/repair noun are present
  const customPrice = extractSpokenPrice(trimmed)
  const customName = cleanCustomName(trimmed)
  if (
    WORKSHOP_REPAIR_NOUN_REGEX.test(normalized) &&
    customPrice !== null &&
    customPrice >= 20 &&
    customPrice <= 15000 &&
    customName.length >= 3 &&
    !NOISE_MARKER_REGEX.test(trimmed)
  ) {
    const formattedName = customName.charAt(0).toUpperCase() + customName.slice(1)
    const needsApproval = APPROVAL_ADDON_REGEX.test(normalized) || customPrice >= 500
    return {
      intent: 'ADD_ITEM',
      items: [
        {
          name: formattedName,
          detail: needsApproval ? 'Added mid-repair · Needs approval' : 'Custom repair · Added by voice',
          price: customPrice,
          category: 'part',
          needsApproval,
          stock: false,
        },
      ],
      plate: targetPlate,
      ...universalTargets,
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
    clarificationPrompt: 'Didn’t catch a garage command — say a bike, part, price, or tab name',
    confidence: 'low',
    spokenReply: 'Didn’t catch a garage command — say a bike, part, price, or tab name',
    summary: `“${trimmed}” · Unrecognized command`,
  }
}

const COMPOUND_SPLIT_REGEX =
  /(?:\s+(?:aur|and|then|phir|fir|tarvata|taruvata|matte)\s+|\s*[;,]\s*)/i

function extractResultTargets(cmd: ParsedVoiceResult): {
  plate?: string
  customer?: string
  model?: string
} {
  const plate =
    'targetPlate' in cmd && cmd.targetPlate
      ? cmd.targetPlate
      : 'plate' in cmd && cmd.plate
        ? cmd.plate
        : undefined
  const customer =
    'targetCustomer' in cmd && cmd.targetCustomer
      ? cmd.targetCustomer
      : 'customerQuery' in cmd && cmd.customerQuery
        ? cmd.customerQuery
        : undefined
  const model =
    'targetModel' in cmd && cmd.targetModel
      ? cmd.targetModel
      : 'modelQuery' in cmd && cmd.modelQuery
        ? cmd.modelQuery
        : undefined
  return { plate, customer, model }
}

/**
 * Splits compound multi-intent Hinglish/English/Telugu/Kannada utterances into sequential actions
 * while keeping multi-part lists ("engine oil aur brake pad add karo") intact as a single command.
 */
export function parseVoiceCommands(
  rawText: string,
  activePlateOrOptions?: string | ParseVoiceOptions,
  optionsMaybe: number | ParseVoiceOptions = 350,
): ParsedVoiceResult[] {
  const activePlate =
    typeof activePlateOrOptions === 'string' ? activePlateOrOptions : undefined
  const resolvedOptions: number | ParseVoiceOptions =
    typeof activePlateOrOptions === 'object' && activePlateOrOptions !== null
      ? activePlateOrOptions
      : optionsMaybe

  const cleaned = stripTrailingSubmitNoise(rawText)
  if (!cleaned) {
    return [parseVoiceCommand(rawText, activePlate, resolvedOptions)]
  }

  const rawClauses = cleaned
    .split(COMPOUND_SPLIT_REGEX)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)

  if (rawClauses.length < 2) {
    return [parseVoiceCommand(cleaned, activePlate, resolvedOptions)]
  }

  let carriedPlate = activePlate
  let carriedCustomer: string | undefined
  let carriedModel: string | undefined
  const clauseResults: ParsedVoiceResult[] = []

  for (const clause of rawClauses) {
    const parsed = parseVoiceCommand(clause, carriedPlate, resolvedOptions)
    if (parsed.intent === 'UNCERTAIN_INPUT') {
      return [parseVoiceCommand(cleaned, activePlate, resolvedOptions)]
    }

    const targets = extractResultTargets(parsed)
    const enriched: ParsedVoiceResult = { ...parsed }
    if (!targets.plate && carriedPlate && 'plate' in enriched) {
      ;(enriched as { plate?: string }).plate = carriedPlate
    }
    if (!targets.plate && carriedPlate && 'targetPlate' in enriched) {
      ;(enriched as { targetPlate?: string }).targetPlate = carriedPlate
    }
    if (!targets.customer && carriedCustomer && 'targetCustomer' in enriched) {
      ;(enriched as { targetCustomer?: string }).targetCustomer = carriedCustomer
    }
    if (!targets.model && carriedModel && 'targetModel' in enriched) {
      ;(enriched as { targetModel?: string }).targetModel = carriedModel
    }

    if (targets.plate) carriedPlate = targets.plate
    if (targets.customer) carriedCustomer = targets.customer
    if (targets.model) carriedModel = targets.model

    clauseResults.push(enriched)
  }

  // Keep part lists ("engine oil aur brake pad add karo") as a single ADD_ITEM / ORDER_PARTS command
  const firstIntent = clauseResults[0].intent
  const firstTargetPlate = extractResultTargets(clauseResults[0]).plate
  const sameAddList =
    (firstIntent === 'ADD_ITEM' || firstIntent === 'ORDER_PARTS') &&
    clauseResults.every(
      (c) =>
        c.intent === firstIntent &&
        extractResultTargets(c).plate === firstTargetPlate,
    )
  if (sameAddList) {
    return [parseVoiceCommand(cleaned, activePlate, resolvedOptions)]
  }

  // Keep "Splendor ki oil marchi chain tight cheyyi, labour 300 pettu" as one unified ADD_ITEM
  if (
    clauseResults.length === 2 &&
    clauseResults[0].intent === 'ADD_ITEM' &&
    clauseResults[1].intent === 'UPDATE_PRICE' &&
    clauseResults[1].oldPrice === undefined &&
    clauseResults[1].targetHint === 'labour'
  ) {
    return [parseVoiceCommand(cleaned, activePlate, resolvedOptions)]
  }

  return clauseResults
}
