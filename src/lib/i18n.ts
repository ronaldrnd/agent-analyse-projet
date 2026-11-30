export const locales = ["fr", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "fr";

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

/** A piece of text written in every supported language. */
export type L = Record<Locale, string>;

export const otherLocale = (lang: Locale): Locale => (lang === "fr" ? "en" : "fr");
