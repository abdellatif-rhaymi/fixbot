# Matrice des Permissions - Rôles Utilisateurs

## Rôle : Sales Representative (sales_rep)

### Accès CRM
| Objet | Lecture | Écriture | Suppression |
|-------|---------|----------|-------------|
| Leads | ✅ | ✅ | ❌ |
| Contacts | ✅ | ✅ | ❌ |
| Opportunités | ✅ | ✅ (own) | ❌ |
| Comptes | ✅ | ❌ | ❌ |
| Rapports | ✅ (team) | ❌ | ❌ |

### Restrictions
- Ne peut voir que ses opportunités et celles de son équipe
- Export limité à 1000 lignes/jour
- Pas d'accès API sans demande manager

## Rôle : Sales Manager (sales_manager)

### Accès Supplémentaires
- Vue tous les pipelines de l'équipe
- Export illimité
- Modification quotas
- Approbation remises &gt;20%

## Erreur Permission Courante : INSUFFICIENT_ACCESS
"Your account doesn't have permission to perform this operation"

### Diagnostic
1. Vérifier rôle actuel : Setup &gt; Users &gt; [Nom] &gt; Role
2. Comparer avec matrice ci-dessus
3. Si différence : créer ticket IAM-ACCESS

### Procédure Upgrade
1. Manager envoie email à it-access@company.com
2. Mentionner : user_id, rôle actuel, rôle demandé, justification business
3. Délai SLA : 4h ouvrées# Matrice des Permissions - Rôles Utilisateurs

## Rôle : Sales Representative (sales_rep)

### Accès CRM
| Objet | Lecture | Écriture | Suppression |
|-------|---------|----------|-------------|
| Leads | ✅ | ✅ | ❌ |
| Contacts | ✅ | ✅ | ❌ |
| Opportunités | ✅ | ✅ (own) | ❌ |
| Comptes | ✅ | ❌ | ❌ |
| Rapports | ✅ (team) | ❌ | ❌ |

### Restrictions
- Ne peut voir que ses opportunités et celles de son équipe
- Export limité à 1000 lignes/jour
- Pas d'accès API sans demande manager

## Rôle : Sales Manager (sales_manager)

### Accès Supplémentaires
- Vue tous les pipelines de l'équipe
- Export illimité
- Modification quotas
- Approbation remises &gt;20%

## Erreur Permission Courante : INSUFFICIENT_ACCESS
"Your account doesn't have permission to perform this operation"

### Diagnostic
1. Vérifier rôle actuel : Setup &gt; Users &gt; [Nom] &gt; Role
2. Comparer avec matrice ci-dessus
3. Si différence : créer ticket IAM-ACCESS

### Procédure Upgrade
1. Manager envoie email à it-access@company.com
2. Mentionner : user_id, rôle actuel, rôle demandé, justification business
3. Délai SLA : 4h ouvrées