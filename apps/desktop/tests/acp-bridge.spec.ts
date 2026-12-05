import { describe, expect, it } from 'vitest'
import {
  acpLauncherPath,
  acpWindowsLauncherPath,
  posixLauncherScript,
  windowsLauncherScript,
} from '@dcode/acp-bridge/launcher.ts'
import { ACP_PROTOCOL_VERSION, parseAcpMessage } from '@dcode/acp-bridge/contract.ts'
import { convertPrompt, convertStopReason } from '@dcode/acp-bridge/convert.ts'
import { decodeStdinFrames, encodeFrame, initializeResult, runScaffoldAgentLoop } from '@dcode/acp-bridge/stdio.ts'

describe('ACP contract', () => {
  it('accepts JSON-RPC 2.0 messages and rejects everything else', () => {
    expect(parseAcpMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })).toBeDefined()
    expect(parseAcpMessage({ jsonrpc: '2.0', id: 1, result: null })).toBeDefined()
    expect(parseAcpMessage({ jsonrpc: '1.0', method: 'x' })).toBeUndefined()
    expect(parseAcpMessage({ jsonrpc: '2.0', method: 7 })).toBeUndefined()
    expect(parseAcpMessage({ jsonrpc: '2.0', id: true })).toBeUndefined()
    expect(parseAcpMessage({ jsonrpc: '2.0', id: 1, error: { code: 1 } })).toBeUndefined()
  })

  it('answers initialize with the scaffold capabilities', () => {
    expect(initializeResult('0.1.0')).toMatchObject({
      jsonrpc: '2.0',
      result: { protocolVersion: ACP_PROTOCOL_VERSION, agentInfo: { name: 'dcode-acp-bridge', title: 'DCode', version: '0.1.0' } },
    })
  })
})

describe('ACP conversions', () => {
  it('converts prompt content blocks to the DSH prompt', () => {
    const prompt = convertPrompt([
      { type: 'text', text: 'hello' },
      { type: 'image', mimeType: 'image/png', data: 'AAAA' },
      { type: 'resource_link', uri: 'file:///tmp/plan.md', name: 'plan' },
    ])
    expect(prompt).toEqual({ text: 'hello\nfile:///tmp/plan.md', images: ['image/png;base64,AAAA'], audio: [] })
  })

  it('maps DSH stop reasons onto the ACP vocabulary', () => {
    expect(convertStopReason('end-turn')).toBe('end_turn')
    expect(convertStopReason('max-tokens')).toBe('max_tokens')
    expect(convertStopReason('cancelled')).toBe('cancelled')
    expect(convertStopReason('refusal')).toBe('refusal')
    expect(convertStopReason('unknown')).toBe('end_turn')
  })
})

describe('ACP stdio framing', () => {
  it('decodes NDJSON lines, buffering a partial tail', () => {
    const state = { pending: '' }
    const first = decodeStdinFrames(state, '{"jsonrpc":"2.0","id":1,"method":"initialize"}\n{"jsonrpc":"2.0"')
    expect(first.frames).toHaveLength(1)
    expect(first.pending).toBe('{"jsonrpc":"2.0"')
    const second = decodeStdinFrames({ pending: first.pending }, ',"method":"x"}\n\n')
    expect(second.frames).toHaveLength(1)
    expect(second.frames[0]?.message?.method).toBe('x')
    expect(second.pending).toBe('')
  })

  it('counts unparseable and non-RPC frames as errors', () => {
    const { frames } = decodeStdinFrames({ pending: '' }, 'not json\n{"id":1}\n[]\n')
    expect(frames.filter(frame => frame.error !== undefined)).toHaveLength(3)
    const bare = decodeStdinFrames({ pending: '' }, '{"jsonrpc":"2.0"}\n')
    expect(bare.frames[0]?.message).toBeDefined()
  })

  it('round-trips one frame through the encoder', () => {
    const line = encodeFrame({ jsonrpc: '2.0', id: 7, result: { ok: true } })
    expect(line.endsWith('\n')).toBe(true)
    expect(JSON.parse(line)).toEqual({ jsonrpc: '2.0', id: 7, result: { ok: true } })
  })
})

describe('ACP scaffold agent loop', () => {
  it('answers initialize and reports other methods as not found', () => {
    const written: string[] = []
    const input = [
      '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}',
      '{"jsonrpc":"2.0","id":2,"method":"session/new","params":{}}',
      '{"jsonrpc":"2.0","method":"$/cancel"}',
    ].join('\n') + '\n'
    const result = runScaffoldAgentLoop(input, line => { written.push(line) }, '1.2.3')
    expect(result).toEqual({ handled: 3, skipped: 0 })
    const responses = written.map(line => JSON.parse(line) as { id: number; result?: { agentInfo?: unknown }; error?: { code: number } })
    expect(responses[0]?.result?.agentInfo).toMatchObject({ version: '1.2.3' })
    expect(responses[1]?.error?.code).toBe(-32601)
  })

  it('skips garbage lines without failing the loop', () => {
    const written: string[] = []
    const result = runScaffoldAgentLoop('garbage\n42\n', line => { written.push(line) }, '0')
    expect(result).toEqual({ handled: 0, skipped: 2 })
    expect(written).toEqual([])
  })
})

describe('ACP launcher layout', () => {
  it('places the launcher and endpoint under the DCode home', () => {
    expect(acpLauncherPath('/home/me/.dcode')).toBe('/home/me/.dcode/acp/bin/dcode-acp')
    expect(acpWindowsLauncherPath('C:\\Users\\me\\.dcode')).toBe('C:\\Users\\me\\.dcode\\acp\\bin\\dcode-acp.cmd')
  })

  it('generates platform launcher scripts that exec the bridge entry', () => {
    expect(posixLauncherScript('/app/lib/stdio.js')).toContain('exec "$(dirname "$0")/../runtime/node" "/app/lib/stdio.js" "$@"')
    const script = windowsLauncherScript('C:\\app\\lib\\stdio.js')
    expect(script).toContain('stdio.js')
    // CRLF line endings only: every newline belongs to a \r\n pair.
    expect(script.split('\n').every(line => line === '' || line.endsWith('\r'))).toBe(true)
  })
})
