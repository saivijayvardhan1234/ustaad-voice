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

const VALID_TABS = new Set(['floor', 'parts', 'log', 'memory', 'admin'])
const VALID_COLORS = new Set(['orange', 'blue', 'green'])
const VALID_WORKFLOW_ACTIONS = new Set(['SEND_ESTIMATE', 'APPROVE_ESTIMATE', 'MARK_PAID'])
const VALID_UI_ACTIONS = new Set([
  'NEXT_BAY',
  'PREV_BAY',
  'OPEN_PAY',
  'CLOSE_MODAL',
  'OPEN_LIVE_CUSTOMER',
  'OPEN_HELP',
  'PRINT_RECEIPT',
  'EXPORT_KHATA',
])
const VALID_STOCK_OPS = new Set(['ADD_PART', 'UPDATE_PRICE', 'UPDATE_QTY', 'SET_STATUS', 'FILTER'])
const VALID_ADMIN_OPS = new Set([
  'SET_UPI',
  'SET_SHOP_NAME',
  'SET_DEFAULT_LABOUR',
  'SET_MECH_NAME',
  'SET_WHATSAPP',
])
const VALID_RUNNER_OPS = new Set(['READ_LIST', 'MARK_ALL_ORDERED', 'COPY_ORDER'])
const VALID_MEMORY_OPS = new Set([
  'FILTER',
  'SEARCH',
  'EXPAND_RECORD',
  'COLLAPSE_RECORD',
  'RESET_DEMO',
])
const VALID_MEMORY_FILTERS = new Set([
  'All Records',
  'Active Bays',
  'Paid Bills',
  'Past Service History',
])
const VALID_ROW_OPS = new Set(['CONFIRM', 'REJECT'])
const VALID_DOCK_OPS = new Set(['SET_LANGUAGE', 'SET_VOICE_MODE', 'SET_TTS'])
const VALID_LANGUAGES = new Set(['Auto', 'Hindi', 'Telugu', 'English'])
const VALID_VOICE_MODES = new Set(['wake', 'direct'])
const VALID_SUMMARY_SCOPES = new Set(['ACTIVE_BILL', 'DAILY_KHATA'])

function isNonEmptyStr(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isFiniteNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function sanitizeLineItems(rawItems: unknown): Array<{
  name: string
  detail: string
  price: number
  category: 'part' | 'labour'
  needsApproval: boolean
  stock: boolean
}> | null {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return null
  const out: Array<{
    name: string
    detail: string
    price: number
    category: 'part' | 'labour'
    needsApproval: boolean
    stock: boolean
  }> = []
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') return null
    const row = item as Record<string, unknown>
    if (!isNonEmptyStr(row.name) || !isFiniteNum(row.price) || row.price < 0) {
      return null
    }
    out.push({
      name: row.name.trim(),
      detail: isNonEmptyStr(row.detail) ? row.detail.trim() : 'Added by Hybrid AI',
      price: Math.round(row.price),
      category: row.category === 'labour' ? 'labour' : 'part',
      needsApproval: typeof row.needsApproval === 'boolean' ? row.needsApproval : false,
      stock: typeof row.stock === 'boolean' ? row.stock : false,
    })
  }
  return out
}

function sanitizeCloudResult(raw: unknown): ParsedVoiceResult | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.intent !== 'string' || !VALID_CLOUD_INTENTS.has(obj.intent)) {
    return null
  }
  const conf = obj.confidence === 'high' || obj.confidence === 'medium' ? obj.confidence : 'medium'
  const spokenReply = isNonEmptyStr(obj.spokenReply)
    ? obj.spokenReply.trim()
    : 'Command processed by Hybrid AI.'
  const summary = isNonEmptyStr(obj.summary) ? obj.summary.trim() : spokenReply
  const base = { ...obj, confidence: conf, spokenReply, summary }

  switch (obj.intent) {
    case 'NAVIGATE_TAB':
      return typeof obj.tab === 'string' && VALID_TABS.has(obj.tab)
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'SELECT_BAY': {
      const hasSelector =
        obj.selectLast === true ||
        isFiniteNum(obj.ordinal) ||
        isFiniteNum(obj.bayIndex) ||
        isNonEmptyStr(obj.plate) ||
        isNonEmptyStr(obj.targetPlate) ||
        isNonEmptyStr(obj.modelQuery) ||
        isNonEmptyStr(obj.targetModel) ||
        isNonEmptyStr(obj.customerQuery) ||
        isNonEmptyStr(obj.targetCustomer)
      if (!hasSelector) return null
      return {
        ...base,
        showHistory: typeof obj.showHistory === 'boolean' ? obj.showHistory : false,
      } as unknown as ParsedVoiceResult
    }

    case 'SET_CUSTOMER_PHONE':
      return isNonEmptyStr(obj.phone) ? (base as unknown as ParsedVoiceResult) : null

    case 'SET_CUSTOMER_NAME':
      return isNonEmptyStr(obj.customerName) ? (base as unknown as ParsedVoiceResult) : null

    case 'SET_DEADLINE':
      return isNonEmptyStr(obj.deadline) ? (base as unknown as ParsedVoiceResult) : null

    case 'CREATE_JOB_CARD': {
      const items = sanitizeLineItems(obj.items)
      if (!isNonEmptyStr(obj.plate) || !isNonEmptyStr(obj.vehicleModel) || !items) {
        return null
      }
      return {
        ...base,
        plate: obj.plate.trim(),
        vehicleModel: obj.vehicleModel.trim(),
        color:
          typeof obj.color === 'string' && VALID_COLORS.has(obj.color) ? obj.color : 'orange',
        items,
      } as unknown as ParsedVoiceResult
    }

    case 'ADD_ITEM': {
      const items = sanitizeLineItems(obj.items)
      return items ? ({ ...base, items } as unknown as ParsedVoiceResult) : null
    }

    case 'ORDER_PARTS': {
      const parts = sanitizeLineItems(obj.parts)
      return parts ? ({ ...base, parts } as unknown as ParsedVoiceResult) : null
    }

    case 'UPDATE_PRICE':
      return isFiniteNum(obj.newPrice) && obj.newPrice >= 0
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'REMOVE_ITEM':
      return isNonEmptyStr(obj.targetName) ? (base as unknown as ParsedVoiceResult) : null

    case 'WORKFLOW_ACTION':
      return typeof obj.action === 'string' && VALID_WORKFLOW_ACTIONS.has(obj.action)
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'VOICE_UI_ACTION':
      return typeof obj.uiAction === 'string' && VALID_UI_ACTIONS.has(obj.uiAction)
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'STOCK_ACTION': {
      if (typeof obj.stockOp !== 'string' || !VALID_STOCK_OPS.has(obj.stockOp)) return null
      if (obj.stockOp === 'ADD_PART' && !isNonEmptyStr(obj.partName)) return null
      if (obj.stockOp === 'UPDATE_PRICE' && !isFiniteNum(obj.price)) return null
      if (obj.stockOp === 'UPDATE_QTY' && !isFiniteNum(obj.qty)) return null
      if (obj.stockOp === 'SET_STATUS' && typeof obj.inStock !== 'boolean') return null
      return base as unknown as ParsedVoiceResult
    }

    case 'ADMIN_ACTION': {
      if (typeof obj.adminOp !== 'string' || !VALID_ADMIN_OPS.has(obj.adminOp)) return null
      if (obj.adminOp === 'SET_UPI' && !isNonEmptyStr(obj.upiId)) return null
      if (obj.adminOp === 'SET_SHOP_NAME' && !isNonEmptyStr(obj.shopName)) return null
      if (obj.adminOp === 'SET_DEFAULT_LABOUR' && !isFiniteNum(obj.defaultLabourRate)) return null
      if (obj.adminOp === 'SET_MECH_NAME' && !isNonEmptyStr(obj.mechName)) return null
      if (obj.adminOp === 'SET_WHATSAPP' && !isNonEmptyStr(obj.whatsapp)) return null
      return base as unknown as ParsedVoiceResult
    }

    case 'RUNNER_ACTION':
      return typeof obj.runnerOp === 'string' && VALID_RUNNER_OPS.has(obj.runnerOp)
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'MEMORY_ACTION': {
      if (typeof obj.memoryOp !== 'string' || !VALID_MEMORY_OPS.has(obj.memoryOp)) return null
      if (
        obj.memoryOp === 'FILTER' &&
        (typeof obj.filter !== 'string' || !VALID_MEMORY_FILTERS.has(obj.filter))
      ) {
        return null
      }
      return base as unknown as ParsedVoiceResult
    }

    case 'CONFIRM_ROW_ACTION':
      return typeof obj.rowOp === 'string' && VALID_ROW_OPS.has(obj.rowOp)
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'VOICE_DOCK_ACTION': {
      if (typeof obj.dockOp !== 'string' || !VALID_DOCK_OPS.has(obj.dockOp)) return null
      if (
        obj.dockOp === 'SET_LANGUAGE' &&
        (typeof obj.language !== 'string' || !VALID_LANGUAGES.has(obj.language))
      ) {
        return null
      }
      if (
        obj.dockOp === 'SET_VOICE_MODE' &&
        (typeof obj.voiceMode !== 'string' || !VALID_VOICE_MODES.has(obj.voiceMode))
      ) {
        return null
      }
      if (obj.dockOp === 'SET_TTS' && typeof obj.ttsEnabled !== 'boolean') return null
      return base as unknown as ParsedVoiceResult
    }

    case 'READ_SUMMARY':
      return typeof obj.scope === 'string' && VALID_SUMMARY_SCOPES.has(obj.scope)
        ? (base as unknown as ParsedVoiceResult)
        : null

    case 'RECALL_HISTORY':
    case 'UNDO_LAST':
      return base as unknown as ParsedVoiceResult

    default:
      return null
  }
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
