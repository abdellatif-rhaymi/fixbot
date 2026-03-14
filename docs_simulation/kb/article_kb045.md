# KB-045 : Intégration Stripe - Paiements en échec

## Contexte
Paiements clients refusés depuis migration Stripe v2 (2024-10-01).

## Erreur Affichée
"Payment failed: Processing error" ou "Card declined (code: 51)"

## Diagnostic Rapide

### Vérifier Webhook
1. Stripe Dashboard &gt; Developers &gt; Webhooks
2. Endpoint : https://api.company.com/stripe/webhook
3. Statut doit être : ✅ Active
4. Si ❌ Failed : régénérer endpoint secret

### Vérifier Clés API
- Clé publique (pk_live_*) : OK
- Clé secrète (sk_live_*) : Vérifier non expirée
- Clé webhook (whsec_*) : Régénérer si doute

## Solution
Régénérer clé webhook et mettre à jour dans :
Admin &gt; Payment Settings &gt; Stripe &gt; Webhook Secret

## Validation
Test avec carte 4242 4242 4242 4242 (test mode) puis carte réelle $1.

## Escalade
Si échec persiste après régénération : ticket PRIORITY-1 à équipe Billing.