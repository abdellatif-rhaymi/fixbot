
**`docs_simulation/technical/export_errors.md`**

```markdown
# Problèmes d'Export de Rapports

## Export CSV échoue - Erreur timeout

### Description
L'export de rapports volumineux (>10k lignes) échoue avec erreur "Gateway Timeout" après 30 secondes.

### Environnement
- Salesforce Lightning
- Rapports avec jointures complexes
- Fichiers > 50MB

### Solution Immédiate
1. Réduire la période (dernier mois au lieu de l'année)
2. Exporter par batches de 5000 lignes
3. Utiliser l'API Data Loader pour gros volumes

### Solution Permanente
Activer "Async Report Export" dans Setup > Reports > Settings

### Ticket Référence : INC-2024-0892
Résolu par : équipe Infrastructure
Date : 2024-11-15