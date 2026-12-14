import { programFiles } from "./soundProgram.ts";
import type { SoundProgram } from "./soundProgram.ts";

async function loadSound(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Couldn't load ${url}: ${response.status}`);
  }
  return ctx.decodeAudioData(await response.arrayBuffer());
}

export async function loadSounds(
  ctx: AudioContext,
  program: SoundProgram,
): Promise<Map<string, AudioBuffer>> {
  const base = `${import.meta.env.BASE_URL}${program.baseUrl}`;
  const entries = await Promise.all(
    programFiles(program).map(
      async (file) => [file, await loadSound(ctx, `${base}${file}.mp3`)] as const,
    ),
  );
  return new Map(entries);
}
