# Historique des migrations Supabase

Lecture du 14 décembre 2026 sur le projet `ljpeidkggogwafyvqcrz`. Aucune commande de ce document n'a été exécutée sur la production.

`supabase_migrations.schema_migrations` contient **84** versions. La dernière est `20261208171609` (`shop_get_till_lock`). Le dépôt contient **187** fichiers SQL au moment de ce constat, plus les deux fichiers ajoutés par la revue (`20261214203000_security_definer_audit.sql` et `20261214204000_advisor_performance.sql`).

Le script `node scripts/reconcile-migration-history.mjs` relit le cliché `production-schema-migrations-20261214.tsv` et les fichiers locaux. Il n'ouvre aucune connexion et n'appelle pas `supabase migration repair`.

## Pourquoi `supabase db push` n'est pas fiable aujourd'hui

La CLI compare le préfixe de nom de fichier (la version) à `schema_migrations.version`. Trois écarts se cumulent :

1. **001 à 004** et `20261130160306_felexia_shop.sql` sont enregistrés avec la même version que le fichier. `db push` les ignore. Ne pas les réparer.
2. **Migrations déjà appliquées sous un autre numéro.** À partir de `112_pro_p0_p1_integrity`, la production a enregistré un horodatage (`20261103210222`) alors que le fichier du dépôt s'appelle `112_...sql`. Les fichiers Shop et les correctifs de décembre 2026 ont le même décalage (`157_shop_function_search_path.sql` est en production sous `20261130161953` / `shop_function_search_path` ; `165_shop_table_guard_cascade.sql` sous `20261130200156`). `db push` considérerait ces fichiers comme nouveaux et réexécuterait le SQL.
3. **103 fichiers absents de l'historique** alors que leurs objets sont en place : `005` à `111` (les numéros manquants 027, 031, 033, 035, 074–079 n'ont pas de fichier) et cinq fichiers d'août 2026 (`20260810213138`, `20260811090000`, `20260811103000`, `20260811120000`, `20260811130000`). Ils ont été appliqués à la main, sans ligne d'historique.

## Ordre sûr, à faire par le propriétaire

Ne pas lancer `supabase db push` avant les réparations. Ne pas supprimer les 84 lignes déjà présentes.

1. **Relire le plan**

   ```bash
   node scripts/reconcile-migration-history.mjs
   ```

2. **Réparer les versions « déjà enregistrées sous un autre numéro ».** Le nom dans `schema_migrations.name` correspond au fichier. Le SQL a déjà tourné. Marquer la version *du fichier* comme appliquée, sans le réexécuter :

   ```bash
   supabase link --project-ref ljpeidkggogwafyvqcrz
   supabase migration repair --status applied --linked <version-du-fichier>
   ```

   Répéter pour chaque version listée dans ce groupe. `repair` insère une ligne d'historique. Il ne rejoue pas le SQL.

3. **Vérifier, puis seulement ensuite réparer, les 103 fichiers absents.** Ce ne sont pas des migrations nouvelles : les réappliquer casserait des objets déjà là (`CREATE TABLE`, policies, fonctions). Avant chaque `repair --status applied`, confirmer en lecture seule que l'objet principal existe. Exemples :

   | Fichier | Contrôle lecture seule |
   | --- | --- |
   | `090_treasury_forecast_items.sql` | `select to_regclass('public.treasury_forecast_items');` |
   | `093_secure_user_invitations.sql` | `select to_regprocedure('public.accept_invitation_for_user(text,uuid)');` |
   | `102_electronic_invoicing_maroc.sql` | `select to_regclass('public.einvoice_documents');` |
   | `20260811103000_active_membership_and_financial_permissions.sql` | `select to_regprocedure('app_private.has_active_org_membership(uuid)');` |

   Si le contrôle est nul, ne pas marquer le fichier appliqué : écarter ce fichier et traiter le SQL à part. Si l'objet est là, `repair --status applied` sur la version du fichier.

4. **Appliquer uniquement les fichiers plus récents que `20261208171609`.** Aujourd'hui ce sont les deux migrations de la revue. Elles sont idempotentes (`IF NOT EXISTS`, `DROP ... IF EXISTS`, réécritures de policies seulement quand `auth.uid()` n'est pas déjà entouré de `(select ...)`).

   Deux façons, au choix :

   - Après les étapes 2 et 3, `supabase db push --linked` n'envoie plus que ces fichiers et enregistre leur version.
   - Ou coller leur SQL dans l'éditeur SQL, dans l'ordre `20261214203000` puis `20261214204000`. L'éditeur n'écrit pas `schema_migrations`. Il faudra alors `repair --status applied` sur ces deux versions **après** exécution réussie, sinon un `db push` ultérieur les rejouera (ils sont prévus pour ça).

   `20261214204000_advisor_performance.sql` crée 199 index dans la transaction de migration, donc **sans** `CONCURRENTLY`. Chaque index prend un verrou `SHARE` : les lectures continuent, les écritures de la table attendent. À lancer dans une fenêtre calme. En cas d'expiration, relancer le fichier : `CREATE INDEX IF NOT EXISTS` reprend là où le nom existe déjà.

## Ce qu'il ne faut pas faire

- `supabase db push` tant que les groupes 2 et 3 ne sont pas marqués appliqués.
- `migration repair --status reverted` sur les 84 lignes actuelles.
- Réécrire ou renommer les anciens fichiers pour coller aux horodatages de production : la CLI et les contrôles du dépôt citent les noms actuels.
- Marquer appliquées les migrations `20261214203000` et `20261214204000` avant de les avoir exécutées.

## 15 décembre 2026

L'historique de production a été aligné sur les fichiers du dépôt, à l'exception des versions encore à enregistrer après ce correctif. Ne pas lancer `supabase db push` pour rattraper le passé.

- `063_ensure_accounting_defaults_per_organization.sql` conserve la version `063`. C'est le fichier appliqué en production.
- `063_create_product_categories_and_units_tables.sql` partageait cette version. Il a été retiré. Les tables existent déjà (`001`, `003`, `051`, `064`). Les policies, l'index et les contraintes qui manquaient sont dans `20261215015000_reference_catalog_policies.sql`.
- `036_cleanup_cancelled_accounting_entries.sql` et `088_fix_invitation_anonymous_access.sql` sont des no-op (`-- superseded, intentionally no-op`). Les enregistrer dans `schema_migrations` sans réexécuter l'ancien SQL :
  - `036`
  - `088`
- Les migrations nouvelles, à coller dans l'éditeur SQL puis à marquer appliquées, dans l'ordre :
  1. `20261215015000` — policies et unicité du catalogue. Verrou court sur `product_categories` et `units` seulement si le contrôle de doublons est vide. Un doublon produit un `NOTICE` et n'ajoute pas la contrainte.
  2. `20261215020000` — écritures Storage par entreprise. Verrou bref sur `storage.objects` le temps de remplacer les policies. Aucune ligne n'est réécrite.
  3. `20261215021000` — journal de connexion. Table vide, pas de verrou sur les tables existantes.
  4. `20261215022000` — compteurs de limitation. Table vide.

Le journal de connexion se conserve 180 jours. Les compteurs de limitation effacent, pour un même seau, les fenêtres de plus de deux jours à la prochaine requête de ce seau.
