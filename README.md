# Vite+ Monorepo Starter

A starter for creating a Vite+ monorepo.

## Development

- Check everything is ready:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run an app's development server, such as the counter's demo:

```bash
vp run counter-demo#dev
```

## Editor: Zed

`.zed/settings.json` uses language servers that come from two extensions. Zed doesn't install or suggest them from a project's settings, so install them yourself from Zed's Extensions page:

- **Oxc**: the `oxlint` and `oxfmt` servers, for lint while typing and format on save. Without it, Zed flags both settings blocks as unknown properties, and nothing formats on save.
- **TypeScript Language Server** (`tsgo`): TypeScript 7's own language server, `typescript-ls`, pinned to the project's TypeScript so Zed reports what `vp check` does. Zed's default, vtsls, is turned off for TypeScript, so without this extension TypeScript files get no type checking.

CSS files run Zed's built-in Tailwind language server in place of the default CSS one, which flags Tailwind v4's `@source`, `@theme` and `@custom-variant` as unknown at-rules. It needs no extension.
