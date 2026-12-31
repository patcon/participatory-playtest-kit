import { SelectField } from "@workspace/ui/components/select-field";
import type { SelectItemOf } from "@workspace/ui/components/select-field";
import { COMING_OR_GOING, LINKING } from "./settings.ts";
import type { ComingOrGoing, Linking, SoundChoices } from "./settings.ts";

const LABELS: Record<ComingOrGoing | Linking, string> = {
  wood: "Wood",
  hello: "Hello",
  droplet: "Droplet",
  glass: "Glass",
  bloom: "Bloom",
  landing: "Landing",
  meet: "Meet",
  "two-notes": "Two notes",
  snap: "Snap",
  strings: "Strings",
  spark: "Spark",
  together: "Together",
};

/** None, then each sound by its name. */
const itemsOf = <T extends ComingOrGoing | Linking>(
  sounds: ReadonlyArray<T>,
): ReadonlyArray<SelectItemOf<T | "none">> => [
  { label: "None", value: "none" },
  ...sounds.map((value) => ({ label: LABELS[value], value })),
];

const COMING_OR_GOING_ITEMS = itemsOf(COMING_OR_GOING);
const LINKING_ITEMS = itemsOf(LINKING);

/** The emcee's Audio tool, for a feature where people arrive, leave and link: a sound for each, or none. */
export function SoundFields({
  sounds,
  onChange,
}: {
  sounds: SoundChoices;
  onChange: (sounds: SoundChoices) => void;
}) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <SelectField
        items={COMING_OR_GOING_ITEMS}
        label="Arriving"
        onChange={(arriving) => onChange({ ...sounds, arriving })}
        value={sounds.arriving}
      />
      <SelectField
        items={COMING_OR_GOING_ITEMS}
        label="Leaving"
        onChange={(leaving) => onChange({ ...sounds, leaving })}
        value={sounds.leaving}
      />
      <SelectField
        items={LINKING_ITEMS}
        label="Linking"
        onChange={(linking) => onChange({ ...sounds, linking })}
        value={sounds.linking}
      />
      <p className="text-muted-foreground">
        They play on the front, once its sound button has been pressed.
      </p>
    </div>
  );
}
