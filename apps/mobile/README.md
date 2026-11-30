# Felexia Shop mobile

Application Expo (Android et iOS) pour la caisse. Elle réutilise `packages/shop-core` : prix, TVA, langues FR/AR, file d'attente et ticket ESC/POS. Le web Next.js reste le back-office. Rien n'est publié sur le Play Store ni l'App Store.

## Pourquoi Expo, et pas une coque Capacitor

Les imprimantes thermiques 58/80 mm parlent en Bluetooth Classic (SPP). Un site, même installé comme PWA, n'y a pas accès : Web Bluetooth est absent sur iOS et ne couvre pas ce profil. La caméra code-barres est aussi plus fiable dans une application native. Expo garde le même contrat Supabase (`shop_save_ticket`) et permet un build natif plus tard pour l'imprimante.

## Lancer

```bash
cd apps/mobile
npm install
```

Copier l'URL et la clé **publique** du projet Supabase (les mêmes que le site) :

```bash
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
npx expo start
```

Sans ces variables, l'écran de vente s'ouvre avec deux articles fictifs pour vérifier le calcul. Avec elles, la connexion e-mail et la lecture des produits passent par le même Supabase. La migration `20261130160306_felexia_shop.sql` est celle déjà appliquée en production.

La caméra s'ouvre avec l'écran de vente et reste active : EAN-13, EAN-8, UPC, Code 128 et QR. Chaque lecture ajoute l'article ou augmente la quantité. Un code inconnu ouvre une fiche préremplie. `expo-camera` suffit dans Expo Go. L'impression prépare les octets ESC/POS ; l'envoi Bluetooth demande un development build, pas Expo Go.

## Comptes et signature (phase 2, ne pas publier depuis cette branche)

1. Compte Google Play Console (25 USD une fois) et compte Apple Developer Program (99 USD/an) au nom de Felexia Conseils.
2. `npx expo install expo-dev-client`
3. Installer EAS CLI : `npm install -g eas-cli` puis `eas login` et `eas build:configure`.
4. Android : `eas build -p android --profile preview` produit un AAB signé. La clé est gérée par EAS ou un keystore local. Ne pas committer le keystore. La fiche Play reste en brouillon tant qu'on n'appelle pas `eas submit`.
5. iOS : créer l'identifiant `pro.felexia.shop` dans App Store Connect, puis `eas build -p ios --profile preview`. La signature demande un certificat de distribution et un profil de provisioning, créés par EAS. TestFlight est l'étape de recette, pas la mise en vente.
6. Imprimante : ajouter un module Bluetooth Classic sur Android et BLE/MFi sur iOS, puis envoyer les octets de `src/printer.ts`. Les tickets arabes restent fiables par l'impression système ; beaucoup d'imprimantes Bluetooth n'ont pas de page de code arabe.
7. Politique de confidentialité déjà en ligne (`/confidentialite`) à lier dans les deux fiches. Déclarer la caméra. Ne pas promettre de conseil fiscal.
