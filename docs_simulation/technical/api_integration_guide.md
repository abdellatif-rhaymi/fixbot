# Guide d'Intégration API - Salesforce

## Erreur 403 Forbidden - Intégration HubSpot

### Symptômes
- Code erreur : 403
- Message : "Access denied" ou "Token expired"
- Impossible de synchroniser les contacts

### Causes Fréquentes

#### 1. Token API expiré (90% des cas)
- Durée de vie : 24 heures par défaut
- Non rafraîchi automatiquement

#### 2. Permissions insuffisantes
- Scope OAuth manquant : `crm.contacts.read`
- Rôle utilisateur : "Standard" au lieu de "Admin API"

#### 3. IP Whitelist
- Adresse IP non autorisée dans HubSpot
- Proxy/VPN bloquant

### Résolution

#### Étape 1 : Vérifier le token

```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
     https://api.hubapi.com/crm/v3/objects/contacts
```

#### Étape 2 : Régénérer le token

HubSpot Settings > Integrations > Private Apps

Créer nouveau token avec scopes :
- `crm.objects.contacts.read`
- `crm.objects.contacts.write`
- `crm.schemas.contacts.read`

#### Étape 3 : Mettre à jour dans Salesforce

Configuration > Integrations > HubSpot Connector

- Coller nouveau token  
- Tester connexion (bouton **"Verify"**)