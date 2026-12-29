# cf-agent-app

Generates a [`room`](../../packages/room/README.md) feature on the Cloudflare [Agents SDK](https://developers.cloudflare.com/agents/), and the thin app that serves it. `packages/features/<name>` holds a starter counter: the feature, its screens, its sims and its Simulator pane. `apps/<name>-app` serves the screens as a React SPA and Worker. With `--demo`, [`apps/kitchen-sink-demo`](../../apps/kitchen-sink-demo/README.md) also shows them at `/<name>`, inside the [`demo-shell`](../../packages/demo-shell/README.md), and `packages/demos/src/<name>.tsx` holds the demo's manifest, exported as `@workspace/demos/<name>`.

```bash
vp create cf-agent-app --no-interactive -- --name my-thing           # packages/features/my-thing, apps/my-thing-app
vp create cf-agent-app --no-interactive -- --name my-thing --demo    # also /my-thing in the kitchen sink
vp run -t my-thing-app#build                                         # before the first commit (with --demo, kitchen-sink-demo#build too)
```

`--name` becomes the feature's package name; the app is `<name>-app`, which is also its Cloudflare Worker name (lowercase letters, digits and dashes). The folders follow the names, so there's no `--directory`. Without `--no-interactive`, the generator waits on bingo's prompt.

The pre-commit type check needs the workspace packages the apps use built and `.cloudflare/types` written; `vp run -t <name>-app#build` does both.

## How it works

The template is real packages: `packages/features/counter` and `apps/counter-app`. `src/template.ts` copies them (skipping `node_modules`, `.cloudflare`, `.wrangler`, `dist`, `.dev.vars*`) and renames them in the places listed in `SOURCES`. In the app, that includes its dependency on `@workspace/counter`, its imports from `@workspace/counter/...` and `@workspace/counter/styles.css`. With `--demo` it also copies `packages/demos/src/counter.tsx` as `<name>.tsx`, and rewrites `packages/demos/package.json` with that entry and a dependency on the new feature. In the kitchen sink it adds the feature beside the counter: its dependency, styles, room class, route, Durable Object, and a card with a stand-in description and the counter's drawing. So the template is always linted, type-checked and built with the rest of the workspace.

If a source changes where its name appears, generation fails with `Template drift`: a `from` in `SOURCES` no longer matches, a line that new lines go after has changed, or a copied file still says `counter-app` after renaming. Update `SOURCES`; `vp run cf-agent-app#test` checks this.

Vite+ runs local generators from their parent folder (`tools/`); `bin/index.ts` hands Bingo the repo root, so the feature and its app land in their own folders.
