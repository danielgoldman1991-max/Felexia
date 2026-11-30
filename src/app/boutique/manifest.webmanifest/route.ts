export function GET() {
  return Response.json({
    name: "Felexia Shop",
    short_name: "Shop",
    start_url: "/boutique",
    scope: "/boutique",
    display: "standalone",
    background_color: "#f4f6fa",
    theme_color: "#2454d8",
    lang: "fr",
    dir: "ltr",
    icons: [
      { src: "/brand/felexiaerp-mark-32.png", sizes: "32x32", type: "image/png" },
      { src: "/brand/felexiaerp-apple-180.png", sizes: "180x180", type: "image/png" },
    ],
  }, { headers: { "content-type": "application/manifest+json" } });
}
