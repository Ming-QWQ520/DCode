/**
 * ACP (Agent Client Protocol) bridging for DCode.
 *
 * Scaffold modeled on anywhere-labs/dsh-desktop's `dsh-agent-bridge` package: the Host-side
 * plugin exposes DSH sessions to external ACP clients (editors, scripts) over a stdio
 * launcher. The framing, contract, conversions, and launcher layout below are real and tested;
 * the Host-side session adapter is intentionally not wired to the running runtime yet.
 */

export {
  ACP_BRIDGE_STATUS,
  ACP_PROTOCOL_VERSION,
  BridgeInfo,
  CONTRACT_VERSION,
  PROTOCOL,
  RPC_SERVICE,
  TOKEN_METADATA,
  parseAcpMessage,
  type AcpMessage,
} from './contract.ts'
export {
  AcpContentBlock,
  AcpStopReason,
  DshPrompt,
  DshStopReason,
  convertPrompt,
  convertStopReason,
} from './convert.ts'
export {
  acpBinDirectory,
  acpEndpointPath,
  acpHomeDirectory,
  acpHostDirectory,
  acpLauncherPath,
  acpWindowsLauncherPath,
  posixLauncherScript,
  windowsLauncherScript,
} from './launcher.ts'
export {
  AcpSink,
  StdinFrame,
  decodeStdinFrames,
  encodeFrame,
  initializeResult,
  runScaffoldAgentLoop,
} from './stdio.ts'
