# cf-agent-app

Generates a Cloudflare [Agents SDK](https://developers.cloudflare.com/agents/) app in `apps/`: a React SPA using `@workspace/ui`, a Worker, and a starter `Counter` Agent whose state syncs live across tabs.

```bash
vp create cf-agent-app -- --name my-app                   # creates apps/my-app
vp create cf-agent-app -- --name my-app --directory other # creates apps/other
vp create                                                 # pick it interactively
```

`--name` becomes the package name and the Cloudflare Worker name (lowercase letters, digits and dashes).

## How it works

The template is the real `apps/counter` app: `src/template.ts` copies it (skipping `node_modules`, `.cloudflare`, `.wrangler`, `dist`, `.dev.vars*`) and renames it in the places listed in `RENAMES`. So the template is always linted, type-checked and built with the rest of the workspace.

If `apps/counter` changes where its name appears, generation fails with `Template drift`. Update `RENAMES`; `vp run cf-agent-app#test` checks this.

Vite+ runs local generators from their parent folder (`tools/`); `bin/index.ts` resolves `--directory` from `apps/` instead.
