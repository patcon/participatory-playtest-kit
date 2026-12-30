import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import { Emcee, Front, Participate } from "@workspace/valence-watch-party/screens";
import { RequireSecureContext } from "@workspace/ui/components/require-secure-context";

const VIEWS = { front: Front, participate: Participate, emcee: Emcee };

function isPage(page: string | undefined): page is keyof typeof VIEWS {
  return page !== undefined && Object.hasOwn(VIEWS, page);
}

/** `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens. */
function App() {
  const [uuid, page, ...rest] = location.pathname.split("/").filter(Boolean);
  if (uuid === undefined) {
    location.replace(`/${crypto.randomUUID()}/emcee${location.search}`);
    return null;
  }
  const View = rest.length === 0 && isPage(page) ? VIEWS[page] : undefined;
  return (
    <main className="grid min-h-svh place-items-center">
      {View ? <View uuid={uuid} /> : <p className="text-sm text-muted-foreground">Not found</p>}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RequireSecureContext>
      <App />
    </RequireSecureContext>
  </StrictMode>,
);
