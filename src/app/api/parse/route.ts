import { NextResponse } from 'next/server'
import {
  parseVoiceCommand,
  parseVoiceCommands,
  type ParseVoiceOptions,
  type ParsedVoiceResult,
} from '@/lib/voiceParser'
import type { LiveStockPartEntry } from '@/lib/partsCatalog'

export const dynamic = 'force-dynamic'

const VALID_CLOUD_INTENTS = new Set([
  'NAVIGATE_TAB',
  'SELECT_BAY',
  'SET_CUSTOMER_PHONE',
  'SET_CUSTOMER_NAME',
  'SET_DEADLINE',
  'CREATE_JOB_CARD',
  'RECALL_HISTORY',
  'UPDATE_PRICE',
  'REMOVE_ITEM',
  'ADD_ITEM',
  'ORDER_PARTS',
  'WORKFLOW_ACTION',
  'UNDO_LAST',
  'VOICE_UI_ACTION',
  'READ_SUMMARY',
  'STOCK_ACTION',
  'ADMIN_ACTION',
  'RUNNER_ACTION',
  'MEMORY_ACTION',
  'CONFIRM_ROW_ACTION',
  'VOICE_DOCK_ACTION',
])

function sanitizeCloudResult(raw: unknown): ParsedVoiceResult | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.intent !== 'string' || !VALID_CLOUD_INTENTS.has(obj.intent)) {
    return null
  }
  const conf = obj.confidence === 'high' || obj.confidence === 'medium' ? obj.confidence : 'medium'
  const spokenReply =
    typeof obj.spokenReply === 'string' && obj.spokenReply.trim()
      ? obj.spokenReply.trim()
      : 'Command processed by Hybrid AI.'
  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim()
      : spokenReply
  return {
    ...(obj as Record<string, unknown>),
    confidence: conf,
    spokenReply,
    summary,
  } as unknown as ParsedVoiceResult
}

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim())
  return NextResponse.json({
    configured,
    mode: configured ? 'hybrid' : 'local',
  })
}

export async function POST(request: Request) {
  let text = ''
  let activePlate: string | undefined
  let currentView = 'floor'
  const options: ParseVoiceOptions = {}

  try {
    const body = (await request.json()) as {
      text?: unknown
      activePlate?: unknown
      defaultLabourRate?: unknown
      defaultRtoPrefix?: unknown
      liveStock?: unknown
      activePlates?: unknown
      activeItemNames?: unknown
      activeCustomerNames?: unknown
      currentView?: unknown
    }
    text = typeof body.text === 'string' ? body.text.trim() : ''
    activePlate = typeof body.activePlate === 'string' ? body.activePlate : undefined
    currentView = typeof body.currentView === 'string' ? body.currentView : 'floor'
    if (typeof body.defaultLabourRate === 'number' && Number.isFinite(body.defaultLabourRate)) {
      options.defaultLabourRate = body.defaultLabourRate
    }
    if (typeof body.defaultRtoPrefix === 'string' && body.defaultRtoPrefix.trim()) {
      options.defaultRtoPrefix = body.defaultRtoPrefix.trim()
    }
    if (Array.isArray(body.liveStock)) {
      options.liveStock = body.liveStock as LiveStockPartEntry[]
    }
    if (Array.isArray(body.activePlates)) {
      options.activePlates = body.activePlates.filter((x): x is string => typeof x === 'string')
    }
    if (Array.isArray(body.activeItemNames)) {
      options.activeItemNames = body.activeItemNames.filter((x): x is string => typeof x === 'string')
    }
    if (Array.isArray(body.activeCustomerNames)) {
      options.activeCustomerNames = body.activeCustomerNames.filter(
        (x): x is string => typeof x === 'string',
      )
    }
  } catch {
    return NextResponse.json(
      {
        mode: 'local',
        keyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        message: 'Invalid JSON payload — running Zero-Key Local Voice Engine',
      },
      { status: 200 },
    )
  }

  const localCommands = text ? parseVoiceCommands(text, activePlate, options) : []
  const localParsed = localCommands[0] ?? (text ? parseVoiceCommand(text, activePlate, options) : null)

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    return NextResponse.json({
      mode: 'local',
      keyConfigured: false,
      message: 'GEMINI_API_KEY not set — running Zero-Key Local Voice Engine',
      commands: localCommands,
      parsed: localParsed,
    })
  }

  if (!text) {
    return NextResponse.json({
      mode: 'hybrid',
      keyConfigured: true,
      message: 'No text provided',
      commands: [],
      parsed: null,
    })
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`
    const prompt = [
      'You are an NLU parser for UstaadVoice, a hands-free garage console for Indian two-wheeler/auto mechanics (Hinglish, Hindi, Telugu, Kannada, English).',
      `Context: activePlate=${activePlate ?? 'none'}, currentView=${currentView}, defaultLabourRate=${options.defaultLabourRate ?? 350}, defaultRtoPrefix=${options.defaultRtoPrefix ?? 'TS 09'}, openPlates=[${(options.activePlates ?? []).join(', ')}], activeCustomers=[${(options.activeCustomerNames ?? []).join(', ')}], activeItems=[${(options.activeItemNames ?? []).join(', ')}].`,
      `Utterance: "${text}".`,
      'Return JSON representing a ParsedVoiceResult (or { "commands": [...] } for multiple actions) using ONLY intents:',
      'CREATE_JOB_CARD (plate, vehicleModel, color: "orange"|"blue"|"green", items: [{ name, detail, price, category: "part"|"labour", needsApproval, stock }]),',
      'ADD_ITEM (items, targetPlate?, targetCustomer?, targetModel?),',
      'UPDATE_PRICE (newPrice, oldPrice?, targetHint?, targetPlate?, targetCustomer?, targetModel?),',
      'REMOVE_ITEM (targetName, targetPlate?, targetCustomer?, targetModel?),',
      'ORDER_PARTS (parts, targetPlate?, targetCustomer?, targetModel?),',
      'SET_CUSTOMER_NAME (customerName, targetPlate?, targetCustomer?, targetModel?),',
      'SET_CUSTOMER_PHONE (phone, targetPlate?, targetCustomer?, targetModel?),',
      'SET_DEADLINE (deadline, targetPlate?, targetCustomer?, targetModel?),',
      'NAVIGATE_TAB (tab: "floor"|"parts"|"log"|"memory"|"admin"),',
      'SELECT_BAY (ordinal?, bayIndex?, selectLast?, plate?, modelQuery?, customerQuery?, showHistory: boolean),',
      'VOICE_UI_ACTION (uiAction: "NEXT_BAY"|"PREV_BAY"|"OPEN_PAY"|"CLOSE_MODAL"|"OPEN_LIVE_CUSTOMER"|"OPEN_HELP"|"PRINT_RECEIPT"|"EXPORT_KHATA"),',
      'WORKFLOW_ACTION (action: "SEND_ESTIMATE"|"APPROVE_ESTIMATE"|"MARK_PAID", plate?, targetCustomer?, targetModel?),',
      'RECALL_HISTORY (plateQuery?, targetCustomer?, targetModel?),',
      'STOCK_ACTION (stockOp: "ADD_PART"|"UPDATE_PRICE"|"UPDATE_QTY"|"SET_STATUS"|"FILTER", partName?, price?, qty?, inStock?, filterQuery?),',
      'ADMIN_ACTION (adminOp: "SET_UPI"|"SET_SHOP_NAME"|"SET_DEFAULT_LABOUR"|"SET_MECH_NAME"|"SET_WHATSAPP", upiId?, shopName?, defaultLabourRate?, mechName?, whatsapp?),',
      'RUNNER_ACTION (runnerOp: "READ_LIST"|"MARK_ALL_ORDERED"|"COPY_ORDER"),',
      'MEMORY_ACTION (memoryOp: "FILTER"|"SEARCH"|"EXPAND_RECORD"|"COLLAPSE_RECORD"|"RESET_DEMO", query?, filter?: "All Records"|"Active Bays"|"Paid Bills"|"Past Service History"),',
      'CONFIRM_ROW_ACTION (rowOp: "CONFIRM"|"REJECT"),',
      'VOICE_DOCK_ACTION (dockOp: "SET_LANGUAGE"|"SET_VOICE_MODE"|"SET_TTS", language?: "Auto"|"Hindi"|"Telugu"|"English", voiceMode?: "wake"|"direct", ttsEnabled?: boolean),',
      'UNDO_LAST, READ_SUMMARY (scope: "ACTIVE_BILL"|"DAILY_KHATA").',
      'Include confidence ("high"|"medium"), summary (short label), spokenReply (short Hinglish reply).',
    ].join(' ')

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
          maxOutputTokens: 512,
        },
      }),
      signal: AbortSignal.timeout(4500),
    })

    if (!response.ok) {
      return NextResponse.json({
        mode: 'local',
        keyConfigured: true,
        fallbackReason: `Gemini HTTP ${response.status}`,
        commands: localCommands,
        parsed: localParsed,
      })
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> }
      }>
    }
    const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text
    let cloudHint: unknown = null
    if (rawJson) {
      try {
        cloudHint = JSON.parse(rawJson)
      } catch {
        cloudHint = null
      }
    }

    const cloudListRaw =
      cloudHint && typeof cloudHint === 'object' && Array.isArray((cloudHint as { commands?: unknown[] }).commands)
        ? (cloudHint as { commands: unknown[] }).commands
        : [cloudHint]
    const validCloudCommands = cloudListRaw
      .map(sanitizeCloudResult)
      .filter((c): c is ParsedVoiceResult => c !== null)

    const resolvedCommands = validCloudCommands.length > 0 ? validCloudCommands : localCommands

    return NextResponse.json({
      mode: 'hybrid',
      keyConfigured: true,
      cloudHint,
      commands: resolvedCommands,
      parsed: resolvedCommands[0] ?? localParsed,
    })
  } catch {
    return NextResponse.json({
      mode: 'local',
      keyConfigured: true,
      fallbackReason: 'Cloud timeout/network fallback',
      commands: localCommands,
      parsed: localParsed,
    })
  }
}
