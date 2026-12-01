import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { INDEXED_PAGES, canonicalUrl, schoolCanonicalUrl } from "@/lib/marketing/seo";
import { getSchoolSite } from "@/lib/site";
import { getSiteFromHost } from "@/lib/tenant";

/*
 * /sitemap.xml, by host (every host is served from this one app; the middleware leaves this file alone):
 *
 *   sncmt.com (and www)  the marketing site's public pages, at their canonical addresses
 *   abc.sncmt.com        the school's homepage, while the school is active (an unknown or
 *                        inactive one lists nothing)
 *   admin.sncmt.com      nothing
 *
 * Never anything behind a login. A school's application form is left out while it is only a
 * preview (it does not reach the school yet: app/school/apply/page.tsx).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteFromHost((await headers()).get("host"));

  if (site.type === "SCHOOL") {
    const school = await getSchoolSite(site.subdomain);
    return school
      ? [
          {
            url: schoolCanonicalUrl(site.subdomain),
            changeFrequency: "weekly",
            priority: 1,
          },
        ]
      : [];
  }

  if (site.type !== "MARKETING") return [];

  return INDEXED_PAGES.map((path) => ({
    url: canonicalUrl(path),
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
