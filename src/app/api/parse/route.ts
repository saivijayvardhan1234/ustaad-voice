import { NextResponse } from 'next/server'
import { parseVoiceCommand } from '@/lib/voiceParser'

export const dynamic = 'force-dynamic'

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

  try {
    const body = (await request.json()) as {
      text?: unknown
      activePlate?: unknown
    }
    text = typeof body.text === 'string' ? body.text.trim() : ''
    activePlate = typeof body.activePlate === 'string' ? body.activePlate : undefined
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

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    const localParsed = text ? parseVoiceCommand(text, activePlate) : null
    return NextResponse.json({
      mode: 'local',
      keyConfigured: false,
      message: 'GEMINI_API_KEY not set — running Zero-Key Local Voice Engine',
      parsed: localParsed,
    })
  }

  if (!text) {
    return NextResponse.json({
      mode: 'hybrid',
      keyConfigured: true,
      message: 'No text provided',
      parsed: null,
    })
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`
    const prompt = [
      'Extract structured workshop intent JSON for an Indian two-wheeler mechanic command.',
      `Active vehicle plate: ${activePlate ?? 'none'}.`,
      `Command: "${text}".`,
      'Return JSON with keys: intent (NAVIGATE_TAB|SELECT_BAY|SET_CUSTOMER_PHONE|CREATE_JOB_CARD|RECALL_HISTORY|UPDATE_PRICE|REMOVE_ITEM|ADD_ITEM|ORDER_PARTS|WORKFLOW_ACTION|UNCERTAIN_INPUT), summary (string), spokenReply (short Hinglish string).',
    ].join(' ')

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
          maxOutputTokens: 256,
        },
      }),
      signal: AbortSignal.timeout(4500),
    })

    if (!response.ok) {
      const localParsed = parseVoiceCommand(text, activePlate)
      return NextResponse.json({
        mode: 'local',
        keyConfigured: true,
        fallbackReason: `Gemini HTTP ${response.status}`,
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

    return NextResponse.json({
      mode: 'hybrid',
      keyConfigured: true,
      cloudHint,
      parsed: parseVoiceCommand(text, activePlate),
    })
  } catch {
    return NextResponse.json({
      mode: 'local',
      keyConfigured: true,
      fallbackReason: 'Cloud timeout/network fallback',
      parsed: parseVoiceCommand(text, activePlate),
    })
  }
}
