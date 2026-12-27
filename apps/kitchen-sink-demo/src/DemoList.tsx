import type { ComponentType } from "react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import { Card, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/shadcn/card";

export interface Demo {
  manifest: DemoManifest;
  /** One plain sentence: what people do, and what comes of it. */
  description: string;
  Drawing: ComponentType;
}

/** How a demo is laid out, and where its activity fits in events and playtests. */
const CONTEXT = [
  {
    title: "Demo layout",
    text: "Every activity has three kinds of screen: participants' phones, the emcee's phone, and a front screen for the room. On a computer, each demo shows the front screen beside a phone, with tools that simulate a crowd.",
  },
  {
    title: "In an event",
    text: 'An activity is intended to be just one part of a larger in-person event, where an emcee runs several in a row from an "event playlist" of sorts.',
  },
  {
    title: "In a playtest",
    text: "A playtest is a smaller event, where a group tries one or more activities to help develop the screens and the event format.",
  },
];

/** The landing page: what the demos are, and a card for each demo, linking to `/<name>`. */
export function DemoList({ demos }: { demos: Array<[name: string, demo: Demo]> }) {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-6">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="text-2xl font-medium">Participatory Playtest Kit</h1>
          <p className="text-muted-foreground">
            Activities that a room of people take part in from their phones. Each demo below is one
            proposed activity on its own.
          </p>
          <p className="text-muted-foreground">
            The intent is to start running regular weekly open playtests in Toronto, to grow the
            capacity of new contributors to the project, and to work up to running larger events for
            new forms of discussion and participation.
          </p>
        </div>
        <div className="grid gap-4 text-sm lg:grid-cols-3">
          {CONTEXT.map(({ title, text }) => (
            <section className="flex max-w-2xl flex-col gap-1" key={title}>
              <h2 className="font-medium">{title}</h2>
              <p className="text-muted-foreground">{text}</p>
            </section>
          ))}
        </div>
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
