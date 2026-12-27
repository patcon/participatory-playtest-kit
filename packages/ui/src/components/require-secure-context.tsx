import type { ReactNode } from "react";

/**
 * Its children on https or localhost; elsewhere, a page that says to use https. Browsers leave
 * `crypto.randomUUID()`, which the agents SDK calls while rendering, and motion sensors out of plain http pages.
 */
export function RequireSecureContext({ children }: { children: ReactNode }) {
  return window.isSecureContext ? children : <InsecurePage />;
}

function InsecurePage() {
  const { host, port, pathname, search, hash } = window.location;
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-lg font-medium">This page needs https</h1>
      <p className="text-sm text-muted-foreground">
        It was opened over plain http, where browsers turn off features it depends on.
      </p>
      <a
        className="flex h-10 items-center justify-center rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        href={`https://${host}${pathname}${search}${hash}`}
      >
        Open with https
      </a>
      {port !== "" && (
        <p className="text-sm text-muted-foreground">
          If that doesn’t load, this is probably a dev server started with <code>dev:share</code>,
          which has no https of its own. Open the <code>Tunnel:</code> address it printed, or use{" "}
          <code>localhost</code> on the computer running it.
        </p>
      )}
    </main>
  );
}
