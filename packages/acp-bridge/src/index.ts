/**
 * ACP (Agent Client Protocol) bridging for DCode.
 *
 * DCode runs the DeepSeek Harness runtime in-process, so no ACP transport ships today. This
 * package is the future home of the adapter that lets external ACP agents and clients attach to a
 * DCode session; it deliberately exports no runtime yet.
 */
export const ACP_BRIDGE_STATUS = 'not-implemented' as const
