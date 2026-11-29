'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bike, Check, CheckCircle2, CircleHelp, Clock3, Copy, History, MessageCircle, Mic, Package, Plus, Radio, RotateCcw, Send, ShoppingBag, Sparkles, Volume2, VolumeX, Wrench, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { parseVoiceCommand } from '@/lib/voiceParser'
import { useVoiceIO, VOICE_LANGUAGE_LOCALE, type VoiceLanguage } from '@/hooks/useVoiceIO'

type LineItem = { name: string; detail: string; price: number; category?: 'part' | 'labour'; status?: 'approval' | 'confirm'; stock?: boolean; ordered?: boolean }
type Job = { plate: string; model: string; customer: string; initials: string; status: 'Pending Approval' | 'Draft' | 'Approved'; items: LineItem[]; km: string; color: string; visit: string; paid?: boolean; paidAt?: string }
type LogEntry = { time: string; title: string; text: string }
type MemoryFilter = 'All Records' | 'Active Bays' | 'Paid Bills' | 'Past Service History'

const STORAGE_KEYS = {
  jobs: 'ustaadvoice:jobs:v1',
  activity: 'ustaadvoice:activity:v1',
  selected: 'ustaadvoice:selected:v1',
} as const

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
  { plate: 'TS 09 4421', model: 'Bajaj Pulsar 150', customer: 'Ramesh Yadav', initials: 'RY', status: 'Pending Approval', km: '28,450 km', color: 'orange', visit: '12 Aug 2024', items: [{ name: 'Engine oil · 20W-50', detail: '1.2 L · Motul 5100', price: 650, category: 'part', stock: false }, { name: 'Labour · General service', detail: 'Oil change, chain clean & tune', price: 400, category: 'labour' }, { name: 'Clutch Plate Kit', detail: 'Added during repair · 4:18 PM', price: 850, category: 'part', status: 'approval', stock: true }] },
  { plate: 'KA 01 8820', model: 'Honda Activa 6G', customer: 'Priya Nair', initials: 'PN', status: 'Draft', km: '12,820 km', color: 'blue', visit: '04 Jun 2024', items: [{ name: 'Brake shoe · rear', detail: 'OEM · 1 set', price: 680, category: 'part', stock: true }, { name: 'Labour · Brake service', detail: 'Clean & adjust rear brake', price: 300, category: 'labour' }, { name: 'Rattle / noise check', detail: 'Voice note: “maybe 50 rupees?”', price: 50, category: 'labour', status: 'confirm' }] },
  { plate: 'MH 12 3104', model: 'TVS Apache RTR 160', customer: 'Imran Shaikh', initials: 'IS', status: 'Approved', km: '19,120 km', color: 'green', visit: '22 Jul 2024', items: [{ name: 'Air filter', detail: 'TVS genuine · 1 pc', price: 280, category: 'part', stock: true }, { name: 'Labour · Filter change', detail: 'Inspect & replace', price: 400, category: 'labour' }] },
]
const total = (job: Job) => job.items.reduce((sum, item) => sum + item.price, 0)
const money = (n: number) => `₹${n.toLocaleString('en-IN')}`
const paymentLink = (job: Job, amount: number) => 'upi://pay?pa=balajiworks@upi&pn=Balaji%20Two-Wheeler%20Works&am=' + amount.toFixed(2) + '&cu=INR&tn=' + encodeURIComponent('Service ' + job.plate)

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
  const [view, setView] = useState<'floor' | 'parts' | 'log' | 'memory'>('floor')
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
  const toastTimerRef = useRef<number | null>(null)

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

  // Load persisted localStorage state asynchronously after mount (SSR-safe & ESLint clean)
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      try {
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
      } catch {
        // Ignore malformed localStorage entries
      } finally {
        if (!cancelled) setStorageReady(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Persist changes to localStorage
  useEffect(() => {
    if (!storageReady) return
    try {
      window.localStorage.setItem(STORAGE_KEYS.jobs, JSON.stringify(jobs))
      window.localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(activity))
      window.localStorage.setItem(STORAGE_KEYS.selected, String(selected))
    } catch {
      // Ignore storage quota errors
    }
  }, [jobs, activity, selected, storageReady])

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

  const runCommand = useCallback(
    (command: string) => {
      const trimmed = command.trim()
      if (!trimmed) return
      setDictation('')

      const parsed = parseVoiceCommand(trimmed, job?.plate)

      // Non-blocking hybrid cloud sync check if configured
      if (engineStatus.configured) {
        void fetch('/api/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed, activePlate: job?.plate }),
        }).catch(() => { })
      }

      switch (parsed.intent) {
        case 'CREATE_JOB_CARD': {
          const normalizedTarget = parsed.plate.replace(/\s+/g, '').toLowerCase()
          const existingFloorIdx = floorJobs.findIndex(
            (j) => j.plate.replace(/\s+/g, '').toLowerCase() === normalizedTarget,
          )
            if (existingFloorIdx >= 0) {
              setSelected(existingFloorIdx)
              setView('floor')
              const reply = `Focused existing card for ${floorJobs[existingFloorIdx].plate}`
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
              stock: item.stock || undefined,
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
          const target = findActiveJob(parsed.plate)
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
            updateJobByPlate(targetJob.plate, (j) => ({
              ...j,
              items: j.items.filter((_, i) => i !== itemIdx),
            }))
            setSelected(target.activeIdx)
            addActivity('Estimate item removed', withPlateOnce(removed.name, targetJob.plate))
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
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
                stock: item.stock || undefined,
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
          const target = findActiveJob(parsed.plate)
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
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
          } else if (parsed.action === 'APPROVE_ESTIMATE') {
            updateJobByPlate(targetJob.plate, (j) => ({
              ...j,
              status: 'Approved',
              items: j.items.map((item) =>
                item.status === 'approval'
                  ? { ...item, status: undefined, detail: 'Approved by customer' }
                  : item,
              ),
            }))
            setSelected(target.activeIdx)
            addActivity('Estimate approved', `${money(targetBill)} · ${targetJob.plate}`)
            feedback(parsed.spokenReply)
            speakRef.current(parsed.spokenReply)
          } else {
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
            setSelected(target.activeIdx)
            addActivity('Bill marked paid', `${money(targetBill)} · ${targetJob.plate}`)
            feedback(`${targetJob.plate} paid (${money(targetBill)}) — saved in Garage Memory`)
            speakRef.current(`${targetJob.plate} payment received, ${targetBill} rupees`)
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
      feedback,
      findActiveJob,
      floorJobs,
      job,
      jobs,
      updateJobByPlate,
    ],
  )

  const handleWakeDetected = useCallback(() => {
    feedback('Ustaad sun raha hai — command bolo...')
  }, [feedback])

  const {
    isListening,
    isStandby,
    handsFreeEnabled,
    interimTranscript,
    silenceSecondsLeft,
    micError,
    ttsEnabled,
    toggleTts,
    toggleListening,
    toggleHandsFree,
    speak,
  } = useVoiceIO({
    language,
    onFinalTranscript: runCommand,
    onWakeWordDetected: handleWakeDetected,
  })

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
            current.plates.push(j.plate)
            map.set(i.name, current)
          }),
      )
    return map
}, [unpaidJobs])

  const missingParts = unpaidJobs.flatMap((j) =>
  j.items.filter((i) => i.stock).map((i) => `${i.name} — ${j.plate}`),
)

  useEffect(() => { const updateMotion = (angle: number) => { document.documentElement.style.setProperty('--motion', `${angle}deg`); document.documentElement.style.setProperty('--counter-motion', `${-angle}deg`) }; const move = (event: MouseEvent) => updateMotion(event.clientX * 0.08 + window.scrollY * 0.5); const scroll = () => updateMotion(window.scrollY * 0.5); window.addEventListener('mousemove', move, { passive: true }); window.addEventListener('scroll', scroll, { passive: true }); return () => { window.removeEventListener('mousemove', move); window.removeEventListener('scroll', scroll) } }, [])
  useEffect(() => { if (!paymentPlate) return; const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setPaymentPlate(null) }; document.addEventListener('keydown', onKeyDown); return () => document.removeEventListener('keydown', onKeyDown) }, [paymentPlate])

  const approveJob = (targetJob: Job) => {
    const targetBill = total(targetJob)
    updateJobByPlate(targetJob.plate, (j) => ({
      ...j,
      status: 'Approved',
      items: j.items.map((item) =>
        item.status === 'approval'
          ? { ...item, status: undefined, detail: 'Approved by customer' }
          : item,
      ),
    }))
    addActivity('Estimate approved', `${money(targetBill)} · ${targetJob.plate}`)
    feedback('Estimate approved · final bill is ready')
    speak(`${targetJob.plate} estimate approved, ${targetBill} rupees`)
  }

  const markJobPaid = (targetJob: Job) => {
    if (targetJob.paid) return
    const targetBill = total(targetJob)
    const paidTime = new Date().toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    })
    updateJobByPlate(targetJob.plate, (current) => ({
      ...current,
      status: 'Approved',
      paid: true,
      paidAt: paidTime,
    }))
    setSessionPaidPlates((prev) =>
      prev.includes(targetJob.plate) ? prev : [...prev, targetJob.plate],
    )
    addActivity('Bill marked paid', `${money(targetBill)} · ${targetJob.plate}`)
    feedback(`${targetJob.plate} paid — saved in Garage Memory`)
    speak(`${targetJob.plate} payment received, ${targetBill} rupees`)
  }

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
    addActivity('Parts marked ordered', affectedPlates || 'No parts pending')
    feedback('All listed parts marked as ordered')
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
    try {
      window.localStorage.removeItem(STORAGE_KEYS.jobs)
      window.localStorage.removeItem(STORAGE_KEYS.activity)
      window.localStorage.removeItem(STORAGE_KEYS.selected)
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
  const copyOrder = async () => { await navigator.clipboard?.writeText(`Balaji Two-Wheeler Works — Parts order\n${Array.from(outOfStock, ([name, info]) => `${name} × ${info.qty} (${info.plates.join(', ')})`).join('\n')}`); feedback('Parts order copied to clipboard') }

  return <main className="editorial-app">
    <div className="page-shell">
      <header className="masthead">
        <div className="masthead-main">
          <div className="brand-lockup"><div className="brand-seal"><WheelMark className="seal-wheel" /></div><div><div className="brand-title">UstaadVoice</div><div className="brand-subtitle">by Balaji Two-Wheeler Works · Secunderabad</div></div></div>
          <nav className="main-nav" aria-label="Main navigation"><button className={view === 'floor' ? 'active' : ''} onClick={() => setView('floor')}>Workshop</button><button className={view === 'parts' ? 'active' : ''} onClick={() => setView('parts')}>Parts Runner <span className="nav-count">{missingParts.length}</span></button><button className={view === 'log' ? 'active' : ''} onClick={() => setView('log')}>Voice Log</button><button className={view === 'memory' ? 'active' : ''} onClick={() => { setView('memory'); setMemory(false) }}>Garage Memory</button></nav>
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
          <div className={`bay-accordion ${selected === partsBayIndex ? 'parts-expanded' : ''}`}>
              {
                floorJobs.map((j, i) => {
                  const jBill = total(j)
                  return <div key={j.plate} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(i) } }} className={`bay-card ${selected === i ? 'expanded' : 'collapsed'} ${j.color}`} onClick={() => { setSelected(i) }} aria-expanded={selected === i}>
              <div className="bay-card-head"><span className="bay-number">0{i + 1}{selected === i && <small> · ACTIVE BAY</small>}</span><span className="bay-card-state">{selected === i ? (j.paid ? <span className="status status-approved"><i />Paid</span> : <StatusPill status={j.status}/>) : null}</span></div>
                  {
                    selected === i ? <div className="expanded-bay">
                      <div className="expanded-main"><div className="vehicle-row"><Plate value={j.plate} /><strong>{j.model} <span>· {j.customer}</span></strong><small>{j.status === 'Pending Approval' ? '10:15 AM' : j.km}</small></div>
                        {memory && <div className="memory-note"><History size={15} /><span><b>Garage Memory:</b> Last Engine Oil changed {serviceHistory[j.plate]?.lastOil ?? j.visit} · Chain Slack Adjusted</span><button onClick={e => { e.stopPropagation(); setOpenRecord(j.plate); setView('memory') }}>View Full Record <ArrowRight size={12} /></button><button aria-label="Hide garage memory note" onClick={() => setMemory(false)}><X size={13} /></button></div>}
                        <div className="job-slip"><div className="slip-caption"><span>PARTS &amp; LABOUR</span><span>QTY&nbsp;&nbsp;&nbsp; AMOUNT</span></div>{j.items.map((item, idx) => <div className={`slip-row ${item.status ? 'slip-attention' : ''}`} key={`${item.name}-${idx}`}><div className="slip-name"><span>{item.name}</span>{item.status === 'approval' && <small className="needs-approval">{money(item.price)} · Needs Approval</small>}{item.status === 'confirm' && <small className="confirm-price">Confirm Price? <button onClick={e => { e.stopPropagation(); confirmPrice(j, idx) }} aria-label="Confirm price"><Check size={12} /></button><button onClick={e => { e.stopPropagation(); removeItem(j, idx) }} aria-label="Remove item"><X size={12} /></button></small>}</div><small className="slip-meta">{item.detail}{item.ordered && <b className="ordered-tag"> · ORDERED</b>}{item.stock && <b className="order-needed-tag"> · NEEDS ORDER</b>}</small><b>{money(item.price)}</b></div>)}<div className="slip-total"><strong>Total</strong><b>{money(jBill)}</b></div></div>
                        <div className="expanded-actions"><button className="send-estimate" onClick={e => { e.stopPropagation(); addActivity('Estimate sent', `WhatsApp estimate · ${j.customer} · ${j.plate}`); feedback(`Estimate sent to ${j.customer} on WhatsApp`) }}><MessageCircle size={15} /> Send Estimate</button><button className="send-parts" onClick={e => { e.stopPropagation(); setView('parts'); feedback('Parts required added to runner') }}><ShoppingBag size={15} /> Parts Runner</button></div>
                      </div>
                      <div className="phone-card" role="group" aria-label="Customer estimate and payment card. Activate to expand." tabIndex={0} onClick={e => { if (!(e.target instanceof Element) || !e.target.closest('button')) setPaymentPlate(j.plate) }} onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); setPaymentPlate(j.plate) } }} onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--tilt-x', `${((e.clientY - r.top) / r.height - .5) * -6}deg`); e.currentTarget.style.setProperty('--tilt-y', `${((e.clientX - r.left) / r.width - .5) * 7}deg`) }} onMouseLeave={e => { e.currentTarget.style.setProperty('--tilt-x', '0deg'); e.currentTarget.style.setProperty('--tilt-y', '0deg') }}>
                        <button className="expand-payment" onClick={e => { e.stopPropagation(); setPaymentPlate(j.plate) }}>Expand / Full Pay View <ArrowRight size={11} /></button>
                        <div className="phone-identity"><span>{j.customer} · {j.plate}</span><small>Balaji Two-Wheeler Works</small></div>
                        {j.status === 'Approved' ? <div className="final-bill"><div className="bill-title"><CheckCircle2 size={17} /><span>FINAL ITEMIZED BILL</span></div><h3>{money(jBill)}</h3><div className="final-lines">{j.items.map((item, idx) => <div key={idx}><span>{item.name}</span><b>{money(item.price)}</b></div>)}</div><QrCode value={paymentLink(j, jBill)} /><span className="upi-label">SCAN TO PAY · balajiworks@upi</span><button className={`paid-button ${j.paid ? 'paid' : ''}`} onClick={e => { e.stopPropagation(); markJobPaid(j) }}>{j.paid ? <><CheckCircle2 size={14} /> PAID · THANK YOU</> : <>Mark Paid <ArrowRight size={13} /></>}</button></div> : <><div className="estimate-bubble"><span>Estimate: {money(jBill)}</span><div className="estimate-details">{j.items.map((item, idx) => <span key={idx}>{item.name} · {money(item.price)}</span>)}</div></div><button className="approve-estimate" onClick={e => { e.stopPropagation(); approveJob(j) }}><Check size={14} /> Approve {money(jBill)}<CheckCircle2 size={14} /></button><small className="whatsapp-sync">Customer Live Sync via WhatsApp</small></>}
                      </div>
                    </div> : <div className="collapsed-content"><div className="collapsed-name"><strong>{j.plate} · {j.model}</strong><span>{j.status} · {j.customer}</span></div><div className={`vehicle-sketch sketch-${j.color}`}><Bike size={68} strokeWidth={1.2} /><span>{j.items.length} items · {money(jBill)}</span></div></div>
                  }
            </div>
            })}
          <div role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(partsBayIndex) } }} className={`bay-card parts-bay ${selected === partsBayIndex ? 'expanded' : 'collapsed'}`} onClick={() => setSelected(partsBayIndex)} aria-expanded={selected === partsBayIndex}><div className="bay-card-head"><span className="bay-number">0{partsBayIndex + 1}{selected === partsBayIndex && <small> · PARTS RUNNER</small>}</span>{selected !== partsBayIndex && <span className="parts-card-label">PARTS RUNNER<br />{missingParts.length} Pending</span>}</div>{selected === partsBayIndex ? <div className="parts-bay-content"><div className="parts-inline-list">{Array.from(outOfStock, ([name, info]) => <div className="inline-part" key={name}><Package size={17} /><span><b>{name}</b><small>{info.plates.join(' · ')}</small></span><strong>× {info.qty}</strong></div>)}{outOfStock.size === 0 && <p>All parts ordered. Bays are ready to roll.</p>}</div><div className="inline-order"><b>WhatsApp shop order</b><p>Namaste bhai, please send these parts for Balaji Two-Wheeler Works:</p>{Array.from(outOfStock, ([name, info]) => <span key={name}>• {name} × {info.qty} · {info.plates.join(', ')}</span>)}<div><button onClick={e => { e.stopPropagation(); copyOrder() }}><Copy size={13} /> Copy Order</button><button onClick={e => { e.stopPropagation(); markAllOrdered() }}><Check size={13} /> Mark Ordered</button></div></div></div> : <div className="parts-bay-teaser"><Package size={56} strokeWidth={1.1} /><span>Running to<br />Secunderabad market</span></div>}</div>
        </div>
      </section>
    </>}
    {view === 'parts' && <section className="secondary-screen"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><div className="secondary-heading"><span>PARTS RUNNER / SHOP INVENTORY</span><h2>Keep the bays moving.</h2><p>One tidy shop order for every open job.</p></div><div className="parts-view-grid"><div className="parts-sheet"><h3>Consolidated pick list <span>{outOfStock.size} PART TYPES · {missingParts.length} ITEMS</span></h3>{Array.from(outOfStock, ([name, info]) => <div className="parts-view-row" key={name}><Package size={18} /><div><b>{name}</b><small>Needed for {info.plates.join(' · ')}</small></div><strong>× {info.qty}</strong><i>OUT OF STOCK</i></div>)}{outOfStock.size === 0 && <p>All parts are accounted for.</p>}<button className="ordered-button" onClick={markAllOrdered}><Check size={15} /> Mark all ordered</button></div><div className="parts-sheet order-sheet"><h3>WhatsApp shop order <MessageCircle size={18} /></h3><p>Namaste bhai, please send these parts for <b>Balaji Two-Wheeler Works</b>:</p>{Array.from(outOfStock, ([name, info]) => <div key={name}>• {name} × {info.qty}<small>{info.plates.join(', ')}</small></div>)}<p>Let me know availability &amp; best price. Thanks!</p><button className="ordered-button" onClick={copyOrder}><Copy size={14} /> Copy Order</button></div></div></section>}
    {view === 'log' && <section className="secondary-screen"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><div className="secondary-heading"><span>VOICE LOG / THIS SHIFT</span><h2>Every word, accounted for.</h2><p>A live trail of the commands moving your workshop.</p></div><div className="voice-log">{activity.map((entry, i) => <div className="log-row" key={`${entry.time}-${i}`}><span>{String(i + 1).padStart(2, '0')}</span><time>{entry.time}</time><div><b>{entry.title}</b><small>{entry.text}</small></div><CheckCircle2 size={16} /></div>)}</div></section>}
    {view === 'memory' && <section className="secondary-screen memory-screen"><div className="memory-toolbar"><button className="back-workshop" onClick={() => setView('floor')}><ArrowRight size={15} /> Back to Workshop</button><button type="button" className="reset-demo-btn" onClick={resetDemo}><RotateCcw size={13} /> Reset Demo</button></div><div className="secondary-heading"><span>GARAGE MEMORY / RECORDS VAULT</span><h2>Every visit, kept in view.</h2><p>A live record of every vehicle, repair, approval and payment.</p></div><div className="vault-summary"><span><b>{jobs.length}</b> VEHICLES</span><span><b>{unpaidJobs.length}</b> OPEN BAYS</span><span><b>{money(jobs.reduce((sum, record) => sum + total(record), 0))}</b> RECORDED TOTAL</span></div><label className="vault-search"><History size={18} /><input value={memoryQuery} onChange={e => setMemoryQuery(e.target.value)} placeholder="Search 4-digit plate, vehicle model, or customer name" aria-label="Search garage memory" /><span>LIVE SEARCH</span></label><div className="memory-filters">{(['All Records', 'Active Bays', 'Paid Bills', 'Past Service History'] as MemoryFilter[]).map(filter => <button key={filter} className={memoryFilter === filter ? 'selected' : ''} onClick={() => setMemoryFilter(filter)}>{filter}{filter === 'All Records' && <b>{jobs.length}</b>}</button>)}</div><div className="memory-records">{filteredRecords.map(record => { const floorIdx = floorJobs.findIndex(candidate => candidate.plate === record.plate); const history = serviceHistory[record.plate] ?? { lastOil: record.visit, visits: [`${record.visit} · Service visit recorded`] }; const isOpen = openRecord === record.plate; return <article className="memory-record" key={record.plate}><div className="memory-record-head"><Plate value={record.plate} /><div><h3>{record.model}</h3><p>{record.customer} · Last visit {record.visit}</p></div><span className={`record-badge ${record.paid ? 'record-paid' : ''}`}>{record.paid ? 'PAID' : record.status.toUpperCase()}</span></div><div className="record-facts"><span><small>LAST OIL CHANGE</small><b>{history.lastOil}</b></span><span><small>VISITS IN RECORD</small><b>{history.visits.length}</b></span><span><small>ITEMIZED TOTAL</small><b>{money(total(record))}</b></span></div><div className="record-job"><div><b>Current job card</b><span>{record.items.map(item => `${item.name} ${money(item.price)}${item.ordered ? ' · Ordered' : item.stock ? ' · To order' : ''}`).join(' · ')}</span></div><strong>{money(total(record))}</strong></div>{isOpen && <div className="record-history"><b>Service history &amp; activity</b>{history.visits.map(visit => <div key={visit}><Clock3 size={14} />{visit}</div>)}{activity.filter(entry => entry.text.includes(record.plate)).slice(0, 4).map((entry, index) => <div key={`${entry.time}-${index}`}><Clock3 size={14} /><time>{entry.time}</time>{entry.title} · {entry.text}</div>)}<div><CheckCircle2 size={14} />{record.status} job · {record.items.length} line items · {money(total(record))}</div>{record.paid && <div><CheckCircle2 size={14} />Bill paid · {record.paidAt ?? record.visit}</div>}</div>}<div className="record-actions"><button onClick={() => setOpenRecord(isOpen ? null : record.plate)}>{isOpen ? 'Hide full record' : 'View full history'} <ArrowRight size={13} /></button>{!record.paid && floorIdx >= 0 && <button onClick={() => { setSelected(floorIdx); setView('floor') }}>Open active bay <ArrowRight size={13} /></button>}</div></article> })}{filteredRecords.length === 0 && <div className="empty-records"><History size={22} /><b>No matching garage records</b><span>Try a plate number, model, or customer name.</span></div>}</div></section>}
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
              <span>{isListening ? 'Ustaad Active' : "Listening for 'Ustaad'..."}</span>
            </>
          ) : (
            <>
              <Radio size={13} />
              <span>Hands-Free: Say &apos;Ustaad&apos;</span>
            </>
          )}
        </button>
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
            Listening... pause 4.5s or say &apos;done&apos; / &apos;bas&apos; to send
            {silenceSecondsLeft !== null ? ` (${silenceSecondsLeft.toFixed(1)}s)` : ''}
          </small>
        ) : isStandby ? (
          <small>Standby active ({VOICE_LANGUAGE_LOCALE[language]}) — say &ldquo;Ustaad&rdquo; or &ldquo;ఉస్తాద్&rdquo; to start</small>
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
  { paymentJob && <div className="payment-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setPaymentPlate(null) }}><section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-view-title" tabIndex={-1}><button className="back-workshop payment-back" autoFocus onClick={() => setPaymentPlate(null)}><ArrowRight size={15} /> Back to Workshop</button><div className="payment-dialog-heading"><span>CUSTOMER WHATSAPP / UPI PAY VIEW</span><h2 id="payment-view-title">{paymentJob.status === 'Approved' ? 'Final itemized bill' : 'Customer estimate'}</h2><p>{paymentJob.customer} · {paymentJob.model} · {paymentJob.plate}</p></div><div className="payment-detail-card"><div className="payment-shop">Balaji Two-Wheeler Works <small>Secunderabad · Customer copy</small></div>{paymentJob.status === 'Approved' ? <><div className="payment-bill-title"><CheckCircle2 size={17} /> FINAL ITEMIZED BILL</div><div className="payment-line-items">{paymentJob.items.map((item, index) => <div key={`${item.name}-${index}`}><span>{item.name}<small>{item.detail}</small></span><b>{money(item.price)}</b></div>)}</div><div className="payment-total"><b>Total due</b><strong>{money(paymentBill)}</strong></div><QrCode value={paymentLink(paymentJob, paymentBill)} size={180} /><div className="payment-upi">SCAN TO PAY WITH ANY UPI APP · balajiworks@upi</div><button className={`paid-button payment-paid ${paymentJob.paid ? 'paid' : ''}`} onClick={() => markJobPaid(paymentJob)}>{paymentJob.paid ? <><CheckCircle2 size={15} /> PAID · THANK YOU</> : <>Mark Paid <ArrowRight size={14} /></>}</button></> : <><div className="estimate-bubble payment-estimate"><b>WhatsApp estimate · {money(paymentBill)}</b>{paymentJob.items.map((item, index) => <span key={`${item.name}-${index}`}>{item.name} · {money(item.price)}{item.status === 'approval' ? ' · pending approval' : ''}</span>)}</div><div className="payment-total"><b>Estimated total</b><strong>{money(paymentBill)}</strong></div><button className="approve-estimate payment-approve" onClick={() => approveJob(paymentJob)}><Check size={15} /> Approve estimate <ArrowRight size={15} /></button><small className="whatsapp-sync">Customer Live Sync via WhatsApp</small></>}</div><p className="payment-hint">Demo UPI handle: balajiworks@upi · replace with your verified handle for live payments. Press Esc or click outside to return to the active bay.</p></section></div> }
  </main >
}
