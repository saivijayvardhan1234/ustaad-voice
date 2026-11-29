'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bike, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, Clock3, Copy, ExternalLink, History, MessageCircle, Mic, Package, Phone, Plus, Radio, RotateCcw, Send, Settings, ShoppingBag, Sparkles, Trash2, Volume2, VolumeX, Wrench, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { parseVoiceCommand } from '@/lib/voiceParser'
import { PARTS_CATALOG, type LiveStockPartEntry } from '@/lib/partsCatalog'
import { useVoiceIO, VOICE_LANGUAGE_LOCALE, type VoiceLanguage } from '@/hooks/useVoiceIO'

type LineItem = { name: string; detail: string; price: number; category?: 'part' | 'labour'; status?: 'approval' | 'confirm'; stock?: boolean; ordered?: boolean }
type Job = { plate: string; model: string; customer: string; customerPhone?: string; deadline?: string; initials: string; status: 'Pending Approval' | 'Draft' | 'Approved'; items: LineItem[]; km: string; color: string; visit: string; paid?: boolean; paidAt?: string }
type LogEntry = { time: string; title: string; text: string }
type MemoryFilter = 'All Records' | 'Active Bays' | 'Paid Bills' | 'Past Service History'
type ShopSettings = { upiId: string; shopName: string; mechName: string; whatsapp: string; defaultLabourRate: number }
type StockItem = { partId: string; name: string; qty: number; price: number; compatibleModels: string[]; inStock: boolean; aliases?: string[]; isCustom?: boolean }
type WhatsappShareModal = { plate: string; customer: string; model: string; bill: number; message: string; phone: string }
type RemoteNotice = { kind: 'CUSTOMER_APPROVED' | 'CUSTOMER_PAID'; plate: string; bill: number; ts: number }
type PendingVoiceConfirm = { kind: 'MARK_PAID' | 'APPROVE_ESTIMATE' | 'REMOVE_ITEM'; plate: string; customer: string; model: string; bill: number; targetName?: string; summary: string }

const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  upiId: 'balajiworks@upi',
  shopName: 'Balaji Two-Wheeler Works',
  mechName: 'Ustaad',
  whatsapp: '',
  defaultLabourRate: 350,
}

const STORAGE_KEYS = {
  jobs: 'ustaadvoice:jobs:v1',
  activity: 'ustaadvoice:activity:v1',
  selected: 'ustaadvoice:selected:v1',
  settings: 'ustaadvoice:settings:v1',
  stock: 'ustaadvoice:stock:v1',
  notice: 'ustaadvoice:notice:v1',
} as const

// Compatible models per catalog part ID (for Stock & Bike-Compatibility panel)
const COMPAT_MODELS: Record<string, string[]> = {
  'engine-oil': ['Pulsar 150', 'Apache RTR 160', 'Splendor Plus', 'Activa 6G', 'Jupiter'],
  'front-brake-pad': ['Pulsar 150', 'Pulsar 220F', 'Apache RTR 160', 'Yamaha FZ-S', 'Classic 350'],
  'rear-brake-shoe': ['Activa 6G', 'TVS Jupiter', 'Hero Splendor Plus', 'Access 125'],
  'clutch-plate-kit': ['Pulsar 150', 'Apache RTR 160', 'Classic 350', 'Yamaha FZ-S'],
  'clutch-cable': ['Pulsar 150', 'Apache RTR 160', 'Splendor Plus', 'Honda Shine'],
  'accelerator-cable': ['Pulsar 150', 'Activa 6G', 'Splendor Plus', 'TVS Jupiter'],
  'spark-plug': ['All Two-Wheelers', 'Auto Rickshaw RE'],
  'air-filter': ['Pulsar 150', 'Apache RTR 160', 'Activa 6G', 'Splendor Plus'],
  'chain-sprocket-kit': ['Pulsar 150', 'Apache RTR 160', 'Splendor Plus', 'Yamaha FZ-S'],
  'battery-12v': ['Activa 6G', 'Pulsar 150', 'Apache RTR 160', 'Splendor Plus'],
  'headlight-bulb': ['All Two-Wheelers'],
  'side-indicator': ['Pulsar 150', 'Apache RTR 160', 'Splendor Plus'],
  'electric-horn': ['All Two-Wheelers', 'Auto Rickshaw RE'],
  'engine-coolant': ['Pulsar NS200', 'Apache 200', 'Yamaha R15'],
  'fork-oil-seal': ['Pulsar 150', 'Apache RTR 160', 'Honda Shine', 'Splendor Plus'],
  'steering-cone-set': ['Activa 6G', 'Pulsar 150', 'Splendor Plus', 'TVS Jupiter'],
  'kick-spring': ['Activa 6G', 'Splendor Plus', 'HF Deluxe', 'Access 125'],
  'speedometer-cable': ['Activa 6G', 'Splendor Plus', 'Pulsar 150'],
  'oil-filter': ['Pulsar 150', 'Apache RTR 160', 'Classic 350'],
  'rear-tyre-tube': ['Splendor Plus', 'HF Deluxe', 'Activa 6G', 'Auto Rickshaw RE'],
  'mirror-set': ['All Two-Wheelers'],
  'choke-cable': ['Splendor Plus', 'Activa 6G', 'Pulsar 150'],
  'brake-fluid': ['Pulsar 150', 'Apache RTR 160', 'Classic 350', 'Yamaha FZ-S'],
  'gasket-kit': ['Pulsar 150', 'Splendor Plus', 'Activa 6G', 'Honda Shine'],
  'starter-relay': ['Activa 6G', 'Pulsar 150', 'Apache RTR 160', 'TVS Jupiter'],
  'auto-drive-belt': ['Activa 6G', 'TVS Jupiter', 'Access 125', 'Auto Rickshaw RE'],
  'clutch-roller-set': ['Activa 6G', 'TVS Jupiter', 'Access 125'],
  'rear-shock-absorber': ['Splendor Plus', 'Pulsar 150', 'Activa 6G'],
  'wheel-bearing-set': ['All Two-Wheelers'],
}

function createInitialStock(): StockItem[] {
  return PARTS_CATALOG.filter((p) => p.category === 'part').map((p) => ({
    partId: p.id,
    name: p.name,
    qty: p.commonStockOrder ? 0 : 4,
    price: p.defaultPrice,
    compatibleModels: COMPAT_MODELS[p.id] ?? ['All Two-Wheelers'],
    inStock: !p.commonStockOrder,
  }))
}

const LANGUAGE_CYCLE: VoiceLanguage[] = ['Auto', 'Hindi', 'Telugu', 'English']
const LANGUAGE_LABELS: Record<VoiceLanguage, string> = {
  Auto: 'Auto · Hinglish / Telugu / Hindi',
  Hindi: 'Hindi · हिंदी (hi-IN)',
  Telugu: 'Telugu · తెలుగు (te-IN)',
  English: 'English · India (en-IN)',
}

const initialLog: LogEntry[] = [{ time: '4:32 PM', title: 'Added mid-repair part', text: 'Clutch Plate Kit ₹850 · TS 09 4421' }, { time: '4:18 PM', title: 'Estimate sent to customer', text: 'WhatsApp estimate · Ramesh Yadav' }, { time: '3:56 PM', title: 'Price correction', text: 'Labour 350 → 450 · MH 12 3104' }, { time: '3:22 PM', title: 'Garage memory recalled', text: 'Last oil change · TS 09 4421' }, { time: '2:48 PM', title: 'Unclear price flagged', text: '“maybe 50 rupees?” · KA 01 8820' }]
const serviceHistory: Record<string, { lastOil: string; visits: string[] }> = { 'TS 09 4421': { lastOil: '12 Aug 2024', visits: ['12 Aug 2024 · General service, oil change & chain adjustment', '18 Mar 2024 · Clutch cable inspected'] }, 'KA 01 8820': { lastOil: '04 Jun 2024', visits: ['04 Jun 2024 · Brake service & rattle check', '15 Feb 2024 · Periodic service'] }, 'MH 12 3104': { lastOil: '22 Jul 2024', visits: ['22 Jul 2024 · Air filter replacement', '10 Apr 2024 · Oil change & tune-up'] } }
const seedJobs: Job[] = [
  { plate: 'TS 09 4421', model: 'Bajaj Pulsar 150', customer: 'Ramesh Yadav', customerPhone: '9876543210', deadline: 'Today 5:30 PM', initials: 'RY', status: 'Pending Approval', km: '28,450 km', color: 'orange', visit: '12 Aug 2024', items: [{ name: 'Engine oil · 20W-50', detail: '1.2 L · Motul 5100', price: 650, category: 'part', stock: false }, { name: 'Labour · General service', detail: 'Oil change, chain clean & tune', price: 400, category: 'labour' }, { name: 'Clutch Plate Kit', detail: 'Added during repair · 4:18 PM', price: 850, category: 'part', status: 'approval', stock: true }] },
  { plate: 'KA 01 8820', model: 'Honda Activa 6G', customer: 'Priya Nair', customerPhone: '9845012345', deadline: 'Today 6:00 PM', initials: 'PN', status: 'Draft', km: '12,820 km', color: 'blue', visit: '04 Jun 2024', items: [{ name: 'Brake shoe · rear', detail: 'OEM · 1 set', price: 680, category: 'part', stock: true }, { name: 'Labour · Brake service', detail: 'Clean & adjust rear brake', price: 300, category: 'labour' }, { name: 'Rattle / noise check', detail: 'Voice note: “maybe 50 rupees?”', price: 50, category: 'labour', status: 'confirm' }] },
  { plate: 'MH 12 3104', model: 'TVS Apache RTR 160', customer: 'Imran Shaikh', customerPhone: '9822098765', deadline: 'Today 4:30 PM', initials: 'IS', status: 'Approved', km: '19,120 km', color: 'green', visit: '22 Jul 2024', items: [{ name: 'Air filter', detail: 'TVS genuine · 1 pc', price: 280, category: 'part', stock: true }, { name: 'Labour · Filter change', detail: 'Inspect & replace', price: 400, category: 'labour' }] },
]
const total = (job: Job) => job.items.reduce((sum, item) => sum + item.price, 0)
const money = (n: number) => `₹${n.toLocaleString('en-IN')}`
const paymentLink = (job: Job, amount: number, settings: ShopSettings) =>
  'upi://pay?pa=' +
  encodeURIComponent(settings.upiId.trim() || DEFAULT_SHOP_SETTINGS.upiId) +
  '&pn=' +
  encodeURIComponent(settings.shopName.trim() || DEFAULT_SHOP_SETTINGS.shopName) +
  '&am=' +
  amount.toFixed(2) +
  '&cu=INR&tn=' +
  encodeURIComponent('Service ' + job.plate)

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'WC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function normalizeIndianWhatsApp(rawPhone?: string): string {
  const digits = (rawPhone ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  return digits
}

function buildCustomerLivePath(plate: string): string {
  return `/?customer=${encodeURIComponent(plate)}`
}

function buildWhatsAppMessage(job: Job, bill: number, settings: ShopSettings): string {
  const lines = [
    `*${settings.shopName}*`,
    `Vehicle: ${job.plate} · ${job.model}`,
    `Customer: ${job.customer}`,
    ...(job.deadline ? [`Ready by: ${job.deadline}`] : []),
    ``,
    `*Parts & Labour:*`,
    ...job.items.map((i) => `• ${i.name} · ${money(i.price)}`),
    ``,
    `*Total: ${money(bill)}*`,
    `Pay via UPI: ${settings.upiId}`,
  ]
  if (settings.mechName) lines.push(`Mechanic: ${settings.mechName}`)
  return lines.join('\n')
}

function buildWhatsAppUrl(phone: string, message: string): string {
  const normalizedPhone = normalizeIndianWhatsApp(phone)
  const base = normalizedPhone ? `https://wa.me/${normalizedPhone}` : 'https://wa.me/'
  return `${base}?text=${encodeURIComponent(message)}`
}

function matchItemByHint(itemName: string, hint: string, category?: 'part' | 'labour'): boolean {
  const nameLower = itemName.toLowerCase()
  const hintLower = hint.toLowerCase()
  if (nameLower.includes(hintLower) || hintLower.includes(nameLower)) return true
  if (hintLower === 'labour' || hintLower === 'labor' || hintLower.includes('service')) {
    return category === 'labour' || nameLower.includes('labour') || nameLower.includes('labor') || nameLower.includes('service')
  }
  const tokens = hintLower.split(/\s+/).filter((t) => t.length >= 3)
  return tokens.some((token) => nameLower.includes(token))
}

function withPlateOnce(text: string, plate: string): string {
  const normText = text.replace(/\s+/g, '').toLowerCase()
  const normPlate = plate.replace(/\s+/g, '').toLowerCase()
  if (normText.includes(normPlate)) return text
  return `${text} · ${plate}`
}

function Plate({ value }: { value: string }) { return <span className="plate"><b>IND</b><strong>{value}</strong></span> }
function StatusPill({ status }: { status: Job['status'] }) { return <span className={`status status-${status.toLowerCase().replaceAll(' ', '-')}`}><i />{status}</span> }
function WheelMark({ className = '' }: { className?: string }) { return <svg className={`wheel-mark ${className}`} viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle cx="50" cy="50" r="7" />{Array.from({ length: 16 }, (_, i) => <line key={i} x1="50" y1="7" x2="50" y2="44" transform={`rotate(${i * 22.5} 50 50)`} />)}</svg> }
function QrCode({ value, size = 42 }: { value: string; size?: number }) { return <QRCodeSVG className="qr" value={value} size={size} level="M" marginSize={2} title="UPI payment QR code" /> }
function Gear({ className = '' }: { className?: string }) { return <svg className={`gear-mark ${className}`} viewBox="0 0 100 100" aria-hidden="true"><path d="M42 5h16l3 11a36 36 0 0 1 8 3l9-6 12 12-6 9a36 36 0 0 1 3 8l11 3v16l-11 3a36 36 0 0 1-3 8l6 9-12 12-9-6a36 36 0 0 1-8 3l-3 11H42l-3-11a36 36 0 0 1-8-3l-9 6-12-12 6-9a36 36 0 0 1-3-8L2 58V42l11-3a36 36 0 0 1 3-8l-6-9 12-12 9 6a36 36 0 0 1 8-3z" /><circle cx="50" cy="50" r="18" /></svg> }
function WrenchArt() { return <svg className="wrench-art" viewBox="0 0 100 240" aria-hidden="true"><path d="M62 12a37 37 0 0 0-42 49l-6 7 24 24 8-8a37 37 0 0 0 45-42L69 66 51 48zM39 96l18 18-38 104a13 13 0 0 1-18-18z" /><path d="m17 178 24 9M10 197l24 9" /></svg> }

export default function Page() {
  const [jobs, setJobs] = useState<Job[]>(seedJobs)
  const [selected, setSelected] = useState(0)
  const [view, setView] = useState<'floor' | 'parts' | 'log' | 'memory' | 'admin'>('floor')
  const [memory, setMemory] = useState(false)
  const [dictation, setDictation] = useState('')
  const [toast, setToast] = useState('')
  const [paymentPlate, setPaymentPlate] = useState<string | null>(null)
  const [memoryQuery, setMemoryQuery] = useState('')
  const [memoryFilter, setMemoryFilter] = useState<MemoryFilter>('All Records')
  const [openRecord, setOpenRecord] = useState<string | null>(null)
  const [activity, setActivity] = useState<LogEntry[]>(initialLog)
  const [language, setLanguage] = useState<VoiceLanguage>('Auto')
  const [engineStatus, setEngineStatus] = useState<{ configured: boolean; mode: 'local' | 'hybrid' }>({
    configured: false,
    mode: 'local',
  })
  const [enginePopoverOpen, setEnginePopoverOpen] = useState(false)
  const [storageReady, setStorageReady] = useState(false)
  const [sessionPaidPlates, setSessionPaidPlates] = useState<string[]>([])
  const [shopSettings, setShopSettings] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS)
  const [stockInventory, setStockInventory] = useState<StockItem[]>([])
  const [stockQuery, setStockQuery] = useState('')
  const [newPartOpen, setNewPartOpen] = useState(false)
  const [newPartForm, setNewPartForm] = useState({
    name: '',
    price: '',
    qty: '3',
    compat: 'Pulsar 150, Activa 6G',
    aliases: '',
  })
  const [whatsappShare, setWhatsappShare] = useState<WhatsappShareModal | null>(null)
  const [customerViewPlate, setCustomerViewPlate] = useState<string | null>(null)
  const [pendingVoiceConfirm, setPendingVoiceConfirm] = useState<PendingVoiceConfirm | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const bayAccordionRef = useRef<HTMLDivElement | null>(null)
  const tabUuidRef = useRef<string>('')
  const bcRef = useRef<BroadcastChannel | null>(null)
  const skipNextBroadcastRef = useRef(false)
  const pendingRemoteNoticeRef = useRef<RemoteNotice | null>(null)

  const liveStockEntries = useMemo<LiveStockPartEntry[]>(
    () =>
      stockInventory.map((s) => ({
        id: s.partId,
        name: s.name,
        price: s.price,
        inStock: s.inStock && s.qty > 0,
        aliases: s.aliases,
        isCustom: s.isCustom,
      })),
    [stockInventory],
  )

  // Workshop Floor shows unpaid bikes + bikes paid during this browser session (cleared on refresh)
  const floorJobs = useMemo(
    () => jobs.filter((j) => !j.paid || sessionPaidPlates.includes(j.plate)),
    [jobs, sessionPaidPlates],
  )
  const unpaidJobs = useMemo(() => jobs.filter((j) => !j.paid), [jobs])
  const partsBayIndex = floorJobs.length
  const activeJobIndex = Math.min(selected, Math.max(0, floorJobs.length - 1))
  const job = floorJobs[activeJobIndex]
  const paymentJob = useMemo(
    () => (paymentPlate ? jobs.find((j) => j.plate === paymentPlate) ?? null : null),
    [jobs, paymentPlate],
  )
  const paymentBill = paymentJob ? total(paymentJob) : 0

  const updateJobByPlate = useCallback((plate: string, fn: (j: Job) => Job) => {
    setJobs((prev) => prev.map((j) => (j.plate === plate ? fn(j) : j)))
  }, [])

  const findActiveJob = useCallback(
    (plateQuery?: string): { job: Job; activeIdx: number } | null => {
      if (plateQuery) {
        const clean = plateQuery.replace(/\s+/g, '').toLowerCase()
        const idx = floorJobs.findIndex((j) =>
          j.plate.replace(/\s+/g, '').toLowerCase().includes(clean),
        )
          if (idx >= 0) return { job: floorJobs[idx], activeIdx: idx }
        }
      if (job) return { job, activeIdx: activeJobIndex }
        return null
      },
        [activeJobIndex, floorJobs, job],
  )

  const addActivity = useCallback((title: string, text: string) => {
    setActivity((prev) => [
      {
        time: new Date().toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        }),
        title,
        text,
      },
      ...prev,
    ])
  }, [])

  const feedback = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3200)
  }, [])

  // Load persisted localStorage state & ?customer= query asynchronously after mount (SSR-safe & ESLint clean)
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      try {
        const customerParam = new URLSearchParams(window.location.search).get('customer')
        if (customerParam && customerParam.trim()) {
          setCustomerViewPlate(customerParam.trim())
        }
        const savedJobs = window.localStorage.getItem(STORAGE_KEYS.jobs)
        if (savedJobs) {
          const parsed = JSON.parse(savedJobs) as unknown
          if (Array.isArray(parsed) && parsed.length > 0) {
            setJobs(parsed as Job[])
          }
        }
        const savedActivity = window.localStorage.getItem(STORAGE_KEYS.activity)
        if (savedActivity) {
          const parsed = JSON.parse(savedActivity) as unknown
          if (Array.isArray(parsed) && parsed.length > 0) {
            setActivity(parsed as LogEntry[])
          }
        }
        const savedSelected = window.localStorage.getItem(STORAGE_KEYS.selected)
        if (savedSelected !== null) {
          const idx = Number.parseInt(savedSelected, 10)
          if (Number.isFinite(idx) && idx >= 0) {
            setSelected(idx)
          }
        }
        const savedSettings = window.localStorage.getItem(STORAGE_KEYS.settings)
        if (savedSettings) {
          const parsed = JSON.parse(savedSettings) as unknown
          if (parsed && typeof parsed === 'object') {
            setShopSettings((prev) => ({ ...prev, ...(parsed as Partial<ShopSettings>) }))
          }
        }
        const savedStock = window.localStorage.getItem(STORAGE_KEYS.stock)
        if (savedStock) {
          const parsed = JSON.parse(savedStock) as unknown
          if (Array.isArray(parsed) && parsed.length > 0) {
            setStockInventory(parsed as StockItem[])
          } else {
            setStockInventory(createInitialStock())
          }
        } else {
          setStockInventory(createInitialStock())
        }
      } catch {
        setStockInventory(createInitialStock())
      } finally {
        if (!cancelled) setStorageReady(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Persist changes to localStorage & broadcast to other tabs (with loop guard)
  useEffect(() => {
    if (!storageReady) return
    if (skipNextBroadcastRef.current) {
      skipNextBroadcastRef.current = false
      return
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.jobs, JSON.stringify(jobs))
      window.localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(activity))
      window.localStorage.setItem(STORAGE_KEYS.selected, String(selected))
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(shopSettings))
      if (stockInventory.length > 0) {
        window.localStorage.setItem(STORAGE_KEYS.stock, JSON.stringify(stockInventory))
      }
      if (pendingRemoteNoticeRef.current) {
        window.localStorage.setItem(
          STORAGE_KEYS.notice,
          JSON.stringify(pendingRemoteNoticeRef.current),
        )
      }
    } catch {
      // Ignore storage quota errors
    }
    const noticeToBroadcast = pendingRemoteNoticeRef.current
    pendingRemoteNoticeRef.current = null
    if (bcRef.current) {
      try {
        bcRef.current.postMessage({
          type: 'sync',
          tabUuid: tabUuidRef.current,
          jobs,
          activity,
          settings: shopSettings,
          stock: stockInventory,
          remoteNotice: noticeToBroadcast,
        })
      } catch {
        // Ignore if channel is closed
      }
    }
  }, [jobs, activity, selected, storageReady, shopSettings, stockInventory])

  // Fetch live /api/parse zero-key vs hybrid status
  useEffect(() => {
    let cancelled = false
    fetch('/api/parse')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; mode?: 'local' | 'hybrid' } | null) => {
        if (!cancelled && data && typeof data.configured === 'boolean') {
          setEngineStatus({
            configured: data.configured,
            mode: data.mode === 'hybrid' ? 'hybrid' : 'local',
          })
        }
      })
      .catch(() => {
        // Keep zero-key local default
      })
    return () => {
      cancelled = true
    }
  }, [])

  const speakRef = useRef<(text: string, langOverride?: string) => void>(() => { })

  const handleRemoteNotice = useCallback(
    (notice: RemoteNotice | null | undefined) => {
      if (!notice || customerViewPlate) return
      if (notice.kind === 'CUSTOMER_APPROVED') {
        const msg = `Customer approved ${notice.plate} estimate (${money(notice.bill)}) live!`
        feedback(msg)
        speakRef.current(`${notice.plate} estimate customer ne approve kar diya, ${notice.bill} rupees.`)
      } else if (notice.kind === 'CUSTOMER_PAID') {
        setSessionPaidPlates((prev) =>
          prev.includes(notice.plate) ? prev : [...prev, notice.plate],
        )
        const msg = `Customer paid ${notice.plate} (${money(notice.bill)}) live!`
        feedback(msg)
        speakRef.current(`${notice.plate} ka payment customer ne online kar diya, ${notice.bill} rupees.`)
      }
    },
    [customerViewPlate, feedback],
  )

  // BroadcastChannel + storage event live cross-tab sync
  useEffect(() => {
    if (!storageReady) return
    if (!tabUuidRef.current) {
      tabUuidRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`
    }
    const bc =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('ustaadvoice-live-sync')
        : null
    bcRef.current = bc
    if (bc) {
      bc.onmessage = (
        event: MessageEvent<{
          type: string
          tabUuid: string
          jobs?: Job[]
          activity?: LogEntry[]
          settings?: ShopSettings
          stock?: StockItem[]
          remoteNotice?: RemoteNotice | null
        }>,
      ) => {
        if (!event.data || event.data.tabUuid === tabUuidRef.current) return
        if (event.data.type === 'sync') {
          skipNextBroadcastRef.current = true
          if (Array.isArray(event.data.jobs)) setJobs(event.data.jobs)
          if (Array.isArray(event.data.activity)) setActivity(event.data.activity)
          if (event.data.settings && typeof event.data.settings === 'object') {
            setShopSettings(event.data.settings)
          }
          if (Array.isArray(event.data.stock) && event.data.stock.length > 0) {
            setStockInventory(event.data.stock)
          }
          if (event.data.remoteNotice) {
            handleRemoteNotice(event.data.remoteNotice)
          }
        }
      }
    }
    const onStorage = (e: StorageEvent) => {
      if (!e.newValue) return
      try {
        if (e.key === STORAGE_KEYS.jobs) {
          const parsed = JSON.parse(e.newValue) as unknown
          if (Array.isArray(parsed)) {
            skipNextBroadcastRef.current = true
            setJobs(parsed as Job[])
          }
        } else if (e.key === STORAGE_KEYS.activity) {
          const parsed = JSON.parse(e.newValue) as unknown
          if (Array.isArray(parsed)) {
            skipNextBroadcastRef.current = true
            setActivity(parsed as LogEntry[])
          }
        } else if (e.key === STORAGE_KEYS.settings) {
          const parsed = JSON.parse(e.newValue) as unknown
          if (parsed && typeof parsed === 'object') {
            skipNextBroadcastRef.current = true
            setShopSettings((prev) => ({ ...prev, ...(parsed as Partial<ShopSettings>) }))
          }
        } else if (e.key === STORAGE_KEYS.stock) {
          const parsed = JSON.parse(e.newValue) as unknown
          if (Array.isArray(parsed)) {
            skipNextBroadcastRef.current = true
            setStockInventory(parsed as StockItem[])
          }
        } else if (e.key === STORAGE_KEYS.notice) {
          const parsed = JSON.parse(e.newValue) as RemoteNotice
          handleRemoteNotice(parsed)
        }
      } catch {
        // Ignore malformed cross-tab payload
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      if (bc) bc.close()
      bcRef.current = null
      window.removeEventListener('storage', onStorage)
    }
  }, [handleRemoteNotice, storageReady])

  const openWhatsAppShareModal = useCallback(
    (targetJob: Job, openWindowDirectly: boolean) => {
      const targetBill = total(targetJob)
      const message = buildWhatsAppMessage(targetJob, targetBill, shopSettings)
      const preferredPhone = targetJob.customerPhone?.trim() || shopSettings.whatsapp
      const waUrl = buildWhatsAppUrl(preferredPhone, message)
      setWhatsappShare({
        plate: targetJob.plate,
        customer: targetJob.customer,
        model: targetJob.model,
        bill: targetBill,
        message,
        phone: preferredPhone,
      })
      if (openWindowDirectly) {
        window.open(waUrl, '_blank', 'noopener,noreferrer')
      }
    },
    [shopSettings],
  )

  const isPartOutInStock = useCallback(
    (itemName: string): boolean => {
      const found = stockInventory.find(
        (s) =>
          matchItemByHint(s.name, itemName, 'part') || matchItemByHint(itemName, s.name, 'part'),
      )
      return found ? !found.inStock || found.qty <= 0 : false
    },
    [stockInventory],
  )

  const executePendingVoiceConfirm = useCallback(
    (pending: PendingVoiceConfirm) => {
      setPendingVoiceConfirm(null)
      const floorIdx = floorJobs.findIndex((j) => j.plate === pending.plate)
      const targetJob = floorJobs[floorIdx] ?? jobs.find((j) => j.plate === pending.plate)
      if (!targetJob) {
        feedback(`Could not find bay ${pending.plate}`)
        return
      }
      if (pending.kind === 'MARK_PAID') {
        const paidTime = new Date().toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        })
        updateJobByPlate(targetJob.plate, (j) => ({
          ...j,
          status: 'Approved',
          paid: true,
          paidAt: paidTime,
        }))
        setSessionPaidPlates((prev) =>
          prev.includes(targetJob.plate) ? prev : [...prev, targetJob.plate],
        )
        if (floorIdx >= 0) setSelected(floorIdx)
        addActivity('Bill marked paid', `${money(pending.bill)} · ${targetJob.plate}`)
        feedback(`${targetJob.plate} paid (${money(pending.bill)}) — saved in Garage Memory`)
        speakRef.current(`${targetJob.customer} payment received, ${pending.bill} rupees`)
      } else if (pending.kind === 'APPROVE_ESTIMATE') {
        updateJobByPlate(targetJob.plate, (j) => ({
          ...j,
          status: 'Approved',
          items: j.items.map((item) =>
            item.status === 'approval'
              ? { ...item, status: undefined, detail: 'Approved by customer' }
              : item,
          ),
        }))
        if (floorIdx >= 0) setSelected(floorIdx)
        addActivity('Estimate approved', `${money(pending.bill)} · ${targetJob.plate}`)
        feedback(`Estimate approved for ${targetJob.plate} (${money(pending.bill)})`)
        speakRef.current(`Estimate approve ho gaya ${targetJob.plate} ke liye`)
      } else if (pending.kind === 'REMOVE_ITEM' && pending.targetName) {
        const itemIdx = targetJob.items.findIndex((i) =>
          matchItemByHint(i.name, pending.targetName!),
        )
        if (itemIdx >= 0) {
          const removed = targetJob.items[itemIdx]
          updateJobByPlate(targetJob.plate, (j) => ({
            ...j,
            items: j.items.filter((_, i) => i !== itemIdx),
          }))
          if (floorIdx >= 0) setSelected(floorIdx)
          addActivity('Estimate item removed', withPlateOnce(removed.name, targetJob.plate))
          feedback(`Removed ${removed.name} from ${targetJob.plate}`)
          speakRef.current(`${removed.name} job card se hata diya`)
        } else {
          feedback(`"${pending.targetName}" not found on ${targetJob.plate}`)
        }
      }
    },
    [addActivity, feedback, floorJobs, jobs, updateJobByPlate],
  )

  const runCommand = useCallback(
    (command: string) => {
      const trimmed = command.trim()
      if (!trimmed) return
      setDictation('')

      if (pendingVoiceConfirm) {
        if (
          /^(?:haan|han|yes|yep|yeah|confirm|ok|okay|theek hai|thik hai|sari|avunu|kar do|kardo|pettu|madu|close|pay|settle|हां|हाँ|అవును|సరే)[.!?\s]*$/i.test(
            trimmed,
          )
        ) {
          executePendingVoiceConfirm(pendingVoiceConfirm)
          return
        }
        if (
          /^(?:nahi|nai|nahin|no|cancel|ruko|stop|mat karo|vaddu|beda|छोड़ो|नहीं|వద్దు)[.!?\s]*$/i.test(
            trimmed,
          )
        ) {
          setPendingVoiceConfirm(null)
          feedback('Action cancelled — bill unchanged')
          speakRef.current('Theek hai, cancel kar diya')
          return
        }
      }

      const resolveWorkflowTarget = (
        plateQuery?: string,
        customerQuery?: string,
        modelQuery?: string,
      ): { job: Job; activeIdx: number } | null => {
        if (plateQuery) {
          const clean = plateQuery.replace(/\s+/g, '').toLowerCase()
          const idx = floorJobs.findIndex((j) =>
            j.plate.replace(/\s+/g, '').toLowerCase().includes(clean),
          )
          if (idx >= 0) return { job: floorJobs[idx], activeIdx: idx }
        }
        if (customerQuery) {
          const cq = customerQuery.toLowerCase()
          const idx = floorJobs.findIndex((j) => j.customer.toLowerCase().includes(cq))
          if (idx >= 0) return { job: floorJobs[idx], activeIdx: idx }
        }
        if (modelQuery) {
          const mq = modelQuery.toLowerCase()
          const brand = mq.split(/\s+/).pop() ?? mq
          const idx = floorJobs.findIndex(
            (j) => j.model.toLowerCase().includes(mq) || j.model.toLowerCase().includes(brand),
          )
          if (idx >= 0) return { job: floorJobs[idx], activeIdx: idx }
        }
        return findActiveJob(plateQuery)
      }

      const parsed = parseVoiceCommand(trimmed, job?.plate, {
        defaultLabourRate: shopSettings.defaultLabourRate,
        liveStock: liveStockEntries,
        activeItemNames: job?.items.map((i) => i.name) ?? [],
        activeCustomerNames: jobs.map((j) => j.customer),
      })

      // Non-blocking hybrid cloud sync check if configured
      if (engineStatus.configured) {
        void fetch('/api/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed, activePlate: job?.plate }),
        }).catch(() => { })
      }

      switch (parsed.intent) {
        case 'NAVIGATE_TAB': {
          setView(parsed.tab)
          if (parsed.tab === 'memory') setMemory(false)
          feedback(parsed.spokenReply)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'SELECT_BAY': {
          const focusFloorBay = (idx: number) => {
            setSelected(idx)
            setView('floor')
            setMemory(parsed.showHistory)
            if (parsed.showHistory) {
              const targetPlate = floorJobs[idx].plate
              const hist = serviceHistory[targetPlate]
              const histReply = hist
                ? `${targetPlate}: last oil ${hist.lastOil}. ${hist.visits[0] ?? ''}`
                : parsed.spokenReply
              feedback(histReply)
              speakRef.current(histReply)
              return true
            }
            return false
          }

          if (parsed.selectLast) {
            if (floorJobs.length === 0) {
              feedback('No open bays on Workshop Floor')
              return
            }
            if (focusFloorBay(floorJobs.length - 1)) return
          } else if (parsed.plate) {
            const clean = parsed.plate.replace(/\s+/g, '').toLowerCase()
            const idx = floorJobs.findIndex((j) =>
              j.plate.replace(/\s+/g, '').toLowerCase().includes(clean),
            )
            if (idx >= 0) {
              if (focusFloorBay(idx)) return
            } else {
              const archived = jobs.find((j) =>
                j.plate.replace(/\s+/g, '').toLowerCase().includes(clean),
              )
              if (archived) {
                setOpenRecord(archived.plate)
                setView('memory')
              } else {
                feedback(`No bay or record found for ${parsed.plate}`)
                return
              }
            }
          } else if (parsed.modelQuery) {
            const q = parsed.modelQuery.toLowerCase()
            const shortBrand = q.split(/\s+/).pop() ?? q
            const idx = floorJobs.findIndex(
              (j) => j.model.toLowerCase().includes(q) || j.model.toLowerCase().includes(shortBrand),
            )
            if (idx >= 0) {
              if (focusFloorBay(idx)) return
            } else {
              const archived = jobs.find(
                (j) => j.model.toLowerCase().includes(q) || j.model.toLowerCase().includes(shortBrand),
              )
              if (archived) {
                setOpenRecord(archived.plate)
                setView('memory')
              } else {
                feedback(`No bike matching ${parsed.modelQuery}`)
                return
              }
            }
          } else if (parsed.customerQuery) {
            const q = parsed.customerQuery.toLowerCase()
            const idx = floorJobs.findIndex((j) => j.customer.toLowerCase().includes(q))
            if (idx >= 0) {
              if (focusFloorBay(idx)) return
            } else {
              const archived = jobs.find((j) => j.customer.toLowerCase().includes(q))
              if (archived) {
                setOpenRecord(archived.plate)
                setView('memory')
              } else {
                feedback(`No customer matching ${parsed.customerQuery}`)
                return
              }
            }
          } else if (parsed.ordinal !== undefined) {
            const zeroIdx = parsed.ordinal - 1
            if (zeroIdx >= 0 && zeroIdx < floorJobs.length) {
              if (focusFloorBay(zeroIdx)) return
            } else {
              feedback(`Bay ${parsed.ordinal} nahi mili — ${floorJobs.length} open bays hain`)
              return
            }
          }
          feedback(parsed.spokenReply)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'SET_CUSTOMER_PHONE': {
          const target = findActiveJob(parsed.plate)
          if (!target) {
            feedback('Create or select an active bike card first')
            return
          }
          updateJobByPlate(target.job.plate, (j) => ({
            ...j,
            customerPhone: parsed.phone,
          }))
          setSelected(target.activeIdx)
          addActivity('Customer phone saved', `${parsed.phone} · ${target.job.plate}`)
          feedback(`Customer phone ${parsed.phone} saved for ${target.job.plate}`)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'SET_CUSTOMER_NAME': {
          const target = findActiveJob(parsed.plate)
          if (!target) {
            feedback('Create or select an active bike card first')
            return
          }
          updateJobByPlate(target.job.plate, (j) => ({
            ...j,
            customer: parsed.customerName,
            initials: computeInitials(parsed.customerName),
          }))
          setSelected(target.activeIdx)
          addActivity('Customer name updated', `${parsed.customerName} · ${target.job.plate}`)
          feedback(`Customer updated to ${parsed.customerName} on ${target.job.plate}`)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'SET_DEADLINE': {
          const target = findActiveJob(parsed.plate)
          if (!target) {
            feedback('Create or select an active bike card first')
            return
          }
          updateJobByPlate(target.job.plate, (j) => ({
            ...j,
            deadline: parsed.deadline,
          }))
          setSelected(target.activeIdx)
          addActivity('Delivery deadline set', `${parsed.deadline} · ${target.job.plate}`)
          feedback(`Deadline set to ${parsed.deadline} for ${target.job.plate}`)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'CREATE_JOB_CARD': {
          const normalizedTarget = parsed.plate.replace(/\s+/g, '').toLowerCase()
          const existingFloorIdx = floorJobs.findIndex(
            (j) => j.plate.replace(/\s+/g, '').toLowerCase() === normalizedTarget,
          )
          if (existingFloorIdx >= 0) {
            const existingJob = floorJobs[existingFloorIdx]
            const incomingItems: LineItem[] = parsed.items.map((item) => ({
              name: item.name,
              detail: item.detail,
              price: item.price,
              category: item.category,
              status: item.needsApproval ? 'approval' : undefined,
              stock:
                item.category === 'part'
                  ? item.stock || isPartOutInStock(item.name) || undefined
                  : undefined,
            }))
            updateJobByPlate(existingJob.plate, (j) => {
              const nextItems = [...j.items]
              for (const inc of incomingItems) {
                const matchIdx = nextItems.findIndex((cur) =>
                  matchItemByHint(cur.name, inc.name, cur.category),
                )
                if (matchIdx >= 0) {
                  nextItems[matchIdx] = {
                    ...nextItems[matchIdx],
                    price: inc.price,
                    status: inc.status ?? nextItems[matchIdx].status,
                    stock: inc.stock ?? nextItems[matchIdx].stock,
                  }
                } else {
                  nextItems.push(inc)
                }
              }
              return {
                ...j,
                status:
                  j.status === 'Draft' && incomingItems.some((i) => i.status === 'approval')
                    ? 'Pending Approval'
                    : j.status,
                items: nextItems,
              }
            })
            setSelected(existingFloorIdx)
            setView('floor')
            const reply = `Updated ${existingJob.plate} · ${incomingItems.map((i) => `${i.name} ₹${i.price}`).join(', ')}`
            addActivity('Updated open bay', withPlateOnce(reply, existingJob.plate))
            feedback(reply)
            speakRef.current(reply)
            return
          }
            const newItems: LineItem[] = parsed.items.map((item) => ({
              name: item.name,
              detail: item.detail,
              price: item.price,
              category: item.category,
              status: item.needsApproval ? 'approval' : undefined,
              stock:
                item.category === 'part'
                  ? item.stock || isPartOutInStock(item.name) || undefined
                  : undefined,
            }))
            const newJob: Job = {
              plate: parsed.plate,
              model: parsed.vehicleModel,
              customer: 'Walk-in Customer',
              initials: 'WC',
              status: newItems.some((i) => i.status === 'approval') ? 'Pending Approval' : 'Draft',
              km: 'Just arrived',
              color: parsed.color,
              visit: 'Today',
              items: newItems,
            }
            setJobs((prev) => [newJob, ...prev.filter((j) => j.plate.replace(/\s+/g, '').toLowerCase() !== normalizedTarget || j.paid)])
            setSelected(0)
            setView('floor')
            addActivity('New job card created', withPlateOnce(parsed.summary, parsed.plate))
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
            return
          }

        case 'RECALL_HISTORY': {
          const clean = parsed.plateQuery?.replace(/\s+/g, '').toLowerCase()
          const floorMatchIdx = clean
            ? floorJobs.findIndex((j) => j.plate.replace(/\s+/g, '').toLowerCase().includes(clean))
            : activeJobIndex
            if (floorMatchIdx >= 0) {
              setSelected(floorMatchIdx)
              setView('floor')
              setMemory(true)
              addActivity('Garage memory recalled', withPlateOnce(parsed.summary, floorJobs[floorMatchIdx].plate))
              feedback(parsed.spokenReply)
              speakRef.current(parsed.spokenReply)
              return
            }
            // If the recalled plate was already paid/archived, jump straight to Garage Memory Vault
            const archivedJob = clean
              ? jobs.find((j) => j.plate.replace(/\s+/g, '').toLowerCase().includes(clean))
              : undefined
            if (archivedJob) {
              setOpenRecord(archivedJob.plate)
              setView('memory')
              addActivity('Garage memory recalled', withPlateOnce(parsed.summary, archivedJob.plate))
              feedback(parsed.spokenReply)
              speakRef.current(parsed.spokenReply)
              return
            }
            setView('memory')
            addActivity('Garage memory recalled', parsed.summary)
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
            return
          }

        case 'UPDATE_PRICE': {
          const target = findActiveJob(parsed.plate)
          if (!target || target.job.items.length === 0) {
            feedback('No active job card to update')
            return
          }
          const targetJob = target.job

          // Match an existing row in place (never append a duplicate row)
          let itemIdx = -1
          if (parsed.oldPrice !== undefined) {
            itemIdx = targetJob.items.findIndex(
              (i) =>
                i.price === parsed.oldPrice &&
                (!parsed.targetHint || matchItemByHint(i.name, parsed.targetHint, i.category)),
            )
            if (itemIdx < 0) {
              itemIdx = targetJob.items.findIndex((i) => i.price === parsed.oldPrice)
            }
          }
          if (itemIdx < 0 && parsed.targetHint) {
            itemIdx = targetJob.items.findIndex((i) =>
              matchItemByHint(i.name, parsed.targetHint!, i.category),
            )
          }
          if (itemIdx < 0) {
            itemIdx = targetJob.items.findIndex(
              (i) => i.category === 'labour' || matchItemByHint(i.name, 'labour', i.category),
            )
          }
          if (itemIdx < 0) {
            itemIdx = 0
          }

          const targetItemName = targetJob.items[itemIdx].name
          updateJobByPlate(targetJob.plate, (j) => ({
            ...j,
            items: j.items.map((item, i) =>
              i === itemIdx
                ? {
                  ...item,
                  price: parsed.newPrice,
                  status: item.status === 'confirm' ? undefined : item.status,
                }
                : item,
            ),
          }))
          setSelected(target.activeIdx)
          addActivity(
            'Price correction',
            withPlateOnce(`${targetItemName} → ${money(parsed.newPrice)}`, targetJob.plate),
          )
          feedback(parsed.spokenReply)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'REMOVE_ITEM': {
          const target = resolveWorkflowTarget(
            parsed.plate,
            parsed.customerQuery,
            parsed.modelQuery,
          )
          if (!target) {
            feedback('No active job card selected')
            return
          }
          const targetJob = target.job
          const itemIdx = targetJob.items.findIndex((i) =>
            matchItemByHint(i.name, parsed.targetName, i.category),
          )
          if (itemIdx >= 0) {
            const removed = targetJob.items[itemIdx]
            const targetBill = total(targetJob)
            setSelected(target.activeIdx)
            setView('floor')
            setPendingVoiceConfirm({
              kind: 'REMOVE_ITEM',
              plate: targetJob.plate,
              customer: targetJob.customer,
              model: targetJob.model,
              bill: targetBill,
              targetName: removed.name,
              summary: `Remove ${removed.name} (${money(removed.price)}) from ${targetJob.customer} · ${targetJob.plate}`,
            })
            const confirmMsg = `Remove ${removed.name} (${removed.price} rupees) from ${targetJob.customer} (${targetJob.plate})? Say Yes or tap Confirm.`
            feedback(confirmMsg)
            speakRef.current(confirmMsg)
          } else {
            feedback(`"${parsed.targetName}" not found on ${targetJob.plate}`)
          }
          return
        }

        case 'ADD_ITEM': {
          const target = findActiveJob(parsed.plate)
          if (!target) {
            feedback('Create or select an active bike card first')
            return
          }
          const targetJob = target.job
          let updatedExistingLabour = false
          updateJobByPlate(targetJob.plate, (j) => {
            const nextItems = [...j.items]
            for (const item of parsed.items) {
              // Never append a duplicate General Service Labour row if a labour row already exists
              if (item.category === 'labour' || item.name === 'General Service Labour') {
                const labourIdx = nextItems.findIndex(
                  (existing) =>
                    existing.category === 'labour' ||
                    matchItemByHint(existing.name, 'labour', existing.category),
                )
                if (labourIdx >= 0) {
                  updatedExistingLabour = true
                  nextItems[labourIdx] = {
                    ...nextItems[labourIdx],
                    price: item.price,
                    status: nextItems[labourIdx].status === 'confirm' ? undefined : nextItems[labourIdx].status,
                  }
                  continue
                }
              }
              nextItems.push({
                name: item.name,
                detail: item.detail,
                price: item.price,
                category: item.category,
                status: item.needsApproval ? 'approval' : undefined,
                stock:
                  item.category === 'part'
                    ? item.stock || isPartOutInStock(item.name) || undefined
                    : undefined,
              })
            }
            return {
              ...j,
              status:
                j.status === 'Draft' && parsed.items.some((i) => i.needsApproval)
                  ? 'Pending Approval'
                  : j.status,
              items: nextItems,
            }
          })
          setSelected(target.activeIdx)
          addActivity(
            updatedExistingLabour ? 'Labour updated' : 'Part / service added',
            withPlateOnce(parsed.summary, targetJob.plate),
          )
          feedback(parsed.spokenReply)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'ORDER_PARTS': {
          const target = findActiveJob(parsed.plate)
          if (!target) {
            feedback('No active bike card for parts order')
            return
          }
          const targetJob = target.job
          updateJobByPlate(targetJob.plate, (j) => {
            const updated = [...j.items]
            for (const part of parsed.parts) {
              const existingIdx = updated.findIndex((i) =>
                matchItemByHint(i.name, part.name, i.category),
              )
              if (existingIdx >= 0) {
                updated[existingIdx] = {
                  ...updated[existingIdx],
                  stock: true,
                  ordered: false,
                }
              } else {
                updated.push({
                  name: part.name,
                  detail: part.detail,
                  price: part.price,
                  category: part.category,
                  stock: true,
                  status: part.needsApproval ? 'approval' : undefined,
                })
              }
            }
            return { ...j, items: updated }
          })
          addActivity('Parts added to runner', withPlateOnce(parsed.summary, targetJob.plate))
          feedback(parsed.spokenReply)
          speakRef.current(parsed.spokenReply)
          return
        }

        case 'WORKFLOW_ACTION': {
          const target = resolveWorkflowTarget(
            parsed.plate,
            parsed.customerQuery,
            parsed.modelQuery,
          )
          if (!target) {
            feedback('No open bay found for workflow action')
            return
          }
          const targetJob = target.job
          const targetBill = total(targetJob)
          if (parsed.action === 'SEND_ESTIMATE') {
            updateJobByPlate(targetJob.plate, (j) => ({
              ...j,
              status: j.status === 'Draft' ? 'Pending Approval' : j.status,
            }))
            setSelected(target.activeIdx)
            addActivity('Estimate sent', `WhatsApp estimate · ${targetJob.customer} · ${targetJob.plate}`)
            openWhatsAppShareModal(targetJob, false)
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
          } else if (parsed.action === 'APPROVE_ESTIMATE') {
            setSelected(target.activeIdx)
            setView('floor')
            setPendingVoiceConfirm({
              kind: 'APPROVE_ESTIMATE',
              plate: targetJob.plate,
              customer: targetJob.customer,
              model: targetJob.model,
              bill: targetBill,
              summary: `Approve estimate ${money(targetBill)} for ${targetJob.customer} (${targetJob.model} · ${targetJob.plate})`,
            })
            const confirmMsg = `Approve estimate ${targetBill} rupees for ${targetJob.customer} (${targetJob.model} · ${targetJob.plate})? Say Yes or tap Confirm.`
            feedback(confirmMsg)
            speakRef.current(confirmMsg)
          } else {
            setSelected(target.activeIdx)
            setView('floor')
            setPendingVoiceConfirm({
              kind: 'MARK_PAID',
              plate: targetJob.plate,
              customer: targetJob.customer,
              model: targetJob.model,
              bill: targetBill,
              summary: `Mark ${targetJob.customer} (${targetJob.model} · ${targetJob.plate}) · ${money(targetBill)} as PAID`,
            })
            const confirmMsg = `Mark ${targetJob.customer} (${targetJob.model} · ${targetJob.plate}) ${targetBill} rupees as PAID? Say Haan or Yes, or tap Confirm.`
            feedback(confirmMsg)
            speakRef.current(confirmMsg)
          }
          return
        }

        case 'UNCERTAIN_INPUT': {
          if (parsed.shouldFlagOnCard && job) {
            updateJobByPlate(job.plate, (j) => ({
              ...j,
              items: [
                ...j.items,
                {
                  name: parsed.suggestedName,
                  detail: parsed.clarificationPrompt,
                  price: parsed.suggestedPrice,
                  status: 'confirm',
                },
              ],
            }))
            addActivity('Uncertain input flagged', withPlateOnce(parsed.summary, job.plate))
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
          } else {
            // Do NOT dump fake ₹50 rows for casual/non-part speech
            addActivity('Voice note (not added)', `“${parsed.rawText}”`)
            feedback('Heard note — say a part or price to add to the job card')
            speakRef.current(parsed.spokenReply)
          }
        }
      }
    },
    [
      activeJobIndex,
      addActivity,
      engineStatus.configured,
      executePendingVoiceConfirm,
      feedback,
      findActiveJob,
      floorJobs,
      isPartOutInStock,
      job,
      jobs,
      liveStockEntries,
      openWhatsAppShareModal,
      pendingVoiceConfirm,
      shopSettings.defaultLabourRate,
      updateJobByPlate,
    ],
  )

  const handleWakeDetected = useCallback(() => {
    feedback('Ustaad Heard! Listening...')
  }, [feedback])

  const {
    isListening,
    isStandby,
    handsFreeEnabled,
    needsGestureUnlock,
    wakeTriggered,
    interimTranscript,
    silenceSecondsLeft,
    micError,
    ttsEnabled,
    toggleTts,
    cancelListening,
    submitNow,
    rearmMic,
    toggleListening,
    toggleHandsFree,
    speak,
  } = useVoiceIO({
    language,
    autoArm: !customerViewPlate,
    onFinalTranscript: runCommand,
    onWakeWordDetected: handleWakeDetected,
  })

  useEffect(() => {
    if (floorJobs.length + 1 <= 4) return
    const container = bayAccordionRef.current
    const activeEl = container?.children[selected] as HTMLElement | undefined
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
    }
  }, [floorJobs.length, selected])

  const transcriptBodyRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = transcriptBodyRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [interimTranscript, isListening])

  useEffect(() => {
    speakRef.current = speak
  }, [speak])

  const outOfStock = useMemo(() => {
    const map = new Map<string, { qty: number; plates: string[] }>()
    unpaidJobs.forEach((j) =>
      j.items
        .filter((i) => i.stock)
        .forEach((i) => {
          const current = map.get(i.name) || { qty: 0, plates: [] }
          current.qty++
          if (!current.plates.includes(j.plate)) {
            current.plates.push(j.plate)
          }
          map.set(i.name, current)
        }),
    )
    stockInventory
      .filter((s) => !s.inStock)
      .forEach((s) => {
        const existingKey = Array.from(map.keys()).find(
          (k) => matchItemByHint(k, s.name, 'part') || matchItemByHint(s.name, k, 'part'),
        )
        if (!existingKey) {
          map.set(s.name, { qty: 1, plates: ['Shop Stock Restock'] })
        }
      })
    return map
  }, [stockInventory, unpaidJobs])

  const missingPartsCount = useMemo(
    () => Array.from(outOfStock.values()).reduce((sum, info) => sum + info.qty, 0),
    [outOfStock],
  )

  const toggleStockStatus = useCallback((partId: string) => {
    const target = stockInventory.find((s) => s.partId === partId)
    if (!target) return
    const nextInStock = !target.inStock
    setStockInventory((prev) =>
      prev.map((s) =>
        s.partId === partId
          ? { ...s, inStock: nextInStock, qty: nextInStock ? Math.max(s.qty, 1) : 0 }
          : s,
      ),
    )
    setJobs((prev) =>
      prev.map((j) =>
        j.paid
          ? j
          : {
              ...j,
              items: j.items.map((item) =>
                item.category === 'part' &&
                (matchItemByHint(item.name, target.name, 'part') ||
                  matchItemByHint(target.name, item.name, 'part'))
                  ? { ...item, stock: !nextInStock, ordered: nextInStock ? item.ordered : false }
                  : item,
              ),
            },
      ),
    )
    feedback(
      nextInStock
        ? `${target.name} marked In Stock`
        : `${target.name} marked Out of Stock — added to Parts Runner`,
    )
  }, [feedback, stockInventory])

  const updateStockQty = useCallback((partId: string, nextQtyRaw: number) => {
    const nextQty = Number.isFinite(nextQtyRaw) ? Math.max(0, Math.min(99, nextQtyRaw)) : 0
    const target = stockInventory.find((s) => s.partId === partId)
    const nextInStock = nextQty > 0
    setStockInventory((prev) =>
      prev.map((s) => (s.partId === partId ? { ...s, qty: nextQty, inStock: nextInStock } : s)),
    )
    if (target) {
      setJobs((prev) =>
        prev.map((j) =>
          j.paid
            ? j
            : {
                ...j,
                items: j.items.map((item) =>
                  item.category === 'part' &&
                  (matchItemByHint(item.name, target.name, 'part') ||
                    matchItemByHint(target.name, item.name, 'part'))
                    ? { ...item, stock: !nextInStock }
                    : item,
                ),
              },
        ),
      )
    }
  }, [stockInventory])

  const updateStockField = useCallback(
    (partId: string, patch: Partial<Pick<StockItem, 'name' | 'price' | 'compatibleModels'>>) => {
      setStockInventory((prev) =>
        prev.map((s) => (s.partId === partId ? { ...s, ...patch } : s)),
      )
    },
    [],
  )

  const deleteCustomStockPart = useCallback(
    (partId: string) => {
      const target = stockInventory.find((s) => s.partId === partId)
      setStockInventory((prev) => prev.filter((s) => s.partId !== partId))
      if (target) feedback(`${target.name} removed from stock`)
    },
    [feedback, stockInventory],
  )

  const handleAddNewPart = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault()
      const cleanName = newPartForm.name.trim()
      const parsedPrice = Number.parseInt(newPartForm.price, 10)
      const parsedQty = Number.parseInt(newPartForm.qty, 10)
      if (!cleanName || !Number.isFinite(parsedPrice) || parsedPrice < 1) {
        feedback('Enter a valid part name and price')
        return
      }
      const safeQty = Number.isFinite(parsedQty) ? Math.max(0, Math.min(99, parsedQty)) : 0
      const compatList = newPartForm.compat
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const aliasList = newPartForm.aliases
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
      const newItem: StockItem = {
        partId: `custom-${Date.now().toString(36)}`,
        name: cleanName,
        qty: safeQty,
        price: parsedPrice,
        compatibleModels: compatList.length > 0 ? compatList : ['All Two-Wheelers'],
        inStock: safeQty > 0,
        aliases: aliasList,
        isCustom: true,
      }
      setStockInventory((prev) => [newItem, ...prev])
      setNewPartForm({ name: '', price: '', qty: '3', compat: 'Pulsar 150, Activa 6G', aliases: '' })
      setNewPartOpen(false)
      addActivity('Stock part added', `${cleanName} · ${money(parsedPrice)} (Qty ${safeQty})`)
      feedback(`${cleanName} added to Stock & Voice Catalog (${money(parsedPrice)})`)
    },
    [addActivity, feedback, newPartForm],
  )

  const filteredStock = useMemo(() => {
    const q = stockQuery.trim().toLowerCase()
    return stockInventory.filter((item) => {
      if (!q) return true
      if (q === 'out') return !item.inStock
      return `${item.name} ${item.compatibleModels.join(' ')} ${(item.aliases ?? []).join(' ')}`.toLowerCase().includes(q)
    })
  }, [stockInventory, stockQuery])

  useEffect(() => { const updateMotion = (angle: number) => { document.documentElement.style.setProperty('--motion', `${angle}deg`); document.documentElement.style.setProperty('--counter-motion', `${-angle}deg`) }; const move = (event: MouseEvent) => updateMotion(event.clientX * 0.08 + window.scrollY * 0.5); const scroll = () => updateMotion(window.scrollY * 0.5); window.addEventListener('mousemove', move, { passive: true }); window.addEventListener('scroll', scroll, { passive: true }); return () => { window.removeEventListener('mousemove', move); window.removeEventListener('scroll', scroll) } }, [])
  useEffect(() => {
    if (!paymentPlate && !whatsappShare) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPaymentPlate(null)
        setWhatsappShare(null)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [paymentPlate, whatsappShare])

  const approveJob = useCallback(
    (targetJob: Job) => {
      const targetBill = total(targetJob)
      if (customerViewPlate) {
        pendingRemoteNoticeRef.current = {
          kind: 'CUSTOMER_APPROVED',
          plate: targetJob.plate,
          bill: targetBill,
          ts: Date.now(),
        }
      }
      updateJobByPlate(targetJob.plate, (j) => ({
        ...j,
        status: 'Approved',
        items: j.items.map((item) =>
          item.status === 'approval'
            ? { ...item, status: undefined, detail: 'Approved by customer' }
            : item,
        ),
      }))
      addActivity(
        customerViewPlate ? 'Estimate approved by customer' : 'Estimate approved',
        `${money(targetBill)} · ${targetJob.plate}`,
      )
      feedback('Estimate approved · final bill is ready')
      if (!customerViewPlate) {
        speak(`${targetJob.plate} estimate approved, ${targetBill} rupees`)
      }
    },
    [addActivity, customerViewPlate, feedback, speak, updateJobByPlate],
  )

  const markJobPaid = useCallback(
    (targetJob: Job) => {
      if (targetJob.paid) return
      const targetBill = total(targetJob)
      const paidTime = new Date().toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      })
      if (customerViewPlate) {
        pendingRemoteNoticeRef.current = {
          kind: 'CUSTOMER_PAID',
          plate: targetJob.plate,
          bill: targetBill,
          ts: Date.now(),
        }
      }
      updateJobByPlate(targetJob.plate, (current) => ({
        ...current,
        status: 'Approved',
        paid: true,
        paidAt: paidTime,
      }))
      setSessionPaidPlates((prev) =>
        prev.includes(targetJob.plate) ? prev : [...prev, targetJob.plate],
      )
      addActivity(
        customerViewPlate ? 'Customer paid online' : 'Bill marked paid',
        `${money(targetBill)} · ${targetJob.plate}`,
      )
      feedback(`${targetJob.plate} paid — saved in Garage Memory`)
      if (!customerViewPlate) {
        speak(`${targetJob.plate} payment received, ${targetBill} rupees`)
      }
    },
    [addActivity, customerViewPlate, feedback, speak, updateJobByPlate],
  )

  const confirmPrice = (targetJob: Job, index: number) => {
    const item = targetJob.items[index]
    updateJobByPlate(targetJob.plate, (j) => ({
      ...j,
      items: j.items.map((line, i) =>
        i === index ? { ...line, status: undefined, detail: 'Price confirmed by mechanic' } : line,
      ),
    }))
    addActivity('Price confirmed', `${item?.name} · ${targetJob.plate}`)
    feedback('Price confirmed')
  }

  const removeItem = (targetJob: Job, index: number) => {
    const item = targetJob.items[index]
    updateJobByPlate(targetJob.plate, (j) => ({
      ...j,
      items: j.items.filter((_, i) => i !== index),
    }))
    addActivity('Estimate item removed', `${item?.name} · ${targetJob.plate}`)
    feedback('Item removed from estimate')
  }

  const markAllOrdered = () => {
    const affectedPlates = unpaidJobs
      .filter((j) => j.items.some((item) => item.stock))
      .map((j) => j.plate)
      .join(', ')
    setJobs((prev) =>
      prev.map((j) =>
        j.paid
          ? j
          : {
            ...j,
            items: j.items.map((item) =>
              item.stock ? { ...item, stock: false, ordered: true } : item,
            ),
          },
      ),
    )
    setStockInventory((prev) =>
      prev.map((s) => (!s.inStock ? { ...s, inStock: true, qty: Math.max(s.qty, 2) } : s)),
    )
    addActivity('Parts marked ordered', affectedPlates || 'Shop stock restocked')
    feedback('All listed parts marked ordered & stock synced')
  }

  const resetDemo = () => {
    setJobs(seedJobs)
    setActivity(initialLog)
    setSessionPaidPlates([])
    setSelected(0)
    setMemory(false)
    setOpenRecord(null)
    setMemoryQuery('')
    setMemoryFilter('All Records')
    setPaymentPlate(null)
    setWhatsappShare(null)
    setStockQuery('')
    setNewPartOpen(false)
    setShopSettings(DEFAULT_SHOP_SETTINGS)
    setStockInventory(createInitialStock())
    try {
      window.localStorage.removeItem(STORAGE_KEYS.jobs)
      window.localStorage.removeItem(STORAGE_KEYS.activity)
      window.localStorage.removeItem(STORAGE_KEYS.selected)
      window.localStorage.removeItem(STORAGE_KEYS.settings)
      window.localStorage.removeItem(STORAGE_KEYS.stock)
      window.localStorage.removeItem(STORAGE_KEYS.notice)
    } catch {
      // ignore storage errors
    }
    feedback('Demo reset to 3 seeded workshop bikes')
    speak('Demo reset ho gaya')
  }

  const cycleLanguage = () => {
    const idx = LANGUAGE_CYCLE.indexOf(language)
    const next = LANGUAGE_CYCLE[(idx + 1) % LANGUAGE_CYCLE.length]
    setLanguage(next)
    feedback(`Voice language: ${LANGUAGE_LABELS[next]}`)
  }

  const filteredRecords = jobs.filter(record => {
    const matchesQuery = `${record.plate} ${record.model} ${record.customer}`.toLowerCase().includes(memoryQuery.toLowerCase())
    const matchesFilter = memoryFilter === 'All Records' || (memoryFilter === 'Active Bays' && !record.paid) || (memoryFilter === 'Paid Bills' && record.paid) || (memoryFilter === 'Past Service History' && Boolean(serviceHistory[record.plate]))
    return matchesQuery && matchesFilter
  })
  const partsOrderMessage = `${shopSettings.shopName} — Parts order\n${Array.from(outOfStock, ([name, info]) => `• ${name} × ${info.qty} (${info.plates.join(', ')})`).join('\n')}`
  const copyOrder = async () => {
    await navigator.clipboard?.writeText(partsOrderMessage)
    feedback('Parts order copied to clipboard')
  }

  const exitCustomerPortal = () => {
    setCustomerViewPlate(null)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.delete('customer')
      window.history.replaceState({}, '', url.pathname + url.search)
    }
  }

  if (customerViewPlate) {
    const normalizedQuery = customerViewPlate.replace(/\s+/g, '').toLowerCase()
    const customerJob =
      jobs.find((j) => j.plate.replace(/\s+/g, '').toLowerCase() === normalizedQuery) ??
      jobs.find((j) => j.plate.replace(/\s+/g, '').toLowerCase().includes(normalizedQuery)) ??
      null
    const customerBill = customerJob ? total(customerJob) : 0
    return (
      <main className="editorial-app customer-portal-app">
        <div className="customer-portal-shell">
          <div className="customer-portal-top">
            <div className="brand-lockup">
              <div className="brand-seal"><WheelMark className="seal-wheel" /></div>
              <div>
                <div className="brand-title">{shopSettings.shopName}</div>
                <div className="brand-subtitle">Live Customer Estimate &amp; UPI Pay</div>
              </div>
            </div>
            <button type="button" className="back-workshop" onClick={exitCustomerPortal}>
              <ArrowRight size={15} /> Mechanic Console
            </button>
          </div>
          {customerJob ? (
            <section className="payment-detail-card customer-portal-card" aria-label="Live customer bill">
              <div className="customer-portal-badges">
                <span className="customer-sync-pill"><i /> Live Sync Active</span>
                {customerJob.paid ? (
                  <span className="status status-approved"><i /> PAID</span>
                ) : (
                  <StatusPill status={customerJob.status} />
                )}
              </div>
              <div className="customer-portal-vehicle">
                <Plate value={customerJob.plate} />
                <div>
                  <h2>{customerJob.model}</h2>
                  <p>
                    {customerJob.customer}
                    {customerJob.customerPhone ? ` · +91 ${customerJob.customerPhone}` : ''}
                    {customerJob.deadline ? ` · Ready by ${customerJob.deadline}` : ''}
                  </p>
                </div>
              </div>
              <div className="payment-bill-title">
                <CheckCircle2 size={16} />
                <span>{customerJob.status === 'Approved' ? 'FINAL ITEMIZED BILL' : 'LIVE WORKSHOP ESTIMATE'}</span>
              </div>
              <div className="payment-line-items">
                {customerJob.items.map((item, idx) => (
                  <div key={`${item.name}-${idx}`}>
                    <span>
                      {item.name}
                      <small>{item.detail}{item.status === 'approval' ? ' · Needs your approval' : ''}</small>
                    </span>
                    <b>{money(item.price)}</b>
                  </div>
                ))}
              </div>
              <div className="payment-total">
                <b>{customerJob.paid ? 'Total paid' : 'Total amount'}</b>
                <strong>{money(customerBill)}</strong>
              </div>
              {customerJob.status === 'Approved' ? (
                <div className="customer-qr-block">
                  <QrCode value={paymentLink(customerJob, customerBill, shopSettings)} size={184} />
                  <div className="payment-upi">SCAN WITH ANY UPI APP · {shopSettings.upiId}</div>
                  <a className="wa-order-link customer-upi-app-link" href={paymentLink(customerJob, customerBill, shopSettings)}>
                    Open UPI App ({money(customerBill)})
                  </a>
                  <button
                    type="button"
                    className={`paid-button payment-paid ${customerJob.paid ? 'paid' : ''}`}
                    onClick={() => markJobPaid(customerJob)}
                  >
                    {customerJob.paid ? (
                      <><CheckCircle2 size={15} /> PAID · THANK YOU ({customerJob.paidAt ?? 'Settled'})</>
                    ) : (
                      <>Confirm &amp; Mark Paid <ArrowRight size={14} /></>
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="approve-estimate payment-approve"
                  onClick={() => approveJob(customerJob)}
                >
                  <Check size={15} /> Approve Estimate ({money(customerBill)}) <ArrowRight size={15} />
                </button>
              )}
              <small className="whatsapp-sync">
                Approving or paying here updates {shopSettings.mechName || 'Ustaad'}&apos;s Workshop Floor instantaneously.
              </small>
            </section>
          ) : (
            <section className="payment-detail-card customer-portal-card">
              <h2>Vehicle not found: {customerViewPlate}</h2>
              <p className="payment-hint">Ask your mechanic to refresh or share a valid job-card link.</p>
            </section>
          )}
          {toast && <div role="status" className="toast"><CheckCircle2 size={16} />{toast}</div>}
        </div>
      </main>
    )
  }

  return <main className="editorial-app">
    <div className="page-shell">
      <header className="masthead">
        <div className="masthead-main">
          <div className="brand-lockup"><div className="brand-seal"><WheelMark className="seal-wheel" /></div><div><div className="brand-title">UstaadVoice</div><div className="brand-subtitle">by {shopSettings.shopName} · Secunderabad</div></div></div>
          <nav className="main-nav" aria-label="Main navigation"><button className={view === 'floor' ? 'active' : ''} onClick={() => setView('floor')}>Workshop</button><button className={view === 'parts' ? 'active' : ''} onClick={() => setView('parts')}>Parts Runner <span className="nav-count">{missingPartsCount}</span></button><button className={view === 'log' ? 'active' : ''} onClick={() => setView('log')}>Voice Log</button><button className={view === 'memory' ? 'active' : ''} onClick={() => { setView('memory'); setMemory(false) }}>Garage Memory</button><button className={view === 'admin' ? 'active' : ''} onClick={() => setView('admin')} title="Shop settings"><Settings size={14} /> Admin</button></nav>
          <div className="masthead-actions">
            <button className="engine-pill" onClick={() => setEnginePopoverOpen((prev) => !prev)} aria-expanded={enginePopoverOpen}>
              <span>{engineStatus.configured ? 'Hybrid Cloud + Local Engine' : 'Zero-Key Local Engine'}</span>
              <ArrowRight size={14} />
            </button>
            <button type="button" className="language-toggle" onClick={cycleLanguage} title="Tap to switch recognition language">
              <i /> {LANGUAGE_LABELS[language]}
            </button>
          </div>
        </div>
        <div className="illustration-strip" role="img" aria-label="Line illustration of roadside mechanics, scooters and workshop tools" />
      </header>
      {enginePopoverOpen && (
        <div className="engine-popover" role="status">
          <div className="engine-popover-head">
            <span>{engineStatus.configured ? 'Hybrid Cloud + Local Mode' : 'Zero-Key Local Mode Active'}</span>
            <button type="button" onClick={() => setEnginePopoverOpen(false)} aria-label="Close engine status popover">
              <X size={13} />
            </button>
          </div>
          <p>
            {engineStatus.configured
              ? 'GEMINI_API_KEY detected — hybrid cloud AI is enabled with instant local voice engine fallback.'
              : 'No API key set — 100% local voice engine active. Add GEMINI_API_KEY in .env to enable hybrid cloud AI.'}
          </p>
        </div>
      )}
      {view === 'floor' && <>
        <section className="hero-intro"><div className="hero-kicker"><Sparkles size={13} /> THEME · VOICE-FIRST GARAGE FOR INDIA <Wrench size={13} /></div><h1>Hands-free garage, <em>built for India.</em></h1><p>India Runs on Voice: A voice-first workshop console made for local roadside mechanics.<br />Built hands-free with Wispr Flow. Speak in Hinglish, Telugu, or Hindi.</p><div className="live-summary"><span><i className="summary-open" /> {floorJobs.filter(j => !j.paid).length.toString().padStart(2, '0')} OPEN BAYS</span><b>·</b><span><i className="summary-pending" /> {floorJobs.reduce((count, j) => count + j.items.filter(item => item.status === 'approval' || item.status === 'confirm').length + (j.status === 'Pending Approval' && !j.paid ? 1 : 0), 0).toString().padStart(2, '0')} PENDING</span><b>·</b><span><strong>{money(floorJobs.filter(j => !j.paid).reduce((sum, j) => sum + total(j), 0))}</strong> EST.</span></div></section>
        <section className="bay-stage" aria-label="Workshop bays">
          <WheelMark className="side-wheel" /><div className="sparkle-doodle"><Sparkles size={23} /><span><Sparkles size={15} /></span></div><Gear className="side-gear" /><WrenchArt />
          {floorJobs.length + 1 > 4 && (
            <div className="bay-scroll-bar">
              <span className="bay-count-pill">
                {floorJobs.length} OPEN BAYS · Bay {activeJobIndex + 1} active
              </span>
              <div className="bay-scroll-arrows">
                <button
                  type="button"
                  aria-label="Scroll bays left"
                  onClick={() => bayAccordionRef.current?.scrollBy({ left: -280, behavior: 'smooth' })}
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Scroll bays right"
                  onClick={() => bayAccordionRef.current?.scrollBy({ left: 280, behavior: 'smooth' })}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
          <div ref={bayAccordionRef} className={`bay-accordion ${selected === partsBayIndex ? 'parts-expanded' : ''}`}>
              {
                floorJobs.map((j, i) => {
                  const jBill = total(j)
                  return <div key={j.plate} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(i) } }} className={`bay-card ${selected === i ? 'expanded' : 'collapsed'} ${j.color}`} onClick={() => { setSelected(i) }} aria-expanded={selected === i}>
              <div className="bay-card-head"><span className="bay-number">{(i + 1).toString().padStart(2, '0')}{selected === i && <small> · ACTIVE BAY</small>}</span><span className="bay-card-state">{selected === i ? (j.paid ? <span className="status status-approved"><i />Paid</span> : <StatusPill status={j.status}/>) : null}</span></div>
                  {
                    selected === i ? <div className="expanded-bay">
                      <div className="expanded-main">
                        <div className="vehicle-row">
                          <Plate value={j.plate} />
                          <strong className="vehicle-model-name">{j.model}</strong>
                          <label className="bay-name-pill" onClick={e => e.stopPropagation()} title="Edit customer name">
                            <input
                              type="text"
                              className="bay-name-input"
                              value={j.customer}
                              onChange={e => updateJobByPlate(j.plate, cur => ({
                                ...cur,
                                customer: e.target.value,
                                initials: computeInitials(e.target.value),
                              }))}
                              placeholder="Customer name"
                              aria-label={`Customer name for ${j.plate}`}
                            />
                          </label>
                          <label className="bay-phone-pill" onClick={e => e.stopPropagation()} title="Customer phone for WhatsApp share">
                            <Phone size={11} />
                            <input
                              type="tel"
                              value={j.customerPhone ?? ''}
                              onChange={e => updateJobByPlate(j.plate, cur => ({ ...cur, customerPhone: e.target.value }))}
                              placeholder="Customer phone"
                              aria-label={`Customer phone for ${j.plate}`}
                            />
                          </label>
                          <label className="bay-deadline-pill" onClick={e => e.stopPropagation()} title="Delivery deadline (e.g. Today 5:30 PM)">
                            <Clock3 size={11} />
                            <input
                              type="text"
                              value={j.deadline ?? ''}
                              onChange={e => updateJobByPlate(j.plate, cur => ({ ...cur, deadline: e.target.value }))}
                              placeholder="Deadline"
                              aria-label={`Delivery deadline for ${j.plate}`}
                            />
                          </label>
                          <small>{j.km}</small>
                        </div>
                        {memory && <div className="memory-note"><History size={15} /><span><b>Garage Memory:</b> Last Engine Oil changed {serviceHistory[j.plate]?.lastOil ?? j.visit} · Chain Slack Adjusted</span><button onClick={e => { e.stopPropagation(); setOpenRecord(j.plate); setView('memory') }}>View Full Record <ArrowRight size={12} /></button><button aria-label="Hide garage memory note" onClick={() => setMemory(false)}><X size={13} /></button></div>}
                        <div className="job-slip"><div className="slip-caption"><span>PARTS &amp; LABOUR</span><span>QTY&nbsp;&nbsp;&nbsp; AMOUNT</span></div><div className="slip-rows">{j.items.map((item, idx) => <div className={`slip-row ${item.status ? 'slip-attention' : ''}`} key={`${item.name}-${idx}`}><div className="slip-name"><span>{item.name}</span>{item.status === 'approval' && <small className="needs-approval">{money(item.price)} · Needs Approval</small>}{item.status === 'confirm' && <small className="confirm-price">Confirm Price? <button onClick={e => { e.stopPropagation(); confirmPrice(j, idx) }} aria-label="Confirm price"><Check size={12} /></button><button onClick={e => { e.stopPropagation(); removeItem(j, idx) }} aria-label="Remove item"><X size={12} /></button></small>}</div><small className="slip-meta">{item.detail}{item.ordered && <b className="ordered-tag"> · ORDERED</b>}{item.stock && <b className="order-needed-tag"> · NEEDS ORDER</b>}</small><b>{money(item.price)}</b></div>)}</div><div className="slip-total"><strong>Total</strong><b>{money(jBill)}</b></div></div>
                        <div className="expanded-actions"><button className="send-estimate" onClick={e => { e.stopPropagation(); updateJobByPlate(j.plate, cur => ({ ...cur, status: cur.status === 'Draft' ? 'Pending Approval' : cur.status })); openWhatsAppShareModal(j, true); addActivity('Estimate sent', `WhatsApp estimate · ${j.customer} · ${j.plate}`); feedback(`WhatsApp estimate ready for ${j.customer}`) }}><MessageCircle size={15} /> Send Estimate</button><button className="send-parts" onClick={e => { e.stopPropagation(); setView('parts'); feedback('Parts required added to runner') }}><ShoppingBag size={15} /> Parts Runner</button><a className="send-parts bay-live-link" href={buildCustomerLivePath(j.plate)} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} title="Open live customer screen in new tab"><ExternalLink size={13} /> Live Link</a></div>
                      </div>
                      <div className="phone-card" role="group" aria-label="Customer estimate and payment card. Activate to expand." tabIndex={0} onClick={e => { if (!(e.target instanceof Element) || !e.target.closest('button')) setPaymentPlate(j.plate) }} onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); setPaymentPlate(j.plate) } }} onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--tilt-x', `${((e.clientY - r.top) / r.height - .5) * -6}deg`); e.currentTarget.style.setProperty('--tilt-y', `${((e.clientX - r.left) / r.width - .5) * 7}deg`) }} onMouseLeave={e => { e.currentTarget.style.setProperty('--tilt-x', '0deg'); e.currentTarget.style.setProperty('--tilt-y', '0deg') }}>
                        <button className="expand-payment" onClick={e => { e.stopPropagation(); setPaymentPlate(j.plate) }}>Expand / Full Pay View <ArrowRight size={11} /></button>
                        <div className="phone-identity"><span>{j.customer} · {j.plate}</span><small>{shopSettings.shopName}</small></div>
                        {j.status === 'Approved' ? <div className="final-bill"><div className="bill-title"><CheckCircle2 size={17} /><span>FINAL ITEMIZED BILL</span></div><h3>{money(jBill)}</h3><div className="final-lines">{j.items.map((item, idx) => <div key={idx}><span>{item.name}</span><b>{money(item.price)}</b></div>)}</div><QrCode value={paymentLink(j, jBill, shopSettings)} /><span className="upi-label">SCAN TO PAY · {shopSettings.upiId}</span><button className={`paid-button ${j.paid ? 'paid' : ''}`} onClick={e => { e.stopPropagation(); markJobPaid(j) }}>{j.paid ? <><CheckCircle2 size={14} /> PAID · THANK YOU</> : <>Mark Paid <ArrowRight size={13} /></>}</button></div> : <><div className="estimate-bubble"><span>Estimate: {money(jBill)}</span><div className="estimate-details">{j.items.map((item, idx) => <span key={idx}>{item.name} · {money(item.price)}</span>)}</div></div><button className="approve-estimate" onClick={e => { e.stopPropagation(); approveJob(j) }}><Check size={14} /> Approve {money(jBill)}<CheckCircle2 size={14} /></button><small className="whatsapp-sync">Customer Live Sync via WhatsApp</small></>}
                      </div>
                    </div> : <div className="collapsed-content"><div className="collapsed-name"><strong>{j.plate} · {j.model}</strong><span>{j.status} · {j.customer}</span></div><div className={`vehicle-sketch sketch-${j.color}`}><Bike size={68} strokeWidth={1.2} /><span>{j.items.length} items · {money(jBill)}</span></div></div>
                  }
            </div>
            })}
          <div role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(partsBayIndex) } }} className={`bay-card parts-bay ${selected === partsBayIndex ? 'expanded' : 'collapsed'}`} onClick={() => setSelected(partsBayIndex)} aria-expanded={selected === partsBayIndex}><div className="bay-card-head"><span className="bay-number">0{partsBayIndex + 1}{selected === partsBayIndex && <small> · PARTS RUNNER</small>}</span>{selected !== partsBayIndex && <span className="parts-card-label">PARTS RUNNER<br />{missingPartsCount} Pending</span>}</div>{selected === partsBayIndex ? <div className="parts-bay-content"><div className="parts-inline-list">{Array.from(outOfStock, ([name, info]) => <div className="inline-part" key={name}><Package size={17} /><span><b>{name}</b><small>{info.plates.join(' · ')}</small></span><strong>× {info.qty}</strong></div>)}{outOfStock.size === 0 && <p>All parts ordered. Bays are ready to roll.</p>}</div><div className="inline-order"><b>WhatsApp shop order</b><p>Namaste bhai, please send these parts for {shopSettings.shopName}:</p>{Array.from(outOfStock, ([name, info]) => <span key={name}>• {name} × {info.qty} · {info.plates.join(', ')}</span>)}<div><button onClick={e => { e.stopPropagation(); copyOrder() }}><Copy size={13} /> Copy Order</button><button onClick={e => { e.stopPropagation(); markAllOrdered() }}><Check size={13} /> Mark Ordered</button></div></div></div> : <div className="parts-bay-teaser"><Package size={56} strokeWidth={1.1} /><span>Running to<br />Secunderabad market</span></div>}</div>
        </div>
      </section>
    </>}
    {view === 'parts' && <section className="secondary-screen"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><div className="secondary-heading"><span>PARTS RUNNER / SHOP INVENTORY</span><h2>Keep the bays moving.</h2><p>One tidy shop order for every open job &amp; live shelf stock.</p></div><div className="parts-view-grid"><div className="parts-sheet"><h3>Consolidated pick list <span>{outOfStock.size} PART TYPES · {missingPartsCount} ITEMS</span></h3>{Array.from(outOfStock, ([name, info]) => <div className="parts-view-row" key={name}><Package size={18} /><div><b>{name}</b><small>Needed for {info.plates.join(' · ')}</small></div><strong>× {info.qty}</strong><i>OUT OF STOCK</i></div>)}{outOfStock.size === 0 && <p>All parts are accounted for.</p>}<button className="ordered-button" onClick={markAllOrdered}><Check size={15} /> Mark all ordered</button></div><div className="parts-sheet order-sheet"><h3>WhatsApp shop order <MessageCircle size={18} /></h3><p>Namaste bhai, please send these parts for <b>{shopSettings.shopName}</b>:</p>{Array.from(outOfStock, ([name, info]) => <div key={name}>• {name} × {info.qty}<small>{info.plates.join(', ')}</small></div>)}<p>Let me know availability &amp; best price. Thanks!</p><div className="order-sheet-actions"><button className="ordered-button" onClick={copyOrder}><Copy size={14} /> Copy Order</button>{outOfStock.size > 0 && <a className="wa-order-link" href={buildWhatsAppUrl(shopSettings.whatsapp, partsOrderMessage)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Send on WhatsApp</a>}</div></div></div>
      {stockInventory.length > 0 && (
        <div className="stock-panel">
          <div className="stock-panel-head">
            <div>
              <Package size={16} />
              <b>Stock &amp; Bike Compatibility</b>
              <span className="stock-out-badge">{stockInventory.filter(s => !s.inStock || s.qty <= 0).length} Out of Stock</span>
              <button
                type="button"
                className="add-stock-btn"
                onClick={() => setNewPartOpen(prev => !prev)}
              >
                <Plus size={13} /> {newPartOpen ? 'Cancel' : 'Add New Part'}
              </button>
            </div>
            <div className="stock-filters">
              {(['', 'out', 'Pulsar', 'Activa', 'Apache', 'Splendor'] as const).map(filterKey => (
                <button
                  key={filterKey || 'all'}
                  type="button"
                  className={stockQuery === filterKey ? 'selected' : ''}
                  onClick={() => setStockQuery(filterKey)}
                >
                  {filterKey === '' ? 'All Parts' : filterKey === 'out' ? 'Out Only' : filterKey}
                </button>
              ))}
              <input
                type="search"
                className="stock-search-input"
                value={stockQuery === 'out' ? '' : stockQuery}
                onChange={e => setStockQuery(e.target.value)}
                placeholder="Filter part or bike..."
                aria-label="Filter stock by part or bike model"
              />
            </div>
          </div>

          {newPartOpen && (
            <form className="new-part-form" onSubmit={handleAddNewPart}>
              <input
                required
                placeholder="Part name (e.g. LED Fog Lamp)"
                value={newPartForm.name}
                onChange={e => setNewPartForm(p => ({ ...p, name: e.target.value }))}
                aria-label="New part name"
              />
              <input
                required
                type="number"
                min={1}
                max={25000}
                placeholder="Price ₹"
                value={newPartForm.price}
                onChange={e => setNewPartForm(p => ({ ...p, price: e.target.value }))}
                aria-label="New part price"
              />
              <input
                type="number"
                min={0}
                max={99}
                placeholder="Qty"
                value={newPartForm.qty}
                onChange={e => setNewPartForm(p => ({ ...p, qty: e.target.value }))}
                aria-label="New part quantity"
              />
              <input
                placeholder="Compatible bikes (comma separated)"
                value={newPartForm.compat}
                onChange={e => setNewPartForm(p => ({ ...p, compat: e.target.value }))}
                aria-label="Compatible bikes"
              />
              <input
                placeholder="Voice aliases (optional, e.g. fog light)"
                value={newPartForm.aliases}
                onChange={e => setNewPartForm(p => ({ ...p, aliases: e.target.value }))}
                aria-label="Optional voice aliases"
              />
              <button type="submit" className="ordered-button">
                <Check size={13} /> Add Part
              </button>
            </form>
          )}

          <div className="stock-table">
            <div className="stock-row stock-header">
              <span>Part Name (Voice-Synced)</span>
              <span>Qty</span>
              <span>Price (₹)</span>
              <span>Compatible Bikes</span>
              <span>Status (Syncs Parts Runner)</span>
            </div>
            {filteredStock.map((item) => (
              <div className={`stock-row ${!item.inStock || item.qty <= 0 ? 'stock-out' : ''}`} key={item.partId}>
                <div className="stock-name-cell">
                  <input
                    type="text"
                    className="stock-inline-input"
                    value={item.name}
                    onChange={e => updateStockField(item.partId, { name: e.target.value })}
                    aria-label={`Edit name for ${item.name}`}
                  />
                  {item.isCustom && (
                    <button
                      type="button"
                      className="stock-delete-btn"
                      onClick={() => deleteCustomStockPart(item.partId)}
                      title="Delete custom part"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  className="stock-qty-input"
                  value={item.qty}
                  min={0}
                  max={99}
                  onChange={e => updateStockQty(item.partId, Number.parseInt(e.target.value, 10))}
                  aria-label={`Qty for ${item.name}`}
                />
                <label className="stock-price-wrap">
                  <span>₹</span>
                  <input
                    type="number"
                    className="stock-price-input"
                    value={item.price}
                    min={10}
                    max={25000}
                    onChange={e => {
                      const val = Number.parseInt(e.target.value, 10)
                      updateStockField(item.partId, { price: Number.isFinite(val) ? val : 0 })
                    }}
                    aria-label={`Price for ${item.name}`}
                  />
                </label>
                <input
                  type="text"
                  className="stock-compat-input"
                  value={item.compatibleModels.join(', ')}
                  onChange={e =>
                    updateStockField(item.partId, {
                      compatibleModels: e.target.value
                        .split(',')
                        .map(s => s.trim())
                        .filter(Boolean),
                    })
                  }
                  aria-label={`Compatible bikes for ${item.name}`}
                />
                <button
                  type="button"
                  className={`stock-toggle ${item.inStock && item.qty > 0 ? 'in-stock' : 'out-stock'}`}
                  onClick={() => toggleStockStatus(item.partId)}
                  title="Toggle stock status (syncs with Parts Runner)"
                >
                  {item.inStock && item.qty > 0 ? <><Check size={12} /> In Stock</> : <><X size={12} /> Out of Stock</>}
                </button>
              </div>
            ))}
            {filteredStock.length === 0 && <div className="stock-empty">No matching parts or bike models found.</div>}
          </div>
        </div>
      )}
    </section>}
    {view === 'log' && <section className="secondary-screen"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><div className="secondary-heading"><span>VOICE LOG / THIS SHIFT</span><h2>Every word, accounted for.</h2><p>A live trail of the commands moving your workshop.</p></div><div className="voice-log">{activity.map((entry, i) => <div className="log-row" key={`${entry.time}-${i}`}><span>{String(i + 1).padStart(2, '0')}</span><time>{entry.time}</time><div><b>{entry.title}</b><small>{entry.text}</small></div><CheckCircle2 size={16} /></div>)}</div></section>}
    {view === 'memory' && <section className="secondary-screen memory-screen"><div className="memory-toolbar"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><button type="button" className="reset-demo-btn" onClick={resetDemo}><RotateCcw size={13} /> Reset Demo</button></div><div className="secondary-heading"><span>GARAGE MEMORY / RECORDS VAULT</span><h2>Every visit, kept in view.</h2><p>A live record of every vehicle, repair, approval and payment.</p></div><div className="vault-summary"><span><b>{jobs.length}</b> VEHICLES</span><span><b>{unpaidJobs.length}</b> OPEN BAYS</span><span><b>{money(jobs.reduce((sum, record) => sum + total(record), 0))}</b> RECORDED TOTAL</span></div><label className="vault-search"><History size={18} /><input value={memoryQuery} onChange={e => setMemoryQuery(e.target.value)} placeholder="Search 4-digit plate, vehicle model, or customer name" aria-label="Search garage memory" /><span>LIVE SEARCH</span></label><div className="memory-filters">{(['All Records', 'Active Bays', 'Paid Bills', 'Past Service History'] as MemoryFilter[]).map(filter => <button key={filter} className={memoryFilter === filter ? 'selected' : ''} onClick={() => setMemoryFilter(filter)}>{filter}{filter === 'All Records' && <b>{jobs.length}</b>}</button>)}</div><div className="memory-records">{filteredRecords.map(record => { const floorIdx = floorJobs.findIndex(candidate => candidate.plate === record.plate); const history = serviceHistory[record.plate] ?? { lastOil: record.visit, visits: [`${record.visit} · Service visit recorded`] }; const isOpen = openRecord === record.plate; return <article className="memory-record" key={record.plate}><div className="memory-record-head"><Plate value={record.plate} /><div><h3>{record.model}</h3><p>{record.customer} · Last visit {record.visit}</p></div><span className={`record-badge ${record.paid ? 'record-paid' : ''}`}>{record.paid ? 'PAID' : record.status.toUpperCase()}</span></div><div className="record-facts"><span><small>LAST OIL CHANGE</small><b>{history.lastOil}</b></span><span><small>VISITS IN RECORD</small><b>{history.visits.length}</b></span><span><small>ITEMIZED TOTAL</small><b>{money(total(record))}</b></span></div><div className="record-job"><div><b>Current job card</b><span>{record.items.map(item => `${item.name} ${money(item.price)}${item.ordered ? ' · Ordered' : item.stock ? ' · To order' : ''}`).join(' · ')}</span></div><strong>{money(total(record))}</strong></div>{isOpen && <div className="record-history"><b>Service history &amp; activity</b>{history.visits.map(visit => <div key={visit}><Clock3 size={14} />{visit}</div>)}{activity.filter(entry => entry.text.includes(record.plate)).slice(0, 4).map((entry, index) => <div key={`${entry.time}-${index}`}><Clock3 size={14} /><time>{entry.time}</time>{entry.title} · {entry.text}</div>)}<div><CheckCircle2 size={14} />{record.status} job · {record.items.length} line items · {money(total(record))}</div>{record.paid && <div><CheckCircle2 size={14} />Bill paid · {record.paidAt ?? record.visit}</div>}</div>}<div className="record-actions"><button onClick={() => setOpenRecord(isOpen ? null : record.plate)}>{isOpen ? 'Hide full record' : 'View full history'} <ArrowRight size={13} /></button>{!record.paid && floorIdx >= 0 && <button onClick={() => { setSelected(floorIdx); setView('floor') }}>Open active bay <ArrowRight size={13} /></button>}</div></article> })}{filteredRecords.length === 0 && <div className="empty-records"><History size={22} /><b>No matching garage records</b><span>Try a plate number, model, or customer name.</span></div>}</div></section>}
    {view === 'admin' && <section className="secondary-screen admin-screen"><div className="memory-toolbar"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><button type="button" className="reset-demo-btn" onClick={resetDemo}><RotateCcw size={13} /> Reset Defaults</button></div><div className="secondary-heading"><span>ADMIN / SHOP SETTINGS</span><h2>Your garage, your rules.</h2><p>Edit shop identity, UPI handle, WhatsApp number, and default labour rate.</p></div><div className="admin-grid"><form className="admin-form" onSubmit={e => { e.preventDefault(); try { window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(shopSettings)) } catch { /* ignore */ }; feedback('Settings saved — QR & WhatsApp updated'); speak('Settings save ho gayi') }}><div className="admin-field"><label htmlFor="adm-shop">Shop Name</label><input id="adm-shop" value={shopSettings.shopName} onChange={e => setShopSettings(p => ({ ...p, shopName: e.target.value }))} placeholder="Balaji Two-Wheeler Works" /></div><div className="admin-field"><label htmlFor="adm-upi">UPI ID (QR Handle)</label><input id="adm-upi" value={shopSettings.upiId} onChange={e => setShopSettings(p => ({ ...p, upiId: e.target.value }))} placeholder="yourshop@upi" /></div><div className="admin-field-row"><div className="admin-field"><label htmlFor="adm-mech">Mechanic Name</label><input id="adm-mech" value={shopSettings.mechName} onChange={e => setShopSettings(p => ({ ...p, mechName: e.target.value }))} placeholder="Ustaad" /></div><div className="admin-field"><label htmlFor="adm-labour">Default Labour Rate (₹)</label><input id="adm-labour" type="number" min={50} max={5000} value={shopSettings.defaultLabourRate} onChange={e => setShopSettings(p => ({ ...p, defaultLabourRate: Number.parseInt(e.target.value, 10) || 350 }))} /></div></div><div className="admin-field"><label htmlFor="adm-wa">WhatsApp / Phone Number</label><input id="adm-wa" type="tel" value={shopSettings.whatsapp} onChange={e => setShopSettings(p => ({ ...p, whatsapp: e.target.value }))} placeholder="919876543210 (optional country code)" /><small>Prefills recipient in WhatsApp share; leave blank to pick contact on WhatsApp.</small></div><button type="submit" className="admin-save"><Check size={15} /> Save Settings</button></form><aside className="admin-preview-card"><span>LIVE CUSTOMER BILL PREVIEW</span><h3>{shopSettings.shopName || DEFAULT_SHOP_SETTINGS.shopName}</h3><p>Mechanic: {shopSettings.mechName || 'Ustaad'} · Default Labour: {money(shopSettings.defaultLabourRate)}</p><div className="admin-qr-wrap"><QrCode value={paymentLink(floorJobs[0] ?? seedJobs[0], total(floorJobs[0] ?? seedJobs[0]), shopSettings)} size={132} /></div><b>{shopSettings.upiId || DEFAULT_SHOP_SETTINGS.upiId}</b><small>Saved locally &amp; synced live across open browser tabs via BroadcastChannel.</small></aside></div></section>}
    {(isListening || wakeTriggered || interimTranscript.trim().length > 0) && (
      <section className="live-transcript-tray" aria-live="polite" aria-label="Live spoken transcript">
        <div className="transcript-tray-head">
          <div className="transcript-status">
            <span className="handsfree-dot" />
            <strong>{wakeTriggered ? 'Ustaad Heard! Listening...' : 'Listening...'}</strong>
            {silenceSecondsLeft !== null && (
              <span className="transcript-countdown">Auto-send in {silenceSecondsLeft.toFixed(1)}s</span>
            )}
          </div>
          <div className="transcript-tray-actions">
            <button type="button" className="tray-send-btn" onClick={submitNow} disabled={!interimTranscript.trim()}>
              <Send size={12} /> Send Now
            </button>
            <button type="button" className="tray-cancel-btn" onClick={cancelListening}>
              <X size={12} /> Cancel
            </button>
          </div>
        </div>
        <div className="transcript-tray-body" ref={transcriptBodyRef}>
          {interimTranscript ? (
            <p>{interimTranscript}</p>
          ) : (
            <em>Speak your Hinglish, Telugu, Hindi, or English workshop command…</em>
          )}
        </div>
      </section>
    )}
    {pendingVoiceConfirm && (
      <section
        className={`voice-confirm-bar ${isListening ? 'with-tray' : ''}`}
        role="alertdialog"
        aria-label="Confirm voice action"
      >
        <div className="voice-confirm-copy">
          <span className="voice-confirm-badge">CONFIRM VOICE ACTION</span>
          <strong>{pendingVoiceConfirm.summary}</strong>
          <small>Say &ldquo;Yes&rdquo; / &ldquo;Haan&rdquo; to confirm or &ldquo;No&rdquo; / &ldquo;Cancel&rdquo; to abort</small>
        </div>
        <div className="voice-confirm-actions">
          <button
            type="button"
            className="tray-send-btn"
            onClick={() => executePendingVoiceConfirm(pendingVoiceConfirm)}
          >
            <Check size={13} /> Confirm
          </button>
          <button
            type="button"
            className="tray-cancel-btn"
            onClick={() => {
              setPendingVoiceConfirm(null)
              feedback('Action cancelled — bill unchanged')
              speakRef.current('Cancel kar diya')
            }}
          >
            <X size={13} /> Cancel
          </button>
        </div>
      </section>
    )}
    <footer className="voice-dock">
      <div className="mic-side">
        <button
          type="button"
          className={`mic-button ${isListening ? 'listening' : ''}`}
          onClick={toggleListening}
        >
          <Mic size={17} />
          {isListening ? 'Listening…' : 'Tap to Speak'}
        </button>
        <button
          type="button"
          className={`handsfree-btn ${handsFreeEnabled ? (isListening ? 'capturing' : 'standby') : ''
            }`}
          onClick={() => {
            const turningOn = !handsFreeEnabled
            toggleHandsFree()
            feedback(
              turningOn
                ? "Hands-free ON — say 'Ustaad' anytime"
                : 'Hands-free standby stopped',
            )
          }}
          aria-pressed={handsFreeEnabled}
          title="Keep mic on standby for wake word 'Ustaad'"
        >
          {handsFreeEnabled ? (
            <>
              <span className="handsfree-dot" />
              <span>
                {isListening
                  ? wakeTriggered
                    ? 'Ustaad Heard! Listening...'
                    : 'Ustaad Active'
                  : needsGestureUnlock
                    ? 'Click anywhere once to unlock mic'
                    : "Listening for 'Ustaad'..."}
              </span>
            </>
          ) : (
            <>
              <Radio size={13} />
              <span>Hands-Free: Say &apos;Ustaad&apos;</span>
            </>
          )}
        </button>
        {(!isListening && !isStandby) || micError ? (
          <button
            type="button"
            className="rearm-mic-btn"
            onClick={() => {
              rearmMic()
              feedback('Mic re-armed for voice commands')
            }}
            title="Recover microphone if another tab or app grabbed audio focus"
          >
            <RotateCcw size={12} /> Re-arm Mic
          </button>
        ) : null}
        <div className={`waveform ${isListening ? '' : isStandby ? 'standby' : 'idle'}`} aria-hidden="true">
          {[9, 17, 26, 13, 22, 9, 16, 25, 12, 19].map((height, i) => <i key={i} style={{ height }} />)}
        </div>
        <button
          type="button"
          className={`tts-toggle ${ttsEnabled ? '' : 'muted'}`}
          onClick={() => {
            const next = toggleTts()
            feedback(next ? 'Voice replies unmuted' : 'Voice replies muted')
          }}
          aria-label={ttsEnabled ? 'Mute voice replies' : 'Unmute voice replies'}
          title={ttsEnabled ? 'Mute voice replies' : 'Unmute voice replies'}
        >
          {ttsEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>
      </div>
      <div className="dictation-box">
        <input
          aria-label="Voice command"
          value={isListening && interimTranscript ? interimTranscript : dictation}
          onChange={e => {
            if (!isListening) setDictation(e.target.value)
          }}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              runCommand(dictation)
            }
          }}
          placeholder={
            isStandby
              ? "Say 'Ustaad' followed by your command..."
              : 'Speak via Wispr Flow or tap mic…'
          }
        />
        {micError ? (
          <small className="mic-error-text">{micError}</small>
        ) : isListening ? (
          <small>
            {wakeTriggered ? 'Ustaad Heard! Listening... ' : 'Listening... '}
            pause 4.5s or say &apos;done&apos; / &apos;bas&apos; to send
            {silenceSecondsLeft !== null ? ` (${silenceSecondsLeft.toFixed(1)}s)` : ''}
          </small>
        ) : isStandby ? (
          <small>Standby active ({VOICE_LANGUAGE_LOCALE[language]}) — say &ldquo;Ustaad&rdquo; or &ldquo;ఉస్తాద్&rdquo; to start</small>
        ) : needsGestureUnlock ? (
          <small>Hands-free armed — click anywhere once to unlock mic for &ldquo;Ustaad&rdquo; wake word</small>
        ) : (
          <small>“add clutch plate ₹850”, “TS 09 4421 approved”, “pe kar diya”</small>
        )}
        <button type="button" aria-label="Send voice command" onClick={() => runCommand(dictation)}>
          <Send size={16} />
        </button>
      </div>
      <div className="quick-tests">
        <button type="button" onClick={() => runCommand('TS09 8877 Pulsar 150, front brake pad khatam, engine oil, labour 300')}><Plus size={12} /> Create Pulsar Card</button>
        <button type="button" onClick={() => runCommand('4421 pichli baar oil kab badla tha')}><Clock3 size={12} /> Recall 4421 History</button>
        <button type="button" onClick={() => runCommand('350 nahi labour 450 karo')}><Wrench size={12} /> Fix: 350→450</button>
        <button type="button" onClick={() => runCommand('clutch plate jal gaya 850 add karo')}><Plus size={12} /> Clutch Plate ₹850</button>
        <button type="button" onClick={() => runCommand('uhh... khrr... brake maybe 50 rupees?')}><CircleHelp size={12} /> Noisy Input Test</button>
      </div>
      <div className="dock-status">
        <Mic size={13} />
        <span>
          {isListening ? 'Mic live' : isStandby ? 'Wake standby' : 'Mic standby'} · {VOICE_LANGUAGE_LOCALE[language]}
          <br />
          {engineStatus.mode === 'hybrid' ? 'Hybrid Engine' : 'Local Engine'}
        </span>
      </div>
    </footer>
    {toast && <div role="status" className="toast"><CheckCircle2 size={16} />{toast}</div>}
  </div>
  { paymentJob && <div className="payment-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setPaymentPlate(null) }}><section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-view-title" tabIndex={-1}><div className="memory-toolbar"><button className="back-workshop payment-back" autoFocus onClick={() => setPaymentPlate(null)}><ArrowRight size={15} /> Back to Workshop</button><a className="wa-order-link" href={buildCustomerLivePath(paymentJob.plate)} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> Open Live Customer Link</a></div><div className="payment-dialog-heading"><span>CUSTOMER WHATSAPP / UPI PAY VIEW</span><h2 id="payment-view-title">{paymentJob.status === 'Approved' ? 'Final itemized bill' : 'Customer estimate'}</h2><p>{paymentJob.customer}{paymentJob.customerPhone ? ` (+91 ${paymentJob.customerPhone})` : ''} · {paymentJob.model} · {paymentJob.plate}</p></div><div className="payment-detail-card"><div className="payment-shop">{shopSettings.shopName} <small>Secunderabad · Customer copy</small></div>{paymentJob.status === 'Approved' ? <><div className="payment-bill-title"><CheckCircle2 size={17} /> FINAL ITEMIZED BILL</div><div className="payment-line-items">{paymentJob.items.map((item, index) => <div key={`${item.name}-${index}`}><span>{item.name}<small>{item.detail}</small></span><b>{money(item.price)}</b></div>)}</div><div className="payment-total"><b>Total due</b><strong>{money(paymentBill)}</strong></div><QrCode value={paymentLink(paymentJob, paymentBill, shopSettings)} size={180} /><div className="payment-upi">SCAN TO PAY WITH ANY UPI APP · {shopSettings.upiId}</div><button className={`paid-button payment-paid ${paymentJob.paid ? 'paid' : ''}`} onClick={() => markJobPaid(paymentJob)}>{paymentJob.paid ? <><CheckCircle2 size={15} /> PAID · THANK YOU</> : <>Mark Paid <ArrowRight size={14} /></>}</button></> : <><div className="estimate-bubble payment-estimate"><b>WhatsApp estimate · {money(paymentBill)}</b>{paymentJob.items.map((item, index) => <span key={`${item.name}-${index}`}>{item.name} · {money(item.price)}{item.status === 'approval' ? ' · pending approval' : ''}</span>)}</div><div className="payment-total"><b>Estimated total</b><strong>{money(paymentBill)}</strong></div><button className="approve-estimate payment-approve" onClick={() => approveJob(paymentJob)}><Check size={15} /> Approve estimate <ArrowRight size={15} /></button><small className="whatsapp-sync">Customer Live Sync via WhatsApp</small></>}</div><p className="payment-hint">UPI: {shopSettings.upiId} · replace in Admin Settings. Press Esc or click outside to return to the active bay.</p></section></div> }
  { whatsappShare && <div className="payment-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setWhatsappShare(null) }}><section className="payment-dialog wa-dialog" role="dialog" aria-modal="true" aria-labelledby="wa-share-title" tabIndex={-1}><button className="back-workshop payment-back" autoFocus onClick={() => setWhatsappShare(null)}><ArrowRight size={15} /> Back to Workshop</button><div className="payment-dialog-heading"><span>REAL WHATSAPP ESTIMATE SHARE</span><h2 id="wa-share-title">Send to {whatsappShare.customer}</h2><p>{whatsappShare.model} · {whatsappShare.plate} · {money(whatsappShare.bill)}</p></div><div className="payment-detail-card"><div className="admin-field"><label htmlFor="wa-phone-override">Customer WhatsApp Number (10-digit Indian auto-adds +91)</label><input id="wa-phone-override" type="tel" value={whatsappShare.phone} onChange={e => setWhatsappShare(prev => prev ? { ...prev, phone: e.target.value } : null)} placeholder="e.g. 9876543210 or leave blank to pick contact" /></div><pre className="wa-preview-box">{whatsappShare.message}</pre><div className="wa-share-actions"><a className="wa-open-btn" href={buildWhatsAppUrl(whatsappShare.phone, whatsappShare.message)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> Open WhatsApp ({normalizeIndianWhatsApp(whatsappShare.phone) || 'pick contact'})</a><button type="button" className="wa-copy-btn" onClick={async () => { await navigator.clipboard?.writeText(whatsappShare.message); feedback('WhatsApp estimate copied to clipboard') }}><Copy size={14} /> Copy Message</button><a className="wa-copy-btn" href={buildCustomerLivePath(whatsappShare.plate)} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Open Live Customer Link</a></div></div></section></div> }
  </main >
}
