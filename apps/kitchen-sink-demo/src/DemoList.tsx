import type { ComponentType, ReactNode } from "react";
import type { DemoManifest } from "@workspace/demo-shell/react";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/shadcn/card";
import roomOfPhones from "./assets/room-of-phones.webp";

/** A video of a demo in use, on another site. */
interface DemoVideo {
  href: string;
  /** What it shows, for a demo with more than one. */
  label?: string;
}

export interface Demo {
  manifest: DemoManifest;
  /** One plain sentence: what people do, and what comes of it. */
  description: string;
  Drawing: ComponentType;
  videos?: ReadonlyArray<DemoVideo>;
}

/** How a demo is laid out, and where its activity fits in events and playtests. */
const CONTEXT = [
  {
    title: "Demo layout",
    text: "Every activity has three kinds of screen: participants' phones, the emcee's phone, and a front screen for the room. On a desktop display, each demo shows the front screen beside a phone, with tools that simulate a crowd.",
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

const PROFILES = [
  { label: "GitHub", href: "https://github.com/patcon" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/patcon-/" },
  { label: "Website", href: "https://nodescription.net" },
  { label: "Twitter", href: "https://twitter.com/patcon_" },
];

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="underline underline-offset-4 hover:text-foreground" href={href}>
      {children}
    </a>
  );
}

/** Lucide has no brand icons. */
function GitHubMark() {
  return (
    <svg aria-hidden className="size-6" fill="currentColor" viewBox="0 0 16 16">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/** Opens a demo's video in a new tab, from over its card's own link. */
function VideoLink({ name, href, label }: DemoVideo & { name: string }) {
  return (
    <a
      aria-label={`Video of ${name}${label ? `: ${label}` : ""}, in a new tab`}
      className="relative z-10 -m-2 flex items-center gap-1.5 rounded-lg p-2 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      <svg
        aria-hidden
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="m10 8 6 4-6 4z" />
      </svg>
      {label ?? "Video"}
    </a>
  );
}

/** The landing page: what the demos are, and a card for each demo, linking to `/<name>`. */
export function DemoList({ demos }: { demos: Array<[name: string, demo: Demo]> }) {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-medium">Participatory Playtest Kit</h1>
          <a
            aria-label="Source on GitHub"
            className="-m-2 rounded-lg p-2 text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            href="https://github.com/patcon/participatory-playtest-kit"
            title="Source on GitHub"
          >
            <GitHubMark />
          </a>
        </div>
        <div className="-mt-3 grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-x-10">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="text-muted-foreground">
              Activities that a room of people take part in from their phones. Each demo below is
              one proposed activity on its own.
            </p>
            <p className="text-muted-foreground">
              The intent is to start running regular weekly open playtests in Toronto, to grow the
              capacity of new contributors to the project, and to work up to running larger events
              for new forms of discussion and participation.
            </p>
          </div>
          <img
            alt="A dark room of phones held at different angles, some glowing green and some red, facing a screen with a green or red bar for each phone. One phone, in a hand up close, is tipped right and glows green."
            className="h-auto w-full max-w-2xl"
            height={674}
            src={roomOfPhones}
            width={1200}
          />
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
        {demos.map(([name, { manifest, description, Drawing, videos }]) => (
          <li key={name}>
            <Card className="relative h-full pt-0 transition-shadow has-[h2>a:focus-visible]:ring-3 has-[h2>a:focus-visible]:ring-ring/50 has-[h2>a:hover]:ring-foreground/30">
              <Drawing />
              <CardHeader>
                <CardTitle>
                  <h2>
                    {/* Its `after` covers the card, so all of it is the link, apart from its videos'. */}
                    <a className="outline-none after:absolute after:inset-0" href={`/${name}`}>
                      {manifest.name}
                    </a>
                  </h2>
                </CardTitle>
                {videos && (
                  <CardAction className="row-span-1 flex gap-5">
                    {videos.map((video) => (
                      <VideoLink key={video.href} name={manifest.name} {...video} />
                    ))}
                  </CardAction>
                )}
                <CardDescription className="col-span-full">{description}</CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
      <footer className="flex flex-col gap-3 border-t pt-8 text-sm text-muted-foreground">
        <h2 className="font-medium text-foreground">Who’s behind this</h2>
        <p>
          I’m patcon, a community member and co-organizer (previously co-founder) of{" "}
          <TextLink href="https://civictech.ca">Civic Tech Toronto</TextLink>, a{" "}
          <TextLink href="https://newspeak.house/">Newspeak House</TextLink> fellow, and a{" "}
          <TextLink href="https://metagov.org">Metagov</TextLink> project lead.
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {PROFILES.map(({ label, href }) => (
            <li key={label}>
              <TextLink href={href}>{label}</TextLink>
            </li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
