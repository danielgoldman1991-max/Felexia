# Environnements

Felexia a deux cibles distinctes. La production (`https://www.felexia.pro`, projet Supabase `ljpeidkggogwafyvqcrz`) ne doit pas servir aux aperçus Vercel.

## Production

- `VERCEL_ENV=production`
- `NEXT_PUBLIC_SUPABASE_URL` du projet de production
- `SUPABASE_SERVICE_ROLE_KEY` de ce projet, uniquement sur le serveur
- `STRIPE_SECRET_KEY` live (`sk_live_`) et les prix de production
- `RESEND_API_KEY` de production, avec un expéditeur vérifié
- `FELEXIA_HMAC_SECRET` : une clé aléatoire longue, distincte de la clé service role
- `CRON_SECRET` pour les routes `/api/cron/*`

## Aperçu Vercel

`VERCEL_ENV=preview`. L'application ajoute trois garde-fous :

1. **Stripe.** `getStripe()` refuse une clé `sk_live_` ou `rk_live_`. L'appel échoue avec un message explicite. Mettre `STRIPE_SECRET_KEY=sk_test_...` (et la clé publiable `pk_test_...`, le secret de webhook de test, et des prix de test) sur l'environnement Preview.
2. **Resend.** Sans `RESEND_ALLOW_PREVIEW=1`, aucun e-mail n'est envoyé aux destinataires d'origine. `RESEND_PREVIEW_ALLOWLIST` (adresses séparées par des virgules) redirige le message vers cette liste. `RESEND_ALLOW_PREVIEW=1` envoie vraiment : ne l'activer que sur un projet de recette.
3. **Supabase.** Si `NEXT_PUBLIC_SUPABASE_URL` est l'URL de production (`https://ljpeidkggogwafyvqcrz.supabase.co`, ou `FELEXIA_PRODUCTION_SUPABASE_URL`), un avertissement est écrit une fois dans les journaux. Cela ne bloque pas le démarrage : le remplacement du projet se fait dans les variables Vercel.

Cible : un projet Supabase de recette (URL, clé publiable et clé service role propres) plus les clés Stripe de test. Ne pas copier `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` ni `RESEND_API_KEY` de Production vers Preview.

## Transition HMAC

Les jetons déjà émis avec `SUPABASE_SERVICE_ROLE_KEY`, `GUIDE_DOWNLOAD_SECRET` ou `RECOVERY_SIGNING_SECRET` restent vérifiés. Les nouveaux jetons sont signés avec `FELEXIA_HMAC_SECRET` dès qu'elle est définie. Après le déploiement, retirer l'usage de la clé service role comme secret de signature n'est pas urgent : la vérification de repli reste en place le temps que les cookies (10 minutes) et les liens de téléchargement (15 minutes) expirent.

## Mot de passe

Les formulaires d'inscription, d'invitation et de réinitialisation exigent 12 à 128 caractères, avec au moins une lettre et un chiffre. Régler la même longueur minimale dans Supabase : Authentication → Providers → Email → Password security. La protection contre les mots de passe compromis (Have I Been Pwned) est un réglage du tableau Supabase, pas une variable de ce dépôt.
