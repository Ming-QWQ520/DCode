# @dcode/dsh-cli

The native `dcode` command-line entry.

```bash
corepack yarn build            # build apps/desktop/lib first
corepack yarn dcode --help
```

`bin/dcode.mjs` loads `dcode-desktop/lib/desktop-cli.js`; the implementation, flags, and tests live
in `apps/desktop/src/desktop-cli.ts` so the packaged application and this CLI share one code path.
