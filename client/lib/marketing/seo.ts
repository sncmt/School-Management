import { PUBLIC_DOMAIN } from "./company";

/*
 * Search engines and the marketing site (app/sitemap.ts, app/robots.ts, the canonical links).
 *
 * The canonical address is https://sncmt.com, whatever host the site is served on (www, a test
 * server), so every page points search engines at one address. The pages listed here are the
 * marketing site's own: features, packages and the FAQ are sections of the homepage, not pages,
 * and /app/download is the app's file, not a page.
 */

export const SITE_URL = `https://${PUBLIC_DOMAIN}`;

// the marketing site's public pages, the homepage first (each also names itself as canonical)
export const INDEXED_PAGES = ["/", "/features", "/contact", "/app"] as const;

export type IndexedPage = (typeof INDEXED_PAGES)[number];

/** A page's full canonical address: "https://sncmt.com" for the homepage, "https://sncmt.com/contact"... */
export const canonicalUrl = (path: IndexedPage) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);

/** A school site's canonical address, e.g. "https://abc.sncmt.com/" (its homepage) or ".../apply". */
export const schoolCanonicalUrl = (subdomain: string, path = "/") => `https://${subdomain}.${PUBLIC_DOMAIN}${path}`;

// a search result shows about this much of a description
const DESCRIPTION_LENGTH = 160;

/**
 * A page's description for search results, from text a school wrote: its spaces and line breaks
 * made single, and cut at a word (with "…") when it is longer than a result shows.
 */
export const searchDescription = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= DESCRIPTION_LENGTH) return flat;
  const cut = flat.slice(0, DESCRIPTION_LENGTH - 1);
  const atWord = cut.lastIndexOf(" ");
  return `${(atWord > DESCRIPTION_LENGTH / 2 ? cut.slice(0, atWord) : cut).replace(/[\s,;:।.-]+$/, "")}…`;
};
