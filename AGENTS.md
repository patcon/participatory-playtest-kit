<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# Emcee controls

The emcee's page is quick access to the current step. The Tools drawer is the full configuration, so a control is never on the page alone.

The two needn't share components. The page has large buttons made for fast pressing. The drawer is an advanced settings area, so its inputs are plain: selects, sliders, switches and text fields. Split it into tabs by what they set, as far as is sensible, and use the names other features use for the same thing, such as `Phones`, `Front`, `Canvas` and `Audio`. See `docs/intent/feature-room.md`.

# Motion data

When you need to know how a finger should move, such as for a simulation, an animation or a film, don't guess or ask for it in words. Look in `tools/motion-takes/takes/` for a take that fits. If there's none, ask the user to record one: start `vp run @workspace/motion-takes#dev`, give them http://localhost:5200 (`/?v=<YouTube id>` if it's a reaction to a video), and say what to show and what to name it. See `tools/motion-takes/README.md` for the format.

Takes are ignored by git, so another worktree or clone has none. Commit any that code comes to depend on.

# Videos

A new film in `tools/room-videos` fades in, has people join by scanning the QR code, and fades out at the end, unless asked for otherwise. See its README, "What every film does".
