# counter-demo

A single counter shared by every visitor, built with the [Agents SDK](https://developers.cloudflare.com/agents/). Changes sync live across tabs over WebSocket.

```sh
vp run counter-demo#dev     # local dev (cf dev)
vp run counter-demo#deploy  # build and deploy (needs `cf` login)
```

- `worker/index.ts` — the `Counter` Agent. `@callable()` methods change the count with `setState`, which persists it and broadcasts it to every connected client. `validateStateChange` rejects state pushed directly by clients.
- `src/App.tsx` — `useAgent` connects to `/agents/counter/global`, renders `agent.state`, and calls `agent.stub.increment()` etc.
- `shared/counter.ts` — state type and callable surface shared by both sides, so the browser code never imports Worker code.
- `cloudflare.config.ts` — Worker config (`cf/config`). The Worker routes `/agents/counter/:name` itself via `ctx.exports.Counter`, because the SDK's `routeAgentRequest` only finds Agents on `env`.
