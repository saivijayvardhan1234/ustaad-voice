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
  /(?:\b(?:hey\s+ustaa?d|hello\s+ustaa?d|ustaa?d\s*ji|ustaa?d|o+staa?d|boss)\b|ఉస్తాద్\s*జీ|ఉస్తాద్జి|ఉస్తాద్)/i

const INSTANT_SUBMIT_REGEX = /\s+(?:ok\s+done|done|bas|save|send|bhejo)[.!?…]*$/i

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
        message: 'Mic permission blocked — allow microphone or dictate via Wispr Flow.',
        fatal: true,
      }
    case 'audio-capture':
      return {
        message: 'No microphone found — use Wispr Flow or type command below.',
        fatal: true,
      }
    case 'no-speech':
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
    case 'aborted':
      return { message: '', fatal: false }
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
  // Preserve "whatsapp bhejo", "estimate bhejo", "customer ko bhejo", "estimate send"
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

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const phaseRef = useRef<VoicePhase>('idle')
  const handsFreeRef = useRef(autoArm)
  const unlockedRef = useRef(!autoArm)
  const lastActivityMsRef = useRef(0)
  const lastErrorCodeRef = useRef<string | null>(null)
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
  const restartTimerRef = useRef<number | null>(null)
  const ttsResumeTimerRef = useRef<number | null>(null)
  const isSpeakingTtsRef = useRef(false)
  const pausedForTtsRef = useRef(false)
  const fatalErrorRef = useRef(false)
  const unmountedRef = useRef(false)
  const intentionalStopRef = useRef(false)
  const langOverrideRef = useRef<string | null>(null)
  const teFallbackUsedRef = useRef(false)
  const retryingLocaleRef = useRef(false)

  useEffect(() => {
    onFinalRef.current = onFinalTranscript
  }, [onFinalTranscript])

  useEffect(() => {
    onWakeRef.current = onWakeWordDetected
  }, [onWakeWordDetected])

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
        if (recognitionRef.current) {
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
    [resetCaptureBuffers, setPhaseSync],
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
        setPhaseSync('idle')
        return
      }

      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current)
        restartTimerRef.current = null
      }

      if (recognitionRef.current) {
        intentionalStopRef.current = true
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore abort errors
        }
        recognitionRef.current = null
      }

      fatalErrorRef.current = false
      intentionalStopRef.current = false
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
        lastActivityMsRef.current = Date.now()
        lastErrorCodeRef.current = null
        setPhaseSync(phaseRef.current === 'idle' ? targetPhase : phaseRef.current)
      }

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (isSpeakingTtsRef.current) return
        lastActivityMsRef.current = Date.now()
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
        lastActivityMsRef.current = Date.now()
        lastErrorCodeRef.current = event.error
        if (
          activeLocale === 'te-IN' &&
          !teFallbackUsedRef.current &&
          (event.error === 'language-not-supported' ||
            event.error === 'audio-capture' ||
            event.error === 'no-speech')
        ) {
          teFallbackUsedRef.current = true
          langOverrideRef.current = 'en-IN'
          retryingLocaleRef.current = true
          const retryPhase: 'standby' | 'capturing' =
            phaseRef.current === 'capturing' ? 'capturing' : 'standby'
          setMicError("Telugu speech unavailable here — retrying with 'en-IN' for Tenglish.")
          try {
            recognition.abort()
          } catch {
            // ignore abort errors
          }
          if (restartTimerRef.current !== null) {
            window.clearTimeout(restartTimerRef.current)
          }
          restartTimerRef.current = window.setTimeout(() => {
            if (!unmountedRef.current) {
              startSessionRef.current(retryPhase)
            }
          }, 180)
          return
        }

        const mapped = mapMicError(event.error)
        if (mapped.message) {
          setMicError(mapped.message)
        }
        if (mapped.fatal) {
          fatalErrorRef.current = true
          handsFreeRef.current = false
          setHandsFreeEnabled(false)
          setNeedsGestureUnlock(false)
          resetCaptureBuffers()
          setPhaseSync('idle')
        }
      }

      recognition.onend = () => {
        recognitionRef.current = null
        lastActivityMsRef.current = Date.now()
        if (unmountedRef.current) return

        if (retryingLocaleRef.current) {
          retryingLocaleRef.current = false
          return
        }

        // Preserve any captured words across automatic browser continuous-session resets
        if (phaseRef.current === 'capturing' && activeSessionTextRef.current.trim()) {
          committedBufferRef.current = `${committedBufferRef.current} ${activeSessionTextRef.current}`.trim()
          activeSessionTextRef.current = ''
          stripWakeInSliceRef.current = false
        }

        if (pausedForTtsRef.current || isSpeakingTtsRef.current) {
          return
        }

        if (intentionalStopRef.current || fatalErrorRef.current) {
          intentionalStopRef.current = false
          return
        }

        // Auto-restart seamlessly in Hands-Free mode or while waiting out 4.5s capture buffer
        if (handsFreeRef.current || phaseRef.current === 'capturing') {
          const resumePhase: 'standby' | 'capturing' =
            phaseRef.current === 'capturing' ? 'capturing' : 'standby'
          const retryDelayMs = lastErrorCodeRef.current === 'network' ? 1500 : 180
          restartTimerRef.current = window.setTimeout(() => {
            if (unmountedRef.current || isSpeakingTtsRef.current) return
            if (handsFreeRef.current || phaseRef.current === 'capturing') {
              startSessionRef.current(resumePhase)
            }
          }, retryDelayMs)
          return
        }

        setPhaseSync('idle')
      }

      recognitionRef.current = recognition
      try {
        recognition.start()
      } catch {
        setPhaseSync(handsFreeRef.current ? 'standby' : 'idle')
        setMicError('Could not start microphone — try again or use Wispr Flow.')
      }
    },
    [armSilenceTimer, commitCapturedCommand, language, resetCaptureBuffers, setPhaseSync],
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

  // Auto-arm hands-free wake standby on first user gesture (satisfies browser mic policy)
  useEffect(() => {
    if (!autoArm || !isSupported || !needsGestureUnlock) return

    const onFirstGesture = (event: Event) => {
      if (unlockedRef.current) return
      if (
        event.type === 'click' &&
        event.target instanceof Element &&
        event.target.closest('.mic-button, .handsfree-btn')
      ) {
        unlockedRef.current = true
        setNeedsGestureUnlock(false)
        return
      }
      unlockedRef.current = true
      setNeedsGestureUnlock(false)
      if (handsFreeRef.current && phaseRef.current === 'idle' && !fatalErrorRef.current) {
        startSessionRef.current('standby')
      }
    }

    window.addEventListener('click', onFirstGesture, { passive: true })
    window.addEventListener('keydown', onFirstGesture, { passive: true })
    return () => {
      window.removeEventListener('click', onFirstGesture)
      window.removeEventListener('keydown', onFirstGesture)
    }
  }, [autoArm, isSupported, needsGestureUnlock])

  // Watchdog resilience: re-arm Chrome SpeechRecognition if standby silently stalls after inactivity
  useEffect(() => {
    if (!autoArm || !isSupported || !handsFreeEnabled || needsGestureUnlock) return
    const timer = window.setInterval(() => {
      if (
        unmountedRef.current ||
        !handsFreeRef.current ||
        isSpeakingTtsRef.current ||
        pausedForTtsRef.current ||
        fatalErrorRef.current ||
        intentionalStopRef.current
      ) {
        return
      }
      if (phaseRef.current === 'standby') {
        const silentForMs =
          lastActivityMsRef.current > 0 ? Date.now() - lastActivityMsRef.current : 0
        if (recognitionRef.current === null || silentForMs > 45_000) {
          startSessionRef.current('standby')
        }
      }
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [autoArm, handsFreeEnabled, isSupported, needsGestureUnlock])

  useEffect(() => {
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      clearTimers()
      if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current)
      if (ttsResumeTimerRef.current !== null) window.clearTimeout(ttsResumeTimerRef.current)
      if (recognitionRef.current) {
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
  }, [clearTimers])

  const resumeStandbyAfterTts = useCallback(() => {
    if (!isSpeakingTtsRef.current) return
    isSpeakingTtsRef.current = false
    if (ttsResumeTimerRef.current !== null) {
      window.clearTimeout(ttsResumeTimerRef.current)
      ttsResumeTimerRef.current = null
    }
    if (!unmountedRef.current && pausedForTtsRef.current && handsFreeRef.current) {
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
        if (recognitionRef.current && phaseRef.current !== 'idle') {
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

        // Safety fallback in case browser speechSynthesis onend stalls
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

  const stopListening = useCallback(() => {
    if (phaseRef.current === 'capturing') {
      commitCapturedCommand()
      return
    }
    resetCaptureBuffers()
    setPhaseSync('idle')
    intentionalStopRef.current = true
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore stop errors
      }
    }
  }, [commitCapturedCommand, resetCaptureBuffers, setPhaseSync])

  const startListening = useCallback(() => {
    unlockedRef.current = true
    setNeedsGestureUnlock(false)
    resetCaptureBuffers()
    if (recognitionRef.current && phaseRef.current === 'standby') {
      // Transition cleanly from standby to active capture on the live stream
      playWakeChime()
      captureStartResultIdxRef.current = lastProcessedResultLenRef.current
      setPhaseSync('capturing')
      armSilenceTimer(false)
      return
    }
    startRecognitionSession('capturing')
  }, [armSilenceTimer, resetCaptureBuffers, setPhaseSync, startRecognitionSession])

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
    if (handsFreeRef.current) {
      handsFreeRef.current = false
      setHandsFreeEnabled(false)
      resetCaptureBuffers()
      setPhaseSync('idle')
      intentionalStopRef.current = true
      if (recognitionRef.current) {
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
  }, [resetCaptureBuffers, setPhaseSync, startRecognitionSession])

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
    toggleListening,
    toggleHandsFree,
    speak,
  }
}
