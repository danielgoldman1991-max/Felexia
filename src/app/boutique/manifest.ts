import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Felexia Shop",
    short_name: "Shop",
    description: "Caisse Felexia",
    start_url: "/boutique",
    scope: "/boutique",
    display: "standalone",
    background_color: "#f4f6fa",
    theme_color: "#2454d8",
    lang: "fr",
    dir: "ltr",
    icons: [
      { src: "/brand/felexiaerp-mark-32.png", sizes: "32x32", type: "image/png" },
      { src: "/brand/felexiaerp-mark-48.png", sizes: "48x48", type: "image/png" },
      { src: "/brand/felexiaerp-apple-180.png", sizes: "180x180", type: "image/png" },
      { src: "/brand/felexiaerp-mark.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
