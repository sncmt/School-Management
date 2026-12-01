import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_URL, schoolCanonicalUrl } from "@/lib/marketing/seo";
import { getSchoolSite } from "@/lib/site";
import { getSiteFromHost } from "@/lib/tenant";

/*
 * /robots.txt, by host (every host is served from this one app; the middleware leaves this file alone):
 *
 *   sncmt.com (and www)  everything may be crawled except the API and the app's download file;
 *                        the sitemap is named
 *   admin.sncmt.com      nothing may be crawled: the platform admin is only a login
 *   abc.sncmt.com        a school's public site (its homepage and application form) may be crawled;
 *                        its login and the pages behind it may not; its own sitemap is named.
 *                        A subdomain with no active school: nothing may be crawled
 *
 * This only asks search engines to keep away: what is private stays private because the server
 * asks for a login (the middleware and AuthGuard), not because of this file. Nothing here blocks
 * the scripts, styles, images and fonts (/_next/...) a public page needs to render.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = getSiteFromHost((await headers()).get("host"));

  if (site.type === "PLATFORM") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  if (site.type === "SCHOOL") {
    // no active school here: there is nothing to crawl
    if (!(await getSchoolSite(site.subdomain))) return { rules: { userAgent: "*", disallow: "/" } };
    // every page behind the login sends a visitor to /login first, so keeping crawlers off
    // /login (with its ?next=...) keeps them out of the dashboard too
    return {
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: ["/login", "/change-password", "/api/"],
      },
      sitemap: schoolCanonicalUrl(site.subdomain, "/sitemap.xml"),
    };
  }

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/app/download"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
