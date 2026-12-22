import { serveAsset } from "./assets.ts";
import { handleForm } from "./forms.ts";
import { renderPath, STATIC_PATHS } from "./pages.ts";

const PRIVATE_PATHS = ["/404", "/utility/"];

export default {
  async fetch(request, env, ctx): Promise<Response> {
    try {
      return await route(request, env, ctx);
    } catch (error) {
      console.error(JSON.stringify({ message: "request failed", url: request.url, error: String(error) }));
      return new Response("Something went wrong. Please try again.", { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  // Send the bare domain to www, keeping the path and query.
  if (`www.${url.hostname}` === env.CANONICAL_HOST) {
    url.hostname = env.CANONICAL_HOST;
    return Response.redirect(url.href, 301);
  }
  if (url.pathname === "/api/forms") return handleForm(request, env, ctx);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  if (url.pathname.startsWith("/assets/")) return serveAsset(url.pathname);
  if (url.pathname.startsWith("/media/")) return serveMedia(request, env, ctx, url);

  const live = url.hostname === env.CANONICAL_HOST;
  if (url.pathname === "/robots.txt") return robots(env, live);
  if (url.pathname === "/sitemap.xml") return sitemap(env);

  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") || "/" : "/";
  const html = await renderPath(env.DB, path);
  if (html !== null) {
    if (path !== url.pathname) return moved(url, path, 301);
    return page(html, 200, live);
  }

  const redirect = await env.DB.prepare("SELECT target, status FROM redirects WHERE path = ?")
    .bind(path.toLowerCase()).first<{ target: string; status: number }>();
  if (redirect) return moved(url, redirect.target, redirect.status);
  // Some QR code makers write addresses in capitals.
  const lower = path.toLowerCase();
  if (lower !== path && (await renderPath(env.DB, lower)) !== null) return moved(url, lower, 301);

  return page((await renderPath(env.DB, "/404"))!, 404, live);
}

function moved(url: URL, target: string, status: number): Response {
  const location = new URL(target, url.origin);
  location.search = url.search;
  return Response.redirect(location.href, status);
}

function page(html: string, status: number, live: boolean): Response {
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
  });
  // Keep preview copies out of search results.
  if (!live) headers.set("X-Robots-Tag", "noindex");
  return new Response(html, { status, headers });
}

async function serveMedia(request: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const cacheKey = new Request(url.origin + url.pathname);
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;

  let key: string;
  try {
    key = decodeURIComponent(url.pathname.slice("/media/".length));
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const object = await env.MEDIA.get(key);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers({ "Cache-Control": "public, max-age=31536000, immutable", ETag: object.httpEtag, "X-Content-Type-Options": "nosniff" });
  object.writeHttpMetadata(headers);
  headers.set("Content-Length", String(object.size));
  const response = new Response(object.body, { headers });
  if (request.method === "GET") ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
  return response;
}

function robots(env: Env, live: boolean): Response {
  const body = live
    ? `User-agent: *\nDisallow: /utility/\nDisallow: /api/\n\nSitemap: https://${env.CANONICAL_HOST}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/** Lists public pages. Student profiles are reachable by link or QR code but aren't advertised here. */
async function sitemap(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT collection, slug FROM items WHERE status = 'published' AND collection IN ('ministry', 'event', 'blog') AND data ->> '$.noindex' IS NULL ORDER BY collection, slug",
  ).all<{ collection: string; slug: string }>();
  const paths = [
    ...STATIC_PATHS.filter((p) => !PRIVATE_PATHS.some((prefix) => p.startsWith(prefix))),
    ...results.map((r) => `/${r.collection}/${r.slug}`),
  ];
  const urls = paths.map((p) => `  <url><loc>https://${env.CANONICAL_HOST}${encodeURI(p)}</loc></url>`).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
