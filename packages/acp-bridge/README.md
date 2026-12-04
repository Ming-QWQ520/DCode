# @dcode/acp-bridge

Scaffold for Agent Client Protocol (ACP) bridging between DCode and external agents or clients.

DCode runs the DeepSeek Harness runtime in-process inside its Host child process, and the bundled
Agents Anywhere bridge (`@agents-anywhere/dsh-bridge-next`, vendored under `vendor/agents-anywhere/`)
already covers remote control. ACP transport is therefore not implemented yet:

- `src/index.ts` exports only `ACP_BRIDGE_STATUS` so the workspace boundary exists.
- When ACP support lands, the session adapter belongs here and DCode composes it through its Profile
  bundles like any other DSH plugin.
