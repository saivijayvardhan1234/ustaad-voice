'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

export type VoiceLanguage = 'Auto' | 'Hindi' | 'Telugu' | 'English'

export type VoicePhase = 'idle' | 'standby' | 'capturing'

export type VoiceMode = 'wake' | 'direct'

export const VOICE_LANGUAGE_LOCALE: Record<VoiceLanguage, string> = {
  Auto: 'en-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
  English: 'en-IN',
}

const SILENCE_SUBMIT_MS = 3000
const EMPTY_CAPTURE_TIMEOUT_MS = 7000
const VOICE_PREFS_STORAGE_KEY = 'ustaadvoice:voiceprefs:v2'

const WAKE_WORD_REGEX =
  /(?:\b(?:hey\s+ustaa?dh?|hello\s+ustaa?dh?|ustaa?d\s*ji|ustaa?dh?|ustadji|ustad\s+ji|o+staa?d|usta|us\s+dad|hey\s+boss)\b|उस्ताद\s*जी|उस्ताद|ఉస్తాద్\s*జీ|ఉస్తాద్జి|ఉస్తాద్)/i

const TRAILING_SUBMIT_WORD_REGEX =
  /(?:(?:\s+|[,;]+\s*|\s+and\s+)(?:ok\s+done|done|dhan|dan|than|don|ten|bas|bus|over|send|save|finish|ho\s+gaya)|(?:^|\s)(?:डन|बस|सेव|हो\s+गया|డన్|బస్|అయిపోయింది))[.!?…।]*$/iu

const TRAILING_ACTION_TEN_REGEX =
  /\b(?:laga\s*do|laga|karo|kardo|kar\s*do|add\s*karo|rakho|cheyyi|madu|maadu|haaku|bhejo|kholo|band\s*karo|close\s*madu|badlo|badal\s*do|hatao|hata\s*do|nikal\s*do|dikhao|pettu|veyyi|set\s*karo)\s+10[.!?…]*$/iu

const subscribeNoop = () => () => {}
const getSpeechSupportedSnapshot = () => getSpeechRecognitionCtor() !== null
const getSpeechSupportedServerSnapshot = () => false

interface SpeechRecognitionAlternativeLike {
  transcript: string
  confidence?: number
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionResultListLike {
  length: number
  [index: number]: SpeechRecognitionResultLike
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number
  results: SpeechRecognitionResultListLike
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string
  message?: string
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  onstart: ((ev: Event) => void) | null
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null
  onend: ((ev: Event) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

interface UseVoiceIOOptions {
  language: VoiceLanguage
  autoArm?: boolean
  onFinalTranscript: (transcript: string) => void
  onWakeWordDetected?: () => void
  onHydrateLanguage?: (language: VoiceLanguage) => void
}

export interface UseVoiceIOResult {
  isListening: boolean
  isStandby: boolean
  handsFreeEnabled: boolean
  voiceMode: VoiceMode
  needsGestureUnlock: boolean
  wakeTriggered: boolean
  voicePhase: VoicePhase
  isSupported: boolean
  interimTranscript: string
  silenceSecondsLeft: number | null
  micError: string | null
  ttsEnabled: boolean
  setTtsEnabled: (enabled: boolean) => void
  toggleTts: () => boolean
  startListening: () => void
  stopListening: () => void
  cancelListening: () => void
  submitNow: () => void
  rearmMic: () => void
  toggleListening: () => void
  toggleHandsFree: () => void
  toggleVoiceMode: () => VoiceMode
  setVoiceModeExplicit: (mode: VoiceMode) => void
  speak: (text: string, langOverride?: string) => void
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

function mapMicError(errorCode: string): { message: string; fatal: boolean } {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        message: 'Mic permission blocked — re-enable microphone in browser site settings or dictate via Wispr Flow.',
        fatal: true,
      }
    case 'audio-capture':
      return {
        message: 'No microphone found — use Wispr Flow or type command below.',
        fatal: true,
      }
    case 'no-speech':
    case 'aborted':
      return {
        message: '',
        fatal: false,
      }
    case 'language-not-supported':
      return {
        message: 'Speech language unsupported — switching to en-IN.',
        fatal: false,
      }
    case 'network':
      return {
        message: 'Browser speech needs internet — dictate with Wispr Flow or click Re-arm Mic',
        fatal: false,
      }
    default:
      return {
        message: 'Mic unavailable — dictate via Wispr Flow or type below.',
        fatal: false,
      }
  }
}

function playWakeChime(): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + startOffset)
      gain.gain.setValueAtTime(0.001, now + startOffset)
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + startOffset)
      osc.stop(now + startOffset + duration)
    }

    playTone(660, 0, 0.11)
    playTone(880, 0.09, 0.14)
    window.setTimeout(() => {
      void ctx.close().catch(() => {})
    }, 450)
  } catch {
    // Web Audio chime is optional feedback
  }
}

function stripTrailingTriggerWord(text: string): {
  triggered: boolean
  cleaned: string
} {
  let current = text.trim()
  if (!current) return { triggered: false, cleaned: '' }
  if (/\b(?:whatsapp|estimate|ko)\s+bhejo[.!?…]*$/i.test(current)) {
    return { triggered: false, cleaned: current }
  }
  if (/\bestimate\s+send[.!?…]*$/i.test(current)) {
    return { triggered: false, cleaned: current }
  }

  let triggered = false
  // Strip repeated trailing trigger tokens (e.g. "dhan dhan", "done done", "add karo 10")
  for (let i = 0; i < 4; i++) {
    const tenMatch = current.match(TRAILING_ACTION_TEN_REGEX)
    if (tenMatch) {
      current = current.replace(/\s+10[.!?…]*$/, '').trim()
      triggered = true
      continue
    }
    if (/\b(?:whatsapp|estimate|ko)\s+bhejo[.!?…]*$/i.test(current) || /\bestimate\s+send[.!?…]*$/i.test(current)) {
      break
    }
    const wordMatch = current.match(TRAILING_SUBMIT_WORD_REGEX)
    if (wordMatch) {
      current = current
        .slice(0, current.length - wordMatch[0].length)
        .replace(/[\s,]+$/, '')
        .trim()
      triggered = true
      continue
    }
    break
  }

  return { triggered: triggered && current.length > 0, cleaned: current }
}

function stripWakePrefix(text: string): { found: boolean; remainder: string } {
  const match = text.match(WAKE_WORD_REGEX)
  if (!match || match.index === undefined) {
    return { found: false, remainder: text }
  }
  const remainder = text
    .slice(match.index + match[0].length)
    .replace(/^[\s,.:;!?-]+/, '')
    .trim()
  return { found: true, remainder }
}

export function useVoiceIO({
  language,
  autoArm = true,
  onFinalTranscript,
  onWakeWordDetected,
  onHydrateLanguage,
}: UseVoiceIOOptions): UseVoiceIOResult {
  const [voicePhase, setVoicePhase] = useState<VoicePhase>('idle')
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(autoArm)
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('wake')
  const [needsGestureUnlock, setNeedsGestureUnlock] = useState(autoArm)
  const [wakeTriggered, setWakeTriggered] = useState(false)
  const isSupported = useSyncExternalStore(
    subscribeNoop,
    getSpeechSupportedSnapshot,
    getSpeechSupportedServerSnapshot,
  )
  const [interimTranscript, setInterimTranscript] = useState('')
  const [silenceSecondsLeft, setSilenceSecondsLeft] = useState<number | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const [ttsEnabled, setTtsEnabled] = useState(true)

  // Single-instance speech recognition state machine refs
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const isRunningRef = useRef(false)
  const isStartingRef = useRef(false)
  const restartTimeoutRef = useRef<number | null>(null)
  const pendingTargetPhaseRef = useRef<'standby' | 'capturing' | null>(null)
  const rapidEndCountRef = useRef(0)
  const networkErrorCountRef = useRef(0)
  const prefsReadyRef = useRef(false)

  const phaseRef = useRef<VoicePhase>('idle')
  const handsFreeRef = useRef(autoArm)
  const voiceModeRef = useRef<VoiceMode>('wake')
  const unlockedRef = useRef(!autoArm)
  const onFinalRef = useRef(onFinalTranscript)
  const onWakeRef = useRef(onWakeWordDetected)
  const onHydrateLangRef = useRef(onHydrateLanguage)
  const ttsEnabledRef = useRef(ttsEnabled)

  const committedBufferRef = useRef('')
  const activeSessionTextRef = useRef('')
  const captureStartResultIdxRef = useRef(0)
  const lastProcessedResultLenRef = useRef(0)
  const stripWakeInSliceRef = useRef(false)

  const silenceTimerRef = useRef<number | null>(null)
  const countdownIntervalRef = useRef<number | null>(null)
  const deadlineMsRef = useRef<number | null>(null)
  const ttsResumeTimerRef = useRef<number | null>(null)
  const isSpeakingTtsRef = useRef(false)
  const pausedForTtsRef = useRef(false)
  const fatalErrorRef = useRef(false)
  const unmountedRef = useRef(false)
  const intentionalStopRef = useRef(false)
  const langOverrideRef = useRef<string | null>(null)
  const teFallbackUsedRef = useRef(false)

  useEffect(() => {
    onFinalRef.current = onFinalTranscript
  }, [onFinalTranscript])

  useEffect(() => {
    onWakeRef.current = onWakeWordDetected
  }, [onWakeWordDetected])

  useEffect(() => {
    onHydrateLangRef.current = onHydrateLanguage
  }, [onHydrateLanguage])

  // Hydrate persisted voice preferences asynchronously after mount
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      try {
        const raw = window.localStorage.getItem(VOICE_PREFS_STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as {
            voiceMode?: VoiceMode
            ttsEnabled?: boolean
            language?: VoiceLanguage
          }
          if (parsed.voiceMode === 'wake' || parsed.voiceMode === 'direct') {
            voiceModeRef.current = parsed.voiceMode
            setVoiceMode(parsed.voiceMode)
          }
          if (typeof parsed.ttsEnabled === 'boolean') {
            ttsEnabledRef.current = parsed.ttsEnabled
            setTtsEnabled(parsed.ttsEnabled)
          }
          if (
            parsed.language === 'Auto' ||
            parsed.language === 'Hindi' ||
            parsed.language === 'Telugu' ||
            parsed.language === 'English'
          ) {
            onHydrateLangRef.current?.(parsed.language)
          }
        }
      } catch {
        // Ignore storage errors
      } finally {
        if (!cancelled) prefsReadyRef.current = true
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Persist voice preferences when user updates them after hydration
  useEffect(() => {
    if (!prefsReadyRef.current) return
    try {
      window.localStorage.setItem(
        VOICE_PREFS_STORAGE_KEY,
        JSON.stringify({ voiceMode, ttsEnabled, language }),
      )
    } catch {
      // Ignore storage errors
    }
  }, [voiceMode, ttsEnabled, language])

  const clearRestartTimeout = useCallback(() => {
    if (restartTimeoutRef.current !== null) {
      window.clearTimeout(restartTimeoutRef.current)
      restartTimeoutRef.current = null
    }
  }, [])

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current)
      countdownIntervalRef.current = null
    }
    deadlineMsRef.current = null
    setSilenceSecondsLeft(null)
  }, [])

  const setPhaseSync = useCallback((next: VoicePhase) => {
    phaseRef.current = next
    setVoicePhase(next)
  }, [])

  const resetCaptureBuffers = useCallback(() => {
    committedBufferRef.current = ''
    activeSessionTextRef.current = ''
    stripWakeInSliceRef.current = false
    setWakeTriggered(false)
    setInterimTranscript('')
    clearTimers()
  }, [clearTimers])

  const startSessionRef = useRef<(targetPhase: 'standby' | 'capturing') => void>(() => {})

  const commitCapturedCommand = useCallback(
    (explicitText?: string) => {
      const rawCombined = (
        explicitText ??
        `${committedBufferRef.current} ${activeSessionTextRef.current}`.trim()
      ).trim()
      const sanitized = rawCombined
        ? stripTrailingTriggerWord(rawCombined).cleaned || rawCombined
        : ''

      captureStartResultIdxRef.current = lastProcessedResultLenRef.current
      resetCaptureBuffers()

      if (handsFreeRef.current) {
        setPhaseSync('standby')
      } else {
        setPhaseSync('idle')
        intentionalStopRef.current = true
        pendingTargetPhaseRef.current = null
        clearRestartTimeout()
        if (recognitionRef.current && (isRunningRef.current || isStartingRef.current)) {
          try {
            recognitionRef.current.stop()
          } catch {
            // ignore stop errors
          }
        }
      }

      if (sanitized) {
        onFinalRef.current(sanitized)
      }
    },
    [clearRestartTimeout, resetCaptureBuffers, setPhaseSync],
  )

  const armSilenceTimer = useCallback(
    (hasWords: boolean) => {
      clearTimers()
      const duration = hasWords ? SILENCE_SUBMIT_MS : EMPTY_CAPTURE_TIMEOUT_MS
      deadlineMsRef.current = Date.now() + duration
      if (hasWords) {
        setSilenceSecondsLeft(Number((duration / 1000).toFixed(1)))
      }

      countdownIntervalRef.current = window.setInterval(() => {
        if (deadlineMsRef.current === null) return
        const remainingMs = Math.max(0, deadlineMsRef.current - Date.now())
        if (hasWords) {
          setSilenceSecondsLeft(Number((remainingMs / 1000).toFixed(1)))
        }
      }, 250)

      silenceTimerRef.current = window.setTimeout(() => {
        if (phaseRef.current !== 'capturing') return
        commitCapturedCommand()
      }, duration)
    },
    [clearTimers, commitCapturedCommand],
  )

  const startRecognitionSession = useCallback(
    (targetPhase: 'standby' | 'capturing') => {
      const Ctor = getSpeechRecognitionCtor()
      if (!Ctor) {
        setMicError('Web Speech API unsupported in this browser — use Wispr Flow or type below.')
        setHandsFreeEnabled(false)
        handsFreeRef.current = false
        setNeedsGestureUnlock(false)
        setPhaseSync('idle')
        return
      }

      clearRestartTimeout()

      // Single-instance guard: NEVER call .start() if an instance is running or starting.
      // Queue targetPhase and let the active instance stop cleanly so its onend starts the new one.
      if (isRunningRef.current || isStartingRef.current || recognitionRef.current) {
        pendingTargetPhaseRef.current = targetPhase
        intentionalStopRef.current = false
        setPhaseSync(targetPhase)
        if (targetPhase === 'capturing') {
          armSilenceTimer(committedBufferRef.current.trim().length > 0)
        }
        try {
          recognitionRef.current?.abort()
        } catch {
          // ignore abort errors
        }
        return
      }

      fatalErrorRef.current = false
      intentionalStopRef.current = false
      pendingTargetPhaseRef.current = null
      captureStartResultIdxRef.current = 0
      lastProcessedResultLenRef.current = 0
      stripWakeInSliceRef.current = false
      setMicError(null)
      setPhaseSync(targetPhase)

      if (targetPhase === 'capturing') {
        armSilenceTimer(committedBufferRef.current.trim().length > 0)
      }

      const recognition = new Ctor()
      const activeLocale = langOverrideRef.current ?? VOICE_LANGUAGE_LOCALE[language]
      recognition.lang = activeLocale
      recognition.continuous = true
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      recognition.onstart = () => {
        if (unmountedRef.current) return
        isStartingRef.current = false
        isRunningRef.current = true
        setMicError(null)
        setPhaseSync(phaseRef.current === 'idle' ? targetPhase : phaseRef.current)
      }

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (isSpeakingTtsRef.current) return
        lastProcessedResultLenRef.current = event.results.length

        let sliceFinal = ''
        let sliceInterim = ''
        const startIdx = Math.min(captureStartResultIdxRef.current, event.results.length)
        let latestFinalEndIdx = startIdx
        for (let i = startIdx; i < event.results.length; i++) {
          const result = event.results[i]
          const transcript = result[0]?.transcript ?? ''
          if (result.isFinal) {
            sliceFinal += ` ${transcript}`
            latestFinalEndIdx = i + 1
          } else {
            sliceInterim += ` ${transcript}`
          }
        }

        const rawSlice = `${sliceFinal} ${sliceInterim}`.trim()
        if (rawSlice.length > 0) {
          rapidEndCountRef.current = 0
          networkErrorCountRef.current = 0
        }

        if (phaseRef.current === 'standby') {
          const wake = stripWakePrefix(rawSlice)
          if (!wake.found && voiceModeRef.current !== 'direct') {
            // Advance past finalized ambient speech so stale audio never replays later on wake
            if (latestFinalEndIdx > captureStartResultIdxRef.current) {
              captureStartResultIdxRef.current = latestFinalEndIdx
            }
            return
          }
          if (!rawSlice) return

          const initialRemainder = wake.found ? wake.remainder : rawSlice
          if (wake.found) {
            playWakeChime()
            setWakeTriggered(true)
            onWakeRef.current?.()
            stripWakeInSliceRef.current = true
          } else {
            setWakeTriggered(false)
            stripWakeInSliceRef.current = false
          }
          setPhaseSync('capturing')
          committedBufferRef.current = ''
          activeSessionTextRef.current = initialRemainder
          setInterimTranscript(initialRemainder)

          const immediate = stripTrailingTriggerWord(initialRemainder)
          if (immediate.triggered) {
            commitCapturedCommand(immediate.cleaned)
            return
          }
          armSilenceTimer(initialRemainder.length > 0)
          return
        }

        if (phaseRef.current === 'capturing') {
          let currentSlice = rawSlice
          if (stripWakeInSliceRef.current) {
            const wake = stripWakePrefix(rawSlice)
            currentSlice = wake.found ? wake.remainder : rawSlice
          }

          activeSessionTextRef.current = currentSlice
          const fullBuffered = `${committedBufferRef.current} ${currentSlice}`.trim()
          setInterimTranscript(fullBuffered)

          const immediate = stripTrailingTriggerWord(fullBuffered)
          if (immediate.triggered) {
            commitCapturedCommand(immediate.cleaned)
            return
          }

          if (fullBuffered.length > 0) {
            armSilenceTimer(true)
          }
        }
      }

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        // 'no-speech' and 'aborted' are normal during silent standby; let onend handle calm restart
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return
        }

        // Only fall back from te-IN to en-IN when the browser explicitly reports language-not-supported
        if (
          activeLocale === 'te-IN' &&
          !teFallbackUsedRef.current &&
          event.error === 'language-not-supported'
        ) {
          teFallbackUsedRef.current = true
          langOverrideRef.current = 'en-IN'
          pendingTargetPhaseRef.current =
            phaseRef.current === 'capturing' ? 'capturing' : 'standby'
          setMicError("Telugu speech unsupported here — switching to 'en-IN' for Tenglish.")
          return
        }

        if (event.error === 'network') {
          networkErrorCountRef.current += 1
          const mappedNet = mapMicError('network')
          setMicError(mappedNet.message)
          if (networkErrorCountRef.current >= 2) {
            fatalErrorRef.current = true
            handsFreeRef.current = false
            pendingTargetPhaseRef.current = null
            clearRestartTimeout()
            setHandsFreeEnabled(false)
            setNeedsGestureUnlock(false)
            resetCaptureBuffers()
            setPhaseSync('idle')
          }
          return
        }

        const mapped = mapMicError(event.error)
        if (mapped.message) {
          setMicError(mapped.message)
        }
        if (mapped.fatal) {
          fatalErrorRef.current = true
          handsFreeRef.current = false
          pendingTargetPhaseRef.current = null
          clearRestartTimeout()
          setHandsFreeEnabled(false)
          setNeedsGestureUnlock(false)
          resetCaptureBuffers()
          setPhaseSync('idle')
        }
      }

      recognition.onend = () => {
        isStartingRef.current = false
        isRunningRef.current = false
        recognitionRef.current = null
        if (unmountedRef.current) return

        // Preserve any captured words across automatic browser continuous-session resets
        if (phaseRef.current === 'capturing' && activeSessionTextRef.current.trim()) {
          committedBufferRef.current = `${committedBufferRef.current} ${activeSessionTextRef.current}`.trim()
          activeSessionTextRef.current = ''
          stripWakeInSliceRef.current = false
        }

        if (pausedForTtsRef.current || isSpeakingTtsRef.current) {
          return
        }

        if (fatalErrorRef.current) {
          intentionalStopRef.current = false
          pendingTargetPhaseRef.current = null
          return
        }

        if (pendingTargetPhaseRef.current !== null) {
          const nextPhase = pendingTargetPhaseRef.current
          pendingTargetPhaseRef.current = null
          intentionalStopRef.current = false
          clearRestartTimeout()
          restartTimeoutRef.current = window.setTimeout(() => {
            restartTimeoutRef.current = null
            if (!unmountedRef.current && !isSpeakingTtsRef.current) {
              startSessionRef.current(nextPhase)
            }
          }, 150)
          return
        }

        if (intentionalStopRef.current) {
          intentionalStopRef.current = false
          return
        }

        // Single calm-backoff auto-restart in Hands-Free standby or while completing capture
        if (handsFreeRef.current || phaseRef.current === 'capturing') {
          const resumePhase: 'standby' | 'capturing' =
            phaseRef.current === 'capturing' ? 'capturing' : 'standby'
          rapidEndCountRef.current += 1
          const backoffMs =
            rapidEndCountRef.current <= 1 ? 500 : rapidEndCountRef.current === 2 ? 1000 : 1800
          clearRestartTimeout()
          restartTimeoutRef.current = window.setTimeout(() => {
            restartTimeoutRef.current = null
            if (unmountedRef.current || isSpeakingTtsRef.current || fatalErrorRef.current) return
            if (handsFreeRef.current || phaseRef.current === 'capturing') {
              startSessionRef.current(resumePhase)
            }
          }, backoffMs)
          return
        }

        setPhaseSync('idle')
      }

      isStartingRef.current = true
      recognitionRef.current = recognition
      try {
        recognition.start()
      } catch {
        isStartingRef.current = false
        isRunningRef.current = false
        recognitionRef.current = null
        setPhaseSync(handsFreeRef.current ? 'standby' : 'idle')
        setMicError('Could not start microphone — tap mic again or use Wispr Flow.')
      }
    },
    [armSilenceTimer, clearRestartTimeout, commitCapturedCommand, language, resetCaptureBuffers, setPhaseSync],
  )

  useEffect(() => {
    startSessionRef.current = startRecognitionSession
  }, [startRecognitionSession])

  useEffect(() => {
    langOverrideRef.current = null
    teFallbackUsedRef.current = false
    if (phaseRef.current === 'standby' && handsFreeRef.current && !isSpeakingTtsRef.current) {
      startSessionRef.current('standby')
    }
  }, [language])

  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled
    if (!ttsEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }, [ttsEnabled])

  // Auto-arm hands-free wake standby once on the first non-mic user gesture
  useEffect(() => {
    if (!autoArm || !isSupported || !needsGestureUnlock) return

    const cleanup = () => {
      window.removeEventListener('click', onFirstGesture)
      window.removeEventListener('keydown', onFirstGesture)
    }

    const onFirstGesture = (event: Event) => {
      if (unlockedRef.current) {
        cleanup()
        return
      }
      if (
        event.type === 'click' &&
        event.target instanceof Element &&
        event.target.closest('.mic-button, .handsfree-btn')
      ) {
        unlockedRef.current = true
        setNeedsGestureUnlock(false)
        cleanup()
        return
      }
      unlockedRef.current = true
      setNeedsGestureUnlock(false)
      cleanup()
      if (handsFreeRef.current && phaseRef.current === 'idle' && !fatalErrorRef.current) {
        startSessionRef.current('standby')
      }
    }

    window.addEventListener('click', onFirstGesture, { once: true, passive: true })
    window.addEventListener('keydown', onFirstGesture, { once: true, passive: true })
    return cleanup
  }, [autoArm, isSupported, needsGestureUnlock])

  // Windows mic contention recovery: when returning to tab (e.g. after Wispr Flow), cleanly re-arm standby if stopped
  useEffect(() => {
    if (!autoArm || !isSupported) return

    const recoverOnReturn = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (
        unmountedRef.current ||
        !handsFreeRef.current ||
        !unlockedRef.current ||
        fatalErrorRef.current ||
        isSpeakingTtsRef.current ||
        pausedForTtsRef.current
      ) {
        return
      }
      if (!isRunningRef.current && !isStartingRef.current && !recognitionRef.current) {
        rapidEndCountRef.current = 0
        clearRestartTimeout()
        restartTimeoutRef.current = window.setTimeout(() => {
          restartTimeoutRef.current = null
          if (
            !unmountedRef.current &&
            handsFreeRef.current &&
            !isRunningRef.current &&
            !isStartingRef.current &&
            !isSpeakingTtsRef.current &&
            !fatalErrorRef.current
          ) {
            startSessionRef.current('standby')
          }
        }, 260)
      }
    }

    document.addEventListener('visibilitychange', recoverOnReturn)
    window.addEventListener('focus', recoverOnReturn)
    return () => {
      document.removeEventListener('visibilitychange', recoverOnReturn)
      window.removeEventListener('focus', recoverOnReturn)
    }
  }, [autoArm, clearRestartTimeout, isSupported])

  useEffect(() => {
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      clearTimers()
      clearRestartTimeout()
      if (ttsResumeTimerRef.current !== null) window.clearTimeout(ttsResumeTimerRef.current)
      pendingTargetPhaseRef.current = null
      if (recognitionRef.current && (isRunningRef.current || isStartingRef.current)) {
        intentionalStopRef.current = true
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore cleanup errors
        }
        recognitionRef.current = null
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [clearRestartTimeout, clearTimers])

  const resumeStandbyAfterTts = useCallback(() => {
    if (!isSpeakingTtsRef.current) return
    isSpeakingTtsRef.current = false
    if (ttsResumeTimerRef.current !== null) {
      window.clearTimeout(ttsResumeTimerRef.current)
      ttsResumeTimerRef.current = null
    }
    if (!unmountedRef.current && pausedForTtsRef.current && handsFreeRef.current && !fatalErrorRef.current) {
      pausedForTtsRef.current = false
      startSessionRef.current('standby')
    } else {
      pausedForTtsRef.current = false
    }
  }, [])

  const speak = useCallback(
    (text: string, langOverride?: string) => {
      if (!ttsEnabledRef.current) return
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
      const clean = text.trim()
      if (!clean) return

      try {
        const synth = window.speechSynthesis
        synth.cancel()

        // Pause wake-word recognition briefly while TTS speaks so mic never hears itself
        if (recognitionRef.current && (isRunningRef.current || isStartingRef.current)) {
          pausedForTtsRef.current = true
          isSpeakingTtsRef.current = true
          try {
            recognitionRef.current.abort()
          } catch {
            // ignore abort errors
          }
        }

        const utterance = new SpeechSynthesisUtterance(clean)
        const targetLang = langOverride ?? VOICE_LANGUAGE_LOCALE[language]
        utterance.lang = targetLang
        utterance.rate = 1.02
        utterance.pitch = 1

        const voices = synth.getVoices()
        const preferredVoice =
          voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
          voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
          voices.find((v) => v.lang.toLowerCase() === 'hi-in') ??
          voices.find((v) => v.lang.toLowerCase().endsWith('-in'))
        if (preferredVoice) {
          utterance.voice = preferredVoice
        }

        utterance.onend = () => resumeStandbyAfterTts()
        utterance.onerror = () => resumeStandbyAfterTts()

        const safetyMs = Math.min(8000, Math.max(2000, clean.length * 85))
        if (ttsResumeTimerRef.current !== null) {
          window.clearTimeout(ttsResumeTimerRef.current)
        }
        ttsResumeTimerRef.current = window.setTimeout(() => {
          resumeStandbyAfterTts()
        }, safetyMs)

        synth.speak(utterance)
      } catch {
        resumeStandbyAfterTts()
      }
    },
    [language, resumeStandbyAfterTts],
  )

  const cancelListening = useCallback(() => {
    captureStartResultIdxRef.current = lastProcessedResultLenRef.current
    resetCaptureBuffers()
    if (handsFreeRef.current) {
      setPhaseSync('standby')
    } else {
      setPhaseSync('idle')
      intentionalStopRef.current = true
      pendingTargetPhaseRef.current = null
      clearRestartTimeout()
      if (recognitionRef.current && (isRunningRef.current || isStartingRef.current)) {
        try {
          recognitionRef.current.stop()
        } catch {
          // ignore stop errors
        }
      }
    }
  }, [clearRestartTimeout, resetCaptureBuffers, setPhaseSync])

  const stopListening = useCallback(() => {
    if (phaseRef.current === 'capturing') {
      commitCapturedCommand()
      return
    }
    resetCaptureBuffers()
    setPhaseSync('idle')
    intentionalStopRef.current = true
    pendingTargetPhaseRef.current = null
    clearRestartTimeout()
    if (recognitionRef.current && (isRunningRef.current || isStartingRef.current)) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore stop errors
      }
    }
  }, [clearRestartTimeout, commitCapturedCommand, resetCaptureBuffers, setPhaseSync])

  const startListening = useCallback(() => {
    unlockedRef.current = true
    setNeedsGestureUnlock(false)
    fatalErrorRef.current = false
    rapidEndCountRef.current = 0
    networkErrorCountRef.current = 0
    setMicError(null)
    clearRestartTimeout()
    resetCaptureBuffers()

    if (recognitionRef.current && isRunningRef.current && phaseRef.current === 'standby') {
      playWakeChime()
      captureStartResultIdxRef.current = lastProcessedResultLenRef.current
      setPhaseSync('capturing')
      armSilenceTimer(false)
      return
    }
    startRecognitionSession('capturing')
  }, [armSilenceTimer, clearRestartTimeout, resetCaptureBuffers, setPhaseSync, startRecognitionSession])

  const submitNow = useCallback(() => {
    if (phaseRef.current === 'capturing') {
      commitCapturedCommand()
    }
  }, [commitCapturedCommand])

  const rearmMic = useCallback(() => {
    unlockedRef.current = true
    setNeedsGestureUnlock(false)
    fatalErrorRef.current = false
    rapidEndCountRef.current = 0
    networkErrorCountRef.current = 0
    setMicError(null)
    clearRestartTimeout()
    resetCaptureBuffers()
    handsFreeRef.current = true
    setHandsFreeEnabled(true)
    startRecognitionSession('standby')
  }, [clearRestartTimeout, resetCaptureBuffers, startRecognitionSession])

  const toggleListening = useCallback(() => {
    unlockedRef.current = true
    setNeedsGestureUnlock(false)
    if (phaseRef.current === 'capturing') {
      commitCapturedCommand()
    } else {
      startListening()
    }
  }, [commitCapturedCommand, startListening])

  const toggleHandsFree = useCallback(() => {
    unlockedRef.current = true
    setNeedsGestureUnlock(false)
    clearRestartTimeout()
    fatalErrorRef.current = false
    rapidEndCountRef.current = 0
    networkErrorCountRef.current = 0
    setMicError(null)

    if (handsFreeRef.current) {
      handsFreeRef.current = false
      setHandsFreeEnabled(false)
      pendingTargetPhaseRef.current = null
      resetCaptureBuffers()
      setPhaseSync('idle')
      intentionalStopRef.current = true
      if (recognitionRef.current && (isRunningRef.current || isStartingRef.current)) {
        try {
          recognitionRef.current.stop()
        } catch {
          // ignore stop errors
        }
      }
      return
    }

    handsFreeRef.current = true
    setHandsFreeEnabled(true)
    resetCaptureBuffers()
    startRecognitionSession('standby')
  }, [clearRestartTimeout, resetCaptureBuffers, setPhaseSync, startRecognitionSession])

  const toggleTts = useCallback(() => {
    const nextValue = !ttsEnabledRef.current
    ttsEnabledRef.current = nextValue
    setTtsEnabled(nextValue)
    if (!nextValue && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      resumeStandbyAfterTts()
    }
    return nextValue
  }, [resumeStandbyAfterTts])

  const setVoiceModeExplicit = useCallback(
    (nextMode: VoiceMode) => {
      voiceModeRef.current = nextMode
      setVoiceMode(nextMode)
      unlockedRef.current = true
      setNeedsGestureUnlock(false)
      if (handsFreeRef.current && phaseRef.current === 'idle' && !fatalErrorRef.current) {
        startRecognitionSession('standby')
      }
    },
    [startRecognitionSession],
  )

  const toggleVoiceMode = useCallback(() => {
    const nextMode: VoiceMode = voiceModeRef.current === 'wake' ? 'direct' : 'wake'
    setVoiceModeExplicit(nextMode)
    return nextMode
  }, [setVoiceModeExplicit])

  return {
    isListening: voicePhase === 'capturing',
    isStandby: voicePhase === 'standby',
    handsFreeEnabled,
    voiceMode,
    needsGestureUnlock: handsFreeEnabled && isSupported && needsGestureUnlock && voicePhase === 'idle',
    wakeTriggered,
    voicePhase,
    isSupported,
    interimTranscript,
    silenceSecondsLeft,
    micError,
    ttsEnabled,
    setTtsEnabled,
    toggleTts,
    startListening,
    stopListening,
    cancelListening,
    submitNow,
    rearmMic,
    toggleListening,
    toggleHandsFree,
    toggleVoiceMode,
    setVoiceModeExplicit,
    speak,
  }
}
