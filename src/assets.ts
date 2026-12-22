import f0 from "./static/checkmark.svg";
import f1 from "./static/forms.js";
import f2 from "./static/jquery-3.5.1.min.js";
import f3 from "./static/site.css";
import f4 from "./static/webflow.76c73b38.2de8cc2c449478b9.js";
import f5 from "./static/webflow.9bfcca66.1c58fd121c2c7764.js";
import f6 from "./static/webflow.aec18699.89e933d85d800b18.js";
import f7 from "./static/webflow.f766a55b.d37a418c195605d9.js";
import f8 from "./static/webflow.schunk.36b8fb49256177c8.js";
import f9 from "./static/webflow.schunk.709870c83e9d656b.js";
import f10 from "./static/webflow.schunk.d241fb7989514117.js";
import f11 from "./static/webflow.schunk.d4da255b1d8927aa.js";

const TYPES: Record<string, string> = {
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
};

const FILES: Record<string, string> = {
  "img/checkmark.svg": f0,
  "js/forms.js": f1,
  "js/jquery-3.5.1.min.js": f2,
  "site.css": f3,
  "js/webflow.76c73b38.2de8cc2c449478b9.js": f4,
  "js/webflow.9bfcca66.1c58fd121c2c7764.js": f5,
  "js/webflow.aec18699.89e933d85d800b18.js": f6,
  "js/webflow.f766a55b.d37a418c195605d9.js": f7,
  "js/webflow.schunk.36b8fb49256177c8.js": f8,
  "js/webflow.schunk.709870c83e9d656b.js": f9,
  "js/webflow.schunk.d241fb7989514117.js": f10,
  "js/webflow.schunk.d4da255b1d8927aa.js": f11,
};

/** Serves the site's own stylesheet and scripts from /assets/. */
export function serveAsset(path: string): Response {
  const name = path.slice("/assets/".length);
  if (!Object.hasOwn(FILES, name)) return new Response("Not found", { status: 404 });
  // Names carrying a content hash never change; the rest are rechecked hourly.
  const hashed = /\.[0-9a-f]{16}\.js$/.test(name);
  return new Response(FILES[name], {
    headers: {
      "Content-Type": TYPES[name.split(".").pop()!]!,
      "Cache-Control": hashed ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
