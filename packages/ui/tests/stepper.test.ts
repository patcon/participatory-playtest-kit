import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vite-plus/test";
import { Stepper } from "../src/components/stepper.tsx";

/** Each button's name, and whether it's disabled, for steps One, Two and Three. */
function buttons(value: "one" | "two" | "three", disabled?: "one" | "two" | "three") {
  const steps = (["one", "two", "three"] as const).map((step) => ({
    value: step,
    label: step,
    disabled: step === disabled,
  }));
  const html = renderToStaticMarkup(createElement(Stepper, { onGo: () => {}, steps, value }));
  return [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, attributes, inside]) => ({
    name: /aria-label="([^"]*)"/.exec(attributes)?.[1] ?? inside.replaceAll(/<[^>]*>/g, ""),
    disabled: / disabled=""/.test(attributes),
  }));
}

const enabled = (list: ReturnType<typeof buttons>) =>
  list.filter((button) => !button.disabled).map(({ name }) => name);

test("any step can be gone to, and the ends stop", () => {
  expect(enabled(buttons("one"))).toEqual(["1one", "2two", "3three", "Next: two"]);
  expect(enabled(buttons("three"))).toEqual(["Back to two", "one", "two", "3three"]);
});

test("a disabled step can't be gone to by its dot, by Next or by Back", () => {
  expect(enabled(buttons("one", "two"))).toEqual(["1one", "3three"]);
  expect(enabled(buttons("three", "two"))).toEqual(["one", "3three"]);
});
