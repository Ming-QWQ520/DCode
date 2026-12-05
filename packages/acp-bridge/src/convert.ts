/**
 * Pure ACP ⇄ DSH conversions, following anywhere-labs/dsh-desktop's `src/acp/convert.ts`.
 * The scaffold maps prompt content blocks and stop reasons; session events join when the
 * session adapter lands.
 */

/** ACP content block kinds a prompt may carry. */
export type AcpContentBlock =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'image'; readonly mimeType: string; readonly data: string }
  | { readonly type: 'audio'; readonly mimeType: string; readonly data: string }
  | { readonly type: 'resource_link'; readonly uri: string; readonly name: string }

/** DSH prompt shape the Host's Session Controller accepts. */
export interface DshPrompt {
  readonly text: string
  readonly images: readonly string[]
  readonly audio: readonly string[]
}

/** One DSH stop reason, as the follow stream reports it. */
export type DshStopReason = 'end-turn' | 'max-tokens' | 'cancelled' | 'refusal' | 'error' | 'unknown'

/** ACP stop reasons for `session/update` turn ends. */
export type AcpStopReason = 'end_turn' | 'max_tokens' | 'cancelled' | 'refusal'

/**
 * Convert one ACP prompt content array to the DSH prompt the Host accepts.
 * @param blocks - ACP content blocks of one `session/prompt` call.
 * @returns The DSH prompt; unsupported blocks are skipped, never fatal.
 */
export function convertPrompt(blocks: readonly AcpContentBlock[]): DshPrompt {
  const text: string[] = []
  const images: string[] = []
  const audio: string[] = []
  for (const block of blocks) {
    if (block.type === 'text') text.push(block.text)
    else if (block.type === 'image') images.push(`${block.mimeType};base64,${block.data}`)
    else if (block.type === 'audio') audio.push(`${block.mimeType};base64,${block.data}`)
    // resource_link and future kinds surface as text mentions until the adapter wires them.
    else if (block.type === 'resource_link') text.push(block.uri)
  }
  return { text: text.join('\n'), images, audio }
}

/**
 * Map one DSH stop reason onto ACP's closed vocabulary.
 * @param reason - Stop reason from the follow stream.
 * @returns The ACP stop reason; `unknown` degrades to `end_turn`.
 */
export function convertStopReason(reason: DshStopReason): AcpStopReason {
  switch (reason) {
    case 'max-tokens': return 'max_tokens'
    case 'cancelled': return 'cancelled'
    case 'refusal': return 'refusal'
    default: return 'end_turn'
  }
}
