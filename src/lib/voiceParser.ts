import {
  detectVehicleModel,
  extractSpokenPrice,
  findCatalogParts,
  maskNonPriceTokens,
  normalizeHinglishNumbers,
  type PartCategory,
} from '@/lib/partsCatalog'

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
      clarificationPrompt: string
      confidence: 'low'
      spokenReply: string
      summary: string
    }

const NOISE_MARKER_REGEX =
  /\b(?:uh+|um+|hmm+|khrr+|shhh+|noisy|noise|garbled|unclear|shayad|maybe|pata nahi)\b/i

const APPROVAL_ADDON_REGEX =
  /\b(?:jal gaya|add-?on|addon|extra|kharab|mid-?repair|needs? approval|approval|toot gaya|broken)\b/i

const ORDER_PARTS_REGEX =
  /\b(?:shop se mangwa\w*|mangwa\w*|order from shop|parts runner|out of stock|dukhan se|dukaan se|shop nunchi|market se|order karo)\b/i

const RECALL_HISTORY_REGEX =
  /\b(?:pichli baar|pichla|last time|history|memory|oil kab|mundu em|record|purana|previous|kab badla|kab hua)\b/i

const REMOVE_ITEM_REGEX =
  /\b(?:hata do|hatado|hatao|remove|nikal do|nikaldo|nikalo|cancel|delete|teeseyi|theesey|drop)\b/i

const CREATE_CUE_REGEX =
  /\b(?:naya card|new card|new job|create|banao|bana do|entry karo|open bay)\b/i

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
    .replace(/\b(?:uh+|um+|hmm+|khrr+|shhh+|maybe|shayad|rupees|rupaye|rs\.?|add karo|add|lagao|daalo|remove|hata do|nikal do|please|bhai)\b/gi, ' ')
    .replace(/₹|\d+/g, ' ')
    .replace(/[.?…!]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseVoiceCommand(
  rawText: string,
  activePlate?: string,
): ParsedVoiceResult {
  const trimmed = rawText.trim()
  if (!trimmed || trimmed.length < 3) {
    return {
      intent: 'UNCERTAIN_INPUT',
      rawText: trimmed,
      suggestedName: 'Unclear voice note',
      suggestedPrice: 50,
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
  const matchedParts = findCatalogParts(trimmed)
  const vehicle = detectVehicleModel(trimmed)

  // 1. Noisy / uncertain input check (explicit hesitation/noise markers without a clear create/recall/workflow command)
  if (
    NOISE_MARKER_REGEX.test(trimmed) &&
    !CREATE_CUE_REGEX.test(normalized) &&
    !RECALL_HISTORY_REGEX.test(normalized)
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
      clarificationPrompt: `Unusual amount detected (${absurdValue > 15000 ? `₹${absurdValue.toLocaleString('en-IN')}` : 'check price'}) — "${trimmed}"`,
      confidence: 'low',
      spokenReply: 'Price bahut zyada ya unclear lag raha hai — dobara confirm karo?',
      summary: `${label} · Confirm Price?`,
    }
  }

  // 2. Workflow actions (Mark Paid / Approve Estimate / Send Estimate)
  if (/\b(?:mark paid|payment done|paise mil gaye|paid ho gaya|upi done|bill paid|payment received|paisa aaya)\b/i.test(normalized)) {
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
    /\b(?:approve|approved|customer approved|ok kar diya|haan bol diya|manzoor)\b/i.test(normalized) &&
    !/\b(?:needs?\s+approval|approval\s+chahiye)\b/i.test(normalized) &&
    matchedParts.length === 0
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

  if (/\b(?:send estimate|customer ko bhejo|whatsapp bhejo|estimate bhejo|whatsapp estimate|estimate send)\b/i.test(normalized)) {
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

  // 4. Inline Price Correction (e.g. "350 nahi 450", "400 nai 450 labour karo", "not 350, 450", "450 instead of 350", "fix 350 to 450", "450 cheyyi")
  const twoNumberFixMatch = normalized.match(
    /\b(\d{2,4})\s*(?:nahi|nai|nahin|na|ko|se|to|->|→)\s*(?:[a-z]+\s+){0,3}(\d{2,4})\b/i,
  )
  const notOldNewMatch = normalized.match(
    /\b(?:not|no)\s+(\d{2,4})[,\s]+(?:make\s+it\s+|change\s+to\s+|it'?s\s+)?(\d{2,4})\b/i,
  )
  const insteadOfMatch = normalized.match(
    /\b(\d{2,4})\s+instead\s+of\s+(\d{2,4})\b/i,
  )
  const insteadPrefixMatch = normalized.match(
    /\binstead\s+of\s+(\d{2,4})[,\s]+(?:make\s+it\s+|put\s+)?(\d{2,4})\b/i,
  )
  const singleTargetFixMatch = normalized.match(
    /\b(?:labour|labor|oil|pad|shoe|clutch|plug|filter|service|price|rate|amount)\s*(?:ko|ka|to|for|price)?\s*(\d{2,4})\s*(?:karo|kardo|kar do|cheyyi|lagao|fix|update|set)?\b/i,
  )
  const cheyyiFixMatch = normalized.match(/\b(\d{2,4})\s*(?:karo|kardo|kar do|cheyyi)\b/i)

  if (
    twoNumberFixMatch ||
    notOldNewMatch ||
    insteadOfMatch ||
    insteadPrefixMatch ||
    (/\b(?:nahi|nai|nahin|fix|update|change|karo|kardo|cheyyi|instead)\b/i.test(normalized) &&
      !/\b(?:add|jal gaya|kharab|extra|lagao|daalo|naya)\b/i.test(normalized) &&
      (singleTargetFixMatch || cheyyiFixMatch) &&
      !CREATE_CUE_REGEX.test(normalized) &&
      !fullPlate)
  ) {
    const oldPrice = twoNumberFixMatch
      ? Number.parseInt(twoNumberFixMatch[1], 10)
      : notOldNewMatch
        ? Number.parseInt(notOldNewMatch[1], 10)
        : insteadOfMatch
          ? Number.parseInt(insteadOfMatch[2], 10)
          : insteadPrefixMatch
            ? Number.parseInt(insteadPrefixMatch[1], 10)
            : undefined
    const newPrice = twoNumberFixMatch
      ? Number.parseInt(twoNumberFixMatch[2], 10)
      : notOldNewMatch
        ? Number.parseInt(notOldNewMatch[2], 10)
        : insteadOfMatch
          ? Number.parseInt(insteadOfMatch[1], 10)
          : insteadPrefixMatch
            ? Number.parseInt(insteadPrefixMatch[2], 10)
            : Number.parseInt((singleTargetFixMatch?.[1] ?? cheyyiFixMatch?.[1]) as string, 10)
    const targetHint =
      matchedParts[0]?.part.name ??
      (/\b(?:labour|labor)\b/i.test(normalized) ? 'labour' : undefined)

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

  // 5. Remove Item
  if (REMOVE_ITEM_REGEX.test(normalized)) {
    const targetName = matchedParts[0]?.part.name ?? cleanCustomName(trimmed)
    return {
      intent: 'REMOVE_ITEM',
      targetName: targetName || 'item',
      plate: targetPlate,
      confidence: targetName ? 'high' : 'medium',
      spokenReply: `${targetName || 'Item'} job card se hata diya.`,
      summary: `Removed ${targetName || 'item'}${targetPlate ? ` · ${targetPlate}` : ''}`,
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
            const needsApproval =
              APPROVAL_ADDON_REGEX.test(normalized) ||
              (m.part.category === 'part' && m.price >= 500)
            const stock =
              ORDER_PARTS_REGEX.test(normalized) || Boolean(m.part.commonStockOrder)
            return {
              name: m.part.name,
              detail: m.part.detail,
              price: m.price,
              category: m.part.category,
              needsApproval,
              stock: m.part.category === 'part' ? stock : false,
            }
          })
        : [
            {
              name: 'General Service Labour',
              detail: 'Created by voice command',
              price: extractSpokenPrice(trimmed) ?? 350,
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
      const needsApproval =
        isExplicitAddon || (m.part.category === 'part' && m.price >= 500)
      const stock =
        m.part.category === 'part' &&
        (isOrderRequested || Boolean(m.part.commonStockOrder))
      return {
        name: m.part.name,
        detail: needsApproval ? 'Added mid-repair · Needs approval' : m.part.detail,
        price: m.price,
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

  // Fallback custom add if user explicitly says "add ..." with a numeric price
  const customPrice = extractSpokenPrice(trimmed)
  const customName = cleanCustomName(trimmed)
  if (
    /\b(?:add|lagao|daalo|jodo|extra)\b/i.test(normalized) &&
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
    clarificationPrompt: `Voice note: “${trimmed}”`,
    confidence: 'low',
    spokenReply: 'Awaz clear nahi aayi — price ya part dobara bolo?',
    summary: `“${trimmed}” · Confirm Price?`,
  }
}
