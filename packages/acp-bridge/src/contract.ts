/**
 * Local contract between the ACP bridge plugin inside the DCode Host and the stdio launcher an
 * ACP client spawns, following anywhere-labs/dsh-desktop's `dsh-agent-bridge` layout.
 */

/** Wire version of the local bridge contract; bump on incompatible changes. */
export const CONTRACT_VERSION = 1

/** Protocol identity recorded in the endpoint file a launcher discovers. */
export const PROTOCOL = 'dcode-acp'

/** MeshCall service name the bridge plugin serves inside the Host process. */
export const RPC_SERVICE = 'dcode.acp.v1.Acp'

/** Metadata key the launcher presents its per-instance token under. */
export const TOKEN_METADATA = 'dcode-acp-token'

/** Status of the scaffold: the transport framing is real, the session adapter is not wired yet. */
export const ACP_BRIDGE_STATUS = 'scaffold' as const

/** ACP protocol revision this scaffold targets (agent side). */
export const ACP_PROTOCOL_VERSION = 1

/** One JSON-RPC message in either direction; the bridge carries them untouched. */
export interface AcpMessage {
  readonly jsonrpc: '2.0'
  readonly id?: number | string
  readonly method?: string
  readonly params?: unknown
  readonly result?: unknown
  readonly error?: { readonly code: number; readonly message: string; readonly data?: unknown }
}

/** Bridge status snapshot the management surface reports. */
export interface BridgeInfo {
  readonly protocol: typeof PROTOCOL
  readonly contractVersion: typeof CONTRACT_VERSION
  readonly acpProtocolVersion: number
  readonly bridgeVersion: string
  readonly pid: number
  readonly connections: number
  readonly followed: number
}

/**
 * Validate one decoded NDJSON frame as an ACP JSON-RPC message.
 * @param value - Parsed JSON value of one line.
 * @returns The message, or undefined when the frame is not a JSON-RPC message.
 */
export function parseAcpMessage(value: unknown): AcpMessage | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const record = value as Record<string, unknown>
  if (record.jsonrpc !== '2.0') return undefined
  if (record.method !== undefined && typeof record.method !== 'string') return undefined
  if (record.id !== undefined && typeof record.id !== 'number' && typeof record.id !== 'string') return undefined
  if (record.error !== undefined) {
    const error = record.error
    if (typeof error !== 'object' || error === null || typeof (error as { message?: unknown }).message !== 'string') return undefined
  }
  return value as AcpMessage
}
