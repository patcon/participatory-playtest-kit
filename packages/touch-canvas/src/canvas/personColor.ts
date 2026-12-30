/** A colour for `pid`, as if picked at random, but always the same one, so a person has it on every screen. */
export function personColor(pid: string): string {
  let hash = 0x81_1c_9d_c5;
  for (let i = 0; i < pid.length; i += 1) {
    hash = Math.imul(hash ^ pid.charCodeAt(i), 0x01_00_01_93) >>> 0;
  }
  // The last bits hardly mix, so ids that differ only at their end would be alike without this.
  hash = Math.imul(hash ^ (hash >>> 15), 0x85_eb_ca_6b) >>> 0;
  const lightness = 45 + ((hash >>> 16) % 25);
  return `hsl(${hash % 360} 75% ${lightness}%)`;
}
