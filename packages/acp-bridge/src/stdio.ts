/**
 * NDJSON stdio framing for the ACP bridge, following anywhere-labs/dsh-desktop's `src/stdio.ts`:
 * an ACP client spawns the launcher, and JSON-RPC frames flow one-per-line over stdin/stdout.
 */

import { ACP_PROTOCOL_VERSION, parseAcpMessage, type AcpMessage } from './contract.ts'

/** Transport-neutral sink the framer writes validated messages to. */
export type AcpSink = (message: AcpMessage) => void

/** One parsed stdin line: a message, or a framing error to count and skip. */
export type StdinFrame = { readonly message: AcpMessage; readonly error?: undefined } | { readonly message?: undefined; readonly error: string }

/**
 * Decode one stdin chunk into validated frames, buffering partial lines.
 * @param chunk - Bytes or text read from the ACP client.
 * @param encoding - Encoding when `chunk` is a Buffer.
 * @returns Decoded frames; `pending` carries an unterminated line to the next chunk.
 */
export function decodeStdinFrames(
  state: { pending: string },
  chunk: string | Uint8Array,
  encoding: BufferEncoding = 'utf8',
): { readonly frames: readonly StdinFrame[]; readonly pending: string } {
  const text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString(encoding)
  const joined = state.pending + text
  const lines = joined.split('\n')
  const pending = lines.pop() ?? ''
  const frames: StdinFrame[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === '') continue
    let decoded: unknown
    try {
      decoded = JSON.parse(trimmed)
    } catch {
      frames.push({ error: `unparseable JSON frame: ${trimmed.slice(0, 120)}` })
      continue
    }
    const message = parseAcpMessage(decoded)
    if (message === undefined) {
      frames.push({ error: 'frame is not a JSON-RPC 2.0 message' })
      continue
    }
    frames.push({ message })
  }
  return { frames, pending }
}

/** Encode one outgoing message as an NDJSON line. */
export function encodeFrame(message: AcpMessage): string {
  return `${JSON.stringify(message)}\n`
}

/** The `initialize` response this scaffold answers with. */
export function initializeResult(agentVersion: string): AcpMessage {
  return {
    jsonrpc: '2.0',
    result: {
      protocolVersion: ACP_PROTOCOL_VERSION,
      agentInfo: { name: 'dcode-acp-bridge', title: 'DCode', version: agentVersion },
      agentCapabilities: {
        loadSession: true,
        promptCapabilities: { image: true, audio: false, embeddedContext: true },
        mcpCapabilities: { http: false, sse: false },
      },
      authMethods: [],
    },
  }
}

/**
 * A complete stdio agent loop for the scaffold: it answers `initialize`, acknowledges every
 * other request with a method-not-found error, and forwards notifications to the sink.
 * @param input - Full decoded stdin text.
 * @param write - Sink for response frames (already NDJSON-encoded lines).
 * @param agentVersion - Version reported in `initialize`.
 * @returns How many frames were handled; unparseable lines are counted and skipped.
 */
export function runScaffoldAgentLoop(input: string, write: (line: string) => void, agentVersion: string): { handled: number; skipped: number } {
  const state = { pending: '' }
  const { frames } = decodeStdinFrames(state, input)
  let handled = 0
  let skipped = 0
  for (const frame of frames) {
    if (frame.error !== undefined) { skipped++; continue }
    const { message } = frame
    if (message.id !== undefined && message.method !== undefined) {
      const response: AcpMessage = message.method === 'initialize'
        ? { ...initializeResult(agentVersion), id: message.id }
        : { jsonrpc: '2.0', id: message.id, error: { code: -32601, message: `method not found: ${message.method} (ACP bridge is a scaffold)` } }
      write(encodeFrame(response))
      handled++
    } else if (message.method !== undefined) {
      handled++
    } else {
      skipped++
    }
  }
  return { handled, skipped }
}
