/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Seconded",
  /** Short, lower case. Used for cookies and file names. */
  slug: "seconded",
  port: 5222,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 1000, bodies: 3, hours: 12 } } as Plan,
  plans: [
    { id: "newsroom", name: "Newsroom", monthly: 39, currency: "USD", stripePriceEnv: "STRIPE_PRICE_NEWSROOM", limits: { members: 5, storageMb: 10_000, bodies: 8, hours: 40 } },
    { id: "region", name: "Region", monthly: 149, currency: "USD", stripePriceEnv: "STRIPE_PRICE_REGION", limits: { members: 30, storageMb: 60_000, bodies: 40, hours: 200 } },
  ] as Plan[],
  uploads: {
    /** An hour of speech is about 11 MB after the browser takes the sound out of a video. */
    maxMb: 200,
    /** Checked against the bytes of the file, not its name. */
    types: ["audio/ogg", "audio/ogg; codecs=opus", "audio/opus", "audio/mpeg", "audio/wav", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/flac", "audio/webm", "video/webm", "video/mp4", "video/quicktime", "video/ogg", "application/ogg", "application/pdf", "text/plain", "text/csv", "text/vtt"],
  },
};
