const SIM_ID_PREFIX = "sim-";

/** A fresh connection id for a simulated participant, marked so any page can tell it from a person. */
export function newSimId(): string {
  return `${SIM_ID_PREFIX}${Math.random().toString(36).slice(2, 10)}`;
}

/** Whether a connection id is a simulated one, from this page or any other. */
export function isSimId(id: string): boolean {
  return id.startsWith(SIM_ID_PREFIX);
}
