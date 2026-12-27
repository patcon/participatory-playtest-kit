import type { ComponentType } from "react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import { Card, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/shadcn/card";

export interface Demo {
  manifest: DemoManifest;
  /** One plain sentence: what people do, and what comes of it. */
  description: string;
  Drawing: ComponentType;
}

/** The landing page: a card for each demo, linking to `/<name>`. */
export function DemoList({ demos }: { demos: Array<[name: string, demo: Demo]> }) {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-2xl font-medium">Participatory Playtest Kit</h1>
        <p className="text-muted-foreground">
          Activities for a room of people. Everyone joins from their phone, an emcee runs the
          session from theirs, and a front screen shows the room. Each demo starts a new session,
          and you can try it alone on a computer with simulated participants.
        </p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {demos.map(([name, { manifest, description, Drawing }]) => (
          <li key={name}>
            <a
              className="group block h-full rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              href={`/${name}`}
            >
              <Card className="h-full pt-0 transition-shadow group-hover:ring-foreground/30">
                <Drawing />
                <CardHeader>
                  <CardTitle>
                    <h2>{manifest.name}</h2>
                  </CardTitle>
                  <CardDescription>{description}</CardDescription>
                </CardHeader>
              </Card>
            </a>
          </li>
        ))}
      </ul>
      <a
        className="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        href="https://github.com/patcon/participatory-playtest-kit"
      >
        Source on GitHub
      </a>
    </main>
  );
}
