'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

export type VoiceLanguage = 'Auto' | 'Hindi' | 'Telugu' | 'English'

export type VoicePhase = 'idle' | 'standby' | 'capturing'

export const VOICE_LANGUAGE_LOCALE: Record<VoiceLanguage, string> = {
  Auto: 'en-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
  English: 'en-IN',
}

const SILENCE_SUBMIT_MS = 4500
const EMPTY_CAPTURE_TIMEOUT_MS = 7000

const WAKE_WORD_REGEX =
  /(?:\b(?:hey\s+ustaa?d|hello\s+ustaa?d|ustaa?d\s*ji|ustaa?d|o+staa?d|boss)\b|उस्ताद\s*जी|उस्ताद|ఉస్తాద్\s*జీ|ఉస్తాద్జి|ఉస్తాద్)/i

const INSTANT_SUBMIT_REGEX =
  /(?:\s+(?:ok\s+done|done|bas|save|send|bhejo)|(?:^|\s)(?:डन|बस|सेव|हो\s+गया|డన్|బస్|అయిపోయింది))[.!?…।]*$/iu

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
}

export interface UseVoiceIOResult {
  isListening: boolean
  isStandby: boolean
  handsFreeEnabled: boolean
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
        message: 'Browser speech service offline — Wispr Flow & local parser active.',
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
  const trimmed = text.trim()
  if (!trimmed) return { triggered: false, cleaned: '' }
  if (/\b(?:whatsapp|estimate|ko)\s+bhejo[.!?…]*$/i.test(trimmed)) {
    return { triggered: false, cleaned: trimmed }
  }
  if (/\bestimate\s+send[.!?…]*$/i.test(trimmed)) {
    return { triggered: false, cleaned: trimmed }
  }
  const match = trimmed.match(INSTANT_SUBMIT_REGEX)
  if (!match) return { triggered: false, cleaned: trimmed }
  const cleaned = trimmed.slice(0, trimmed.length - match[0].length).replace(/[\s,]+$/, '').trim()
  return { triggered: cleaned.length > 0, cleaned }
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
}: UseVoiceIOOptions): UseVoiceIOResult {
  const [voicePhase, setVoicePhase] = useState<VoicePhase>('idle')
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(autoArm)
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

  const phaseRef = useRef<VoicePhase>('idle')
  const handsFreeRef = useRef(autoArm)
  const unlockedRef = useRef(!autoArm)
  const onFinalRef = useRef(onFinalTranscript)
  const onWakeRef = useRef(onWakeWordDetected)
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
      const combined = (
        explicitText ??
        `${committedBufferRef.current} ${activeSessionTextRef.current}`.trim()
      ).trim()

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

      if (combined) {
        onFinalRef.current(combined)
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
        for (let i = startIdx; i < event.results.length; i++) {
          const result = event.results[i]
          const transcript = result[0]?.transcript ?? ''
          if (result.isFinal) {
            sliceFinal += ` ${transcript}`
          } else {
            sliceInterim += ` ${transcript}`
          }
        }

        const rawSlice = `${sliceFinal} ${sliceInterim}`.trim()
        if (rawSlice.length > 0) {
          rapidEndCountRef.current = 0
        }

        if (phaseRef.current === 'standby') {
          const wake = stripWakePrefix(rawSlice)
          if (!wake.found) return

          playWakeChime()
          setWakeTriggered(true)
          onWakeRef.current?.()
          setPhaseSync('capturing')
          stripWakeInSliceRef.current = true
          committedBufferRef.current = ''
          activeSessionTextRef.current = wake.remainder
          setInterimTranscript(wake.remainder)

          const immediate = stripTrailingTriggerWord(wake.remainder)
          if (immediate.triggered) {
            commitCapturedCommand(immediate.cleaned)
            return
          }
          armSilenceTimer(wake.remainder.length > 0)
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

  return {
    isListening: voicePhase === 'capturing',
    isStandby: voicePhase === 'standby',
    handsFreeEnabled,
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
    speak,
  }
}
