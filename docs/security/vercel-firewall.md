# Règles de débit Vercel (à appliquer dans le pare-feu)

Ces règles complètent le limiteur Postgres de l'application (`public.consume_rate_limit`). Elles se configurent dans le projet Vercel `felexia`, Firewall, sans changer les variables d'environnement. Compter par adresse IP. Réponse attendue : HTTP 429.

Les actions de connexion et d'inscription sont des Server Actions : le navigateur envoie un `POST` sur l'URL de la page.

| Chemin | Méthode | Seuil | Fenêtre | Raison |
| --- | --- | --- | --- | --- |
| `/login` | POST | 10 | 15 min | Connexion |
| `/shop/connexion` | POST | 10 | 15 min | Connexion caisse (même action) |
| `/shop/inscription` | POST | 5 | 1 h | Création de compte boutique |
| `/mot-de-passe-oublie` | POST | 5 | 1 h | Demande de lien |
| `/reinitialiser-mot-de-passe` | POST | 5 | 1 h | Nouveau mot de passe |
| `/auth/google` | GET | 20 | 15 min | Démarrage OAuth |
| `/invitation` | GET | 30 | 1 h | Lecture d'un jeton d'invitation |
| `/api/invitations/accept` | POST | 10 | 1 h | Acceptation |
| `/api/newsletter` | POST | 5 | 15 min | Inscription publique |
| `/api/newsletter/unsubscribe` | POST | 10 | 15 min | Désinscription |
| `/api/newsletter/modele-facture` | POST | 5 | 15 min | Demande de modèle |
| `/api/guides/request` | POST | 5 | 15 min | Demande de guide |
| `/api/guides/access` | POST | 10 | 15 min | Accès guide |
| `/api/guides/profile` | POST | 10 | 15 min | Profil guide |
| `/api/guides/download` | GET | 30 | 15 min | Téléchargement |
| `/api/pro-quote` | POST | 5 | 15 min | Demande de devis |
| `/api/support/chat` | POST | 8 | 1 min | Assistant public |
| `/api/company/search` | POST | 30 | 1 min | Recherche d'entreprise |
| `/api/stripe/webhook` | POST | 120 | 1 min | Laisser passer les rafales Stripe |
| `/api/health` | GET | 120 | 1 min | Sonde, sans bloquer le contrôle de santé |
| `/api/cron/*` | GET | — | — | Déjà refusé sans `Authorization: Bearer`. Ne pas ajouter un débit qui couperait le cron quotidien. |

Il n'existe pas de route publique `/api/shop`. La caisse publique passe par `/shop/connexion` et `/shop/inscription`. Si une route `/api/shop` est ajoutée plus tard, lui appliquer 30 requêtes par minute et par IP.

Dans l'interface Vercel, une règle de débit se crée ainsi : condition sur le chemin et la méthode, action « Rate limit », clé d'identité IP, seuil et fenêtre du tableau, action de refus 429. Activer les règles sur Production et Preview. Ne pas les appliquer au trafic interne des crons (en-tête `Authorization` présent) si l'outil le permet.
