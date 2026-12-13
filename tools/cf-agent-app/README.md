# cf-agent-app

Generates a Cloudflare [Agents SDK](https://developers.cloudflare.com/agents/) app in `apps/`: a React SPA using `@workspace/ui`, a Worker, and and a starter counter: a [`room`](../../packages/room/README.md) feature, one per session, with its screens and sims. With `--demo`, it also writes `<name>-demo`, which imports the app's screens and shows them inside the `/:uuid/demo` shell from [`demo-shell`](../../packages/demo-shell/README.md).

```bash
vp create cf-agent-app --no-interactive -- --name my-app                   # creates apps/my-app
vp create cf-agent-app --no-interactive -- --name my-app --demo            # also apps/my-app-demo
vp create cf-agent-app --no-interactive -- --name my-app --directory other # creates apps/other
vp run -t my-app#build                                                     # before the first commit
```

`--name` becomes the package name and the Cloudflare Worker name (lowercase letters, digits and dashes). With `--demo`, `--directory` isn't allowed: the apps go in `apps/<name>` and `apps/<name>-demo`, because the demo depends on the app by name. Run `vp run -t my-app-demo#build` instead, which builds the app too. Without `--no-interactive`, the generator waits on bingo's prompt.

The pre-commit type check needs the workspace packages the app uses built and `.cloudflare/types` written; `vp run -t my-app#build` does both.

## How it works

The template is a real app, `apps/counter`, plus with `--demo` `apps/counter-demo`: `src/template.ts` copies them (skipping `node_modules`, `.cloudflare`, `.wrangler`, `dist`, `.dev.vars*`) and renames them in the places listed in `SOURCES`. In the demo, that includes its dependency on `counter` and its imports from `counter/...`. So the template is always linted, type-checked and built with the rest of the workspace.

If either app changes where its name appears, generation fails with `Template drift`: a `from` in `SOURCES` no longer matches, or, for `apps/counter-demo`, a copied file still says `counter-demo` after renaming. Update `SOURCES`; `vp run cf-agent-app#test` checks this.

Vite+ runs local generators from their parent folder (`tools/`); `bin/index.ts` resolves `--directory` from `apps/` instead.
