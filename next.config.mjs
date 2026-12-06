/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["libxml2-wasm", "pdfkit"],
  outputFileTracingIncludes: {
    "/opengraph-image": ["./public/brand/felexiaerp-logo-horizontal.png"],
    "/facturation/electronique/**/*": ["./src/lib/e-invoicing/schemas/**/*", "./src/lib/e-invoicing/assets/**/*", "./node_modules/libxml2-wasm/lib/**/*"],
    "/api/cron/e-invoicing": ["./src/lib/e-invoicing/schemas/**/*", "./src/lib/e-invoicing/assets/**/*", "./node_modules/libxml2-wasm/lib/**/*"],
  },
  async redirects() {
    return [{
      source: "/facture-electronique-maroc",
      destination: "/facturation-electronique-maroc",
      permanent: true,
    }, {
      // Ancienne adresse de contact : la section contact est sur l’accueil (308).
      source: "/contact",
      destination: "/#contact",
      permanent: true,
    }, {
      // L’inscription est le formulaire de /login. Le bouton WhatsApp y est déjà rendu.
      source: "/signup",
      destination: "/login?mode=register",
      permanent: false,
    }];
  },
  async headers() {
    return [{
      // Keep authentication/private responses out of search, without redirects,
      // cookie changes or a rule touching public assets/Google's ownership file.
      source: "/:privateRoot(abonnement|achats|agenda|api|articles|auth|avoirs|banques|bienvenue|boutique|caisses|clients|commandes|commerce|comptabilite|dashboard|decaissements|devis|documents|encaissements|facturation|factures|fournisseurs|invitation|livraisons|login|newsletter|mot-de-passe-oublie|onboarding|outils|paiements|parametres|rapports|recherche|reinitialiser-mot-de-passe|relances|rh|shop|stock|supervision|tiers|tresorerie|vente|ventes)/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" }],
    }];
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/organization-logos/**",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/shop-product-images/**",
      },
    ],
  },
};

export default nextConfig;
