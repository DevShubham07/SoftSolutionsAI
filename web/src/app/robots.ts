import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Raw iframed demo sites and private client/API routes are not public pages.
    rules: { userAgent: "*", allow: "/", disallow: ["/samples/sites/", "/client/", "/api/"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
