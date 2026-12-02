import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Fixed date: the site is fully static, and cacheComponents forbids new Date() at request time.
// Bump it when page content changes.
const UPDATED = "2026-12-02";

// Legacy static pages served as-is from public/ (same URLs as the old site's sitemap).
const LEGACY = [
  ...["dinevibes", "redwood", "eschool365", "solene", "vector", "atlas"].map((s) => `/samples/${s}.html`),
  "/ai-solutions.html",
  "/restaurant-pos-software.html",
  "/core-banking-software.html",
  "/school-management-software.html",
  "/ecommerce-development.html",
  "/blog.html",
  "/blog/custom-software-development-for-restaurants.html",
  "/blog/from-ecommerce-to-core-banking-scaling-operations.html",
  "/blog/how-to-choose-software-development-company-india.html",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE.url}/`, lastModified: UPDATED, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE.url}/samples`, lastModified: UPDATED, changeFrequency: "monthly", priority: 0.8 },
    ...LEGACY.map((p) => ({ url: `${SITE.url}${p}`, lastModified: UPDATED, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
