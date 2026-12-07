import data from "@/data/places.json";

export type Place = {
  /** Permanent: "us-ia" for a US state, "fr" for a country. Stored on printed cards. */
  slug: string;
  name: string;
  kind: "us-state" | "country";
  country: string;
  /** Watercolor for this place, if one exists yet. */
  art: string | null;
};

export const PLACES = data.places as Place[];
const BY_SLUG = new Map(PLACES.map((p) => [p.slug, p]));

export function findPlace(slug: string): Place | undefined {
  return BY_SLUG.get(slug);
}

/** The watercolor a card with art = "place" shows, or null for the general design. */
export function placeArt(slug: string | null | undefined): string | null {
  return slug ? BY_SLUG.get(slug)?.art ?? null : null;
}
