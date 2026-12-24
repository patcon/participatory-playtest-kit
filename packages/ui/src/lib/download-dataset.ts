import type { Dataset } from "@workspace/datasets";

/** Saves `dataset` as `<name>.json`. */
export function downloadDataset(name: string, dataset: Dataset) {
  const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
