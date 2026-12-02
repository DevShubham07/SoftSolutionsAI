import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Raw iframed demo sites are not pages of their own; their viewers (/samples/*.html) are.
    rules: { userAgent: "*", allow: "/", disallow: "/samples/sites/" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
