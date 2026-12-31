const ROOM = 100e6;
/** Takes the sound out of a video, on the reader's own computer. It is copied as it is when it fits in 100 MB, because pressing sound smaller costs words. */
export async function soundOf(file: File, onStep: (part: number) => void): Promise<File> {
  const m = await import("mediabunny"), input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS }), track = await input.getPrimaryAudioTrack(); if (!track) throw new Error("There is no sound in that file.");
  if (file.size <= ROOM && !(await input.getPrimaryVideoTrack())) return file;
  const codec = await track.getCodec(), { averageBitrate } = await track.computePacketStats(200), size = ((averageBitrate || 1e6) * (await track.computeDuration())) / 8, asIs = size <= ROOM && (codec === "opus" || codec === "vorbis" || codec === "aac" || codec === "mp3"), mp4 = asIs && (codec === "aac" || codec === "mp3");
  const target = new m.BufferTarget(), output = new m.Output({ format: mp4 ? new m.Mp4OutputFormat() : new m.WebMOutputFormat(), target }), work = await m.Conversion.init({ input, output, video: { discard: true }, audio: asIs ? {} : { codec: "opus", bitrate: 48_000, numberOfChannels: 1, sampleRate: 48_000, forceTranscode: true } });
  if (!work.isValid) throw new Error("no way to convert"); work.onProgress = (p) => onStep(p); await work.execute(); if (!target.buffer) throw new Error("nothing came out");
  return new File([target.buffer], `${file.name.replace(/\.[^.]+$/, "")}.${mp4 ? "m4a" : "webm"}`, { type: mp4 ? "audio/mp4" : "audio/webm" });
}
