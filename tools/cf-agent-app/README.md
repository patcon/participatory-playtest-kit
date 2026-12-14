# cf-agent-app

Generates a [`room`](../../packages/room/README.md) feature on the Cloudflare [Agents SDK](https://developers.cloudflare.com/agents/), and the thin apps that serve it. `packages/features/<name>` holds a starter counter: the feature, its screens, its sims and its Simulator pane. `apps/<name>-app` serves the screens as a React SPA and Worker. With `--demo`, `apps/<name>-demo` also shows them inside the `/:uuid/demo` shell from [`demo-shell`](../../packages/demo-shell/README.md), and `packages/demos/src/<name>.tsx` holds the demo's manifest, exported as `@workspace/demos/<name>`.

```bash
vp create cf-agent-app --no-interactive -- --name my-thing           # packages/features/my-thing, apps/my-thing-app
vp create cf-agent-app --no-interactive -- --name my-thing --demo    # also apps/my-thing-demo
vp run -t my-thing-app#build                                         # before the first commit (my-thing-demo with --demo)
```

`--name` becomes the feature's package name; the apps are `<name>-app` and `<name>-demo`, which are also their Cloudflare Worker names (lowercase letters, digits and dashes). The folders follow the names, so there's no `--directory`. Without `--no-interactive`, the generator waits on bingo's prompt.

The pre-commit type check needs the workspace packages the apps use built and `.cloudflare/types` written; `vp run -t <name>-app#build` does both.

## How it works

The template is real packages: `packages/features/counter`, `apps/counter-app` and, with `--demo`, `apps/counter-demo`. `src/template.ts` copies them (skipping `node_modules`, `.cloudflare`, `.wrangler`, `dist`, `.dev.vars*`) and renames them in the places listed in `SOURCES`. In the apps, that includes their dependency on `@workspace/counter`, their imports from `@workspace/counter/...` and `@workspace/counter/styles.css`. With `--demo` it also copies `packages/demos/src/counter.tsx` as `<name>.tsx`, and rewrites `packages/demos/package.json` with that entry and a dependency on the new feature. So the template is always linted, type-checked and built with the rest of the workspace.

If a source changes where its name appears, generation fails with `Template drift`: a `from` in `SOURCES` no longer matches, or, for the apps, a copied file still says `counter-app` or `counter-demo` after renaming. Update `SOURCES`; `vp run cf-agent-app#test` checks this.

Vite+ runs local generators from their parent folder (`tools/`); `bin/index.ts` hands Bingo the repo root, so the feature and its apps land in their own folders.
