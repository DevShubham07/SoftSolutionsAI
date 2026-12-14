import type { NextConfig } from "next";

// Hosting rules ported from the repo-root vercel.json (security headers, apex → www, per-subdomain sample routing).
// The sample demo sites and the legacy static pages live untouched under public/, so every old URL keeps serving.

const dev = process.env.NODE_ENV !== "production";
const csp = (evalOk: boolean) =>
  [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    // 'unsafe-inline': Next's static pages inline their RSC payload (nonces would force dynamic rendering).
    // 'unsafe-eval': only the dc-runtime demos (vector/solene/atlas) compile their logic with new Function, and React dev needs it.
    `script-src 'self' 'unsafe-inline'${evalOk || dev ? " 'unsafe-eval'" : ""} blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://www.googletagmanager.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net data: blob:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https://assets.mixkit.co", // the Redwood demo's hero videos
    "connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com",
    "worker-src 'self' blob:",
    "frame-src 'self' https://dinevibes.in",
    "frame-ancestors 'self'",
    "form-action 'self'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

const EVAL_DEMOS = ["vector", "solene", "atlas"] as const;
const host = (sub: string) => [{ type: "host" as const, value: `${sub}.softsolutionsai.com` }];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // A later entry that sets the same key overrides an earlier one, so each response carries exactly one CSP.
  headers() {
    const evalCsp = [{ key: "Content-Security-Policy", value: csp(true) }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Content-Security-Policy", value: csp(false) },
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }] },
      { source: "/samples/sites/:demo(vector|solene|atlas).html", headers: evalCsp },
      ...EVAL_DEMOS.map((sub) => ({ source: "/:path*", has: host(sub), headers: evalCsp })),
    ];
  },

  redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "softsolutionsai.com" }], destination: "https://www.softsolutionsai.com/:path*", permanent: true },
      // Old static-site URLs keep working (and pass their ranking) after the move to clean routes.
      { source: "/samples.html", destination: "/samples", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/blog", destination: "/blog.html", permanent: true },
    ];
  },

  // Each demo subdomain serves its own site at "/" (beforeFiles runs ahead of public/ and the homepage).
  // beforeFiles entries chain, so no rule may match another rule's output.
  rewrites() {
    return {
      beforeFiles: [
        ...["eschool365", "redwood"].flatMap((sub) => [
          { source: "/:path+", has: host(sub), destination: `/samples/sites/${sub}/:path+` },
          { source: "/", has: host(sub), destination: `/samples/sites/${sub}/index.html` },
        ]),
        // Single-file demos: every path is the app, except the React UMD they load from /samples/sites/vendor/.
        ...EVAL_DEMOS.map((sub) => ({
          source: "/:path((?!samples/sites/vendor/).*)",
          has: host(sub),
          destination: `/samples/sites/${sub}.html`,
        })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
