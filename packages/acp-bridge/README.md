# @dcode/acp-bridge

Scaffold for Agent Client Protocol (ACP) bridging between DCode and external agents or clients,
modeled on [anywhere-labs/dsh-desktop](https://github.com/anywhere-labs/dsh-desktop)'s
`dsh-agent-bridge` package.

DCode runs the DeepSeek Harness runtime in-process inside its Host child process, so DCode is the
ACP **agent (server)** side and editors are ACP **clients**. The intended data flow, matching the
reference project:

```
ACP client (editor/script)
  └─ spawns launcher ~/.dcode/acp/bin/dcode-acp          (src/launcher.ts)
       └─ stdio NDJSON JSON-RPC ⇄ the bridge entry        (src/stdio.ts)
            └─ local RPC into the Host process            (src/contract.ts, RPC_SERVICE)
                 └─ ACP agent: initialize / session/*     (src/convert.ts maps ACP ⇄ DSH)
                      └─ DSH Session Controller (sessions shared with the Desktop and Web)
```

What is real today:

- `src/contract.ts` — the wire contract (`CONTRACT_VERSION`, `PROTOCOL`, `RPC_SERVICE`, the token
  metadata key, `BridgeInfo`) and JSON-RPC frame validation.
- `src/stdio.ts` — NDJSON framing for stdin/stdout plus a complete scaffold agent loop that answers
  `initialize` with DCode's capabilities and replies method-not-found for everything else.
- `src/convert.ts` — pure ACP ⇄ DSH conversions for prompt content blocks and stop reasons.
- `src/launcher.ts` — the launcher directory layout and the generated POSIX/Windows script bodies.

What is deliberately missing until the session adapter lands: the MeshCall transport into the
Host, the follow-stream projection to `session/update`, permission and elicitation callbacks, and
the Cordis plugin entry that composes this package into a Profile. When that lands, DCode composes
the bridge through its Profile bundles like any other DSH plugin.
