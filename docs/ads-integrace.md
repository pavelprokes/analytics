# Google Ads a Meta Ads v Umami

Stránka **Reklamy** (web → Růst → Reklamy) ukazuje náklady, prokliky, konverze
a ROAS. V oficiálním Umami ji plní jen placený Cloud. V tomto forku ji plní
vlastní backend, který data **jen čte** a nikam je neukládá: žádná nová tabulka,
žádná migrace.

Přístup má jen přihlášený uživatel s právem na daný web (a jeho API klíče).
Přes veřejný sdílený odkaz náklady vidět nejsou.

## Proměnné ve Vercelu (Production)

| Proměnná | Obsah |
|---|---|
| `ADS_CONNECTIONS` | které reklamní účty patří ke kterému webu (JSON, bez tajných údajů) |
| `GOOGLE_ADS_SERVICE_ACCOUNT` | celý JSON klíč service accountu (**tajné**, typ Secret) |
| `META_ADS_ACCESS_TOKEN` | token systémového uživatele s `ads_read` (**tajné**, typ Secret) |

Bez `ADS_CONNECTIONS` se položka v menu nezobrazí. Po změně je nutný redeploy.

```json
[
  { "websiteId": "UUID-WEBU", "provider": "google_ads", "accountId": "123-456-7890", "name": "Google" },
  { "websiteId": "UUID-WEBU", "provider": "meta_ads", "accountId": "act_1234567890", "name": "Meta" }
]
```

- První účet webu je výchozí, mezi ostatními se přepíná na stránce.
- Pokud má service account přístup jen přes správcovský účet (MCC), přidej
  k účtu Google `"loginCustomerId": "ID-SPRÁVCOVSKÉHO-ÚČTU"`.

## Google Ads

1. V [Google Cloud](https://console.cloud.google.com/) založ projekt a zapni
   **Google Ads API**.
2. Na stránce Google Ads API → Overview požádej o úroveň **Explorer**
   (2 880 operací denně). Developer token se od 9. 9. 2026 nepoužívá.
3. Založ service account a stáhni klíč ve formátu JSON.
4. V Google Ads: Správce → Přístup a zabezpečení → přidej e-mail service
   accountu s přístupem **jen pro čtení**.

Dokumentace: [úrovně přístupu](https://developers.google.com/google-ads/api/docs/api-policy/access-levels),
[service account](https://developers.google.com/google-ads/api/docs/oauth/service-accounts).

## Meta

1. Na [developers.facebook.com](https://developers.facebook.com/apps) založ
   aplikaci typu Business v portfoliu, kterému patří reklamní účet.
2. V nastavení portfolia založ systémového uživatele, přiřaď mu reklamní účet
   (zobrazení výkonu) a vygeneruj token s oprávněním `ads_read`.

Pro vlastní reklamní účet stačí
[standardní přístup](https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started/authorization),
App Review není potřeba.

## Jak číst čísla

- **Konverze nejsou poptávky v Umami.** Google i Meta si je přičítají podle
  vlastního atribučního okna, takže součet bývá vyšší než skutečný počet.
- **Prokliky u Mety** jsou prokliky odkazu, ne všechny interakce.
- **Konverze u Mety** jsou lead, nákup, registrace, kontakt, rezervace termínu,
  žádost, zkušební verze a předplatné. Vlastní události a konverze jsou
  v tabulce konverzních akcí jen ve sloupci „Všechny konv.“
  Seznam je v `src/lib/ads/meta.ts`.
- „Reklamní sestava“ znamená u Mety sadu reklam. Klíčová slova, vyhledávací
  dotazy a vstupní stránky Meta nemá.
- Dnešní čísla se ještě mění a dotahují se se zpožděním.

## Údržba

Verze API jsou v kódu napevno: Google `v26` (`src/lib/ads/google.ts`), Meta
`v27.0` (`src/lib/ads/meta.ts`). Obě firmy staré verze po čase vypínají, stačí
zvýšit číslo.
