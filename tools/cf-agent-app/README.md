# cf-agent-app

Generates a Cloudflare [Agents SDK](https://developers.cloudflare.com/agents/) app in `apps/`: a React SPA using `@workspace/ui`, a Worker, and a starter `Counter` Agent whose state syncs live across tabs. With `--demo`, the app runs inside the `/:uuid/demo` shell from [`demo-shell`](../../packages/demo-shell/README.md), with one counter per demo session.

```bash
vp create cf-agent-app --no-interactive -- --name my-app                   # creates apps/my-app
vp create cf-agent-app --no-interactive -- --name my-app --demo            # inside the demo shell
vp create cf-agent-app --no-interactive -- --name my-app --directory other # creates apps/other
vp run -t my-app#build                                                     # before the first commit
```

`--name` becomes the package name and the Cloudflare Worker name (lowercase letters, digits and dashes). Without `--no-interactive`, the generator waits on bingo's prompt.

The pre-commit type check needs the workspace packages the app uses built and `.cloudflare/types` written; `vp run -t my-app#build` does both.

## How it works

The template is a real app, `apps/counter` or with `--demo` `apps/counter-demo`: `src/template.ts` copies it (skipping `node_modules`, `.cloudflare`, `.wrangler`, `dist`, `.dev.vars*`) and renames it in the places listed in `RENAMES`. So the template is always linted, type-checked and built with the rest of the workspace.

If either app changes where its name appears, generation fails with `Template drift`: a `from` in `RENAMES` no longer matches, or, for `apps/counter-demo`, a copied file still says `counter-demo` after renaming. Update `RENAMES`; `vp run cf-agent-app#test` checks this.

Vite+ runs local generators from their parent folder (`tools/`); `bin/index.ts` resolves `--directory` from `apps/` instead.
