# AGENTS.md — Coaching VIP / dev-safe
## Règles impératives
- Lire ROADMAP.md et les instructions locales applicables avant intervention.
- Comprendre l'existant, identifier les fichiers et dépendances concernés. Préserver les fonctionnalités, données, rôles, navigation et règles de partage existantes. Ne pas supprimer ou réécrire des modules sans justification et autorisation.
- Limiter le diff au besoin validé. Préférer des changements réversibles. Ne pas confondre audit, proposition et autorisation de correction.
- Respecter les décisions produit : coaching personnalisé, simplicité mobile, parcours complets, retours de Pauline. Ne pas anticiper des modules payants ou une IA intégrée sans demande.
- Aucun merge, push déclenchant un déploiement, déploiement, migration de production ni changement de configuration sans accord explicite. Attention : une branche GitHub peut déclencher une preview Vercel automatiquement. Vérifier avant publication.
- L'environnement de production actuel sert aux essais réels : sauvegarde vérifiable et stratégie de retour arrière avant modification structurelle. Ne jamais utiliser des données personnelles réelles dans des tests destructifs.
- Ne jamais exposer secrets, service_role, jetons ou données personnelles. Contrôler Auth, RLS, RPC SECURITY DEFINER, Storage, rôles et isolation coach/élève. Vérifier côté serveur/base, pas seulement dans l'interface.
- Préserver les séances réalisées, prescriptions et résultats. Ne jamais écraser silencieusement les performances de l'élève.
- Exécuter les contrôles disponibles (npm test, npm run lint, npm run build), tests ciblés et revue du diff. Distinguer tests exécutés, résultats, limites et validation manuelle non réalisée.
- Vérifier les migrations et leur compatibilité avec le code et les données ; conserver une procédure de retour arrière adaptée, sans supposer qu'un rollback Vercel restaure la base.
- Après une publication autorisée, vérifier le commit, le statut Vercel et les erreurs accessibles. READY ne prouve pas le fonctionnement métier.
- Pour chaque intervention, rapporter les fichiers modifiés, le motif, les tests, les risques résiduels et les actions restant à valider.
- En mode audit : uniquement lecture, métadonnées et requêtes SELECT ; aucune correction automatique. Classer P0 à P3 et fournir des preuves. Ne pas déclarer une faille exploitable sans validation suffisante.
