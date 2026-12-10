# Konfigurace Umami – svatebni-fotograf-cechy.cz

Instance: `https://analytics.pavelprokes.cz` · web `58748295-3962-4cda-ad2b-50cf52a71f64`.
Všechny změny jsou zapsané v [umami-changes.log](umami-changes.log). Kontrola stavu:

```bash
UMAMI_API_KEY=umami_… NODE_USE_ENV_PROXY=1 node docs/svatebni-fotograf-cechy/scripts/verify-umami.mjs
```

(`NODE_USE_ENV_PROXY=1` je potřeba jen za proxy; mimo ni stačí klíč.)

## 1. Cíle

| Cíl | Definice | ID | Poznámka |
|---|---|---|---|
| Odeslaná poptávka | událost `contact-form-submit` | `0895c4fc-71e2-4ce6-8c26-7afebf56a482` | hlavní konverze |
| Klik na Ověřit termín | stránka `*#poptavka` | `51e2cec5-8abd-485c-968b-0170546160c7` | zájem o formulář |
| Zobrazený ceník | stránka `/cenik*` | `24a40549-5d2d-4e5b-a58f-dd120e075c96` | |
| Prohlédnuté portfolio | stránka `/portfolio*` | `3a5dddb8-039f-4f16-8144-af7907992573` | |
| Otevřený kontakt | stránka `/kontakt` | `f11c00ff-8163-47b0-9304-98c1285e1ca7` | |
| Zablokovaný formulář | událost `contact-form-blocked` | `37db7e2d-ab15-423a-a9bc-87e50e23f671` | hlídat falešné zásahy reCAPTCHA |
| Klik na telefon | událost `phone-click` | `6c334fed-c556-4667-a705-d522fdf90189` | čeká na nasazení měření |
| Klik na e-mail | událost `email-click` | `01ae0320-3f90-4166-9cd1-823767801429` | čeká na nasazení měření |
| Začátek vyplňování formuláře | událost `form-start` | `3502282d-fe0a-40ce-ba66-d335ec75d4ad` | čeká na nasazení měření |

## 2. Trychtýře (okno 24 hodin)

| Trychtýř | Kroky | ID |
|---|---|---|
| Klik na formulář → poptávka (opuštění formuláře) | `*#poptavka` → `contact-form-submit` | `235b46b7-713f-41a4-99fe-a10d0bff38ee` |
| Ceník → klik na formulář → poptávka | `/cenik*` → `*#poptavka` → submit | `71454595-9736-4974-a9c4-11f91b56d726` |
| Portfolio → klik na formulář → poptávka | `/portfolio*` → `*#poptavka` → submit | `a28d0ece-e651-4313-b157-f3988239fcb4` |
| Úvod → portfolio → klik na formulář → poptávka | `/` → `/portfolio*` → `*#poptavka` → submit | `8d857f6c-f3b9-49a4-9797-decd78a2ec3f` |
| Reklama /fotograf-na-svatbu → klik na formulář → poptávka | `/fotograf-na-svatbu*` → `*#poptavka` → submit | `aeebd05e-a0fe-446a-9185-b07dbc617a57` |
| Reklama /svatebni-fotograf* → klik na formulář → poptávka | `/svatebni-fotograf*` → `*#poptavka` → submit | `f8f57490-0355-4d1a-8dfc-6cefe6580a7a` |
| Začátek vyplňování → poptávka | `form-start` → submit | `a9d6040e-3c51-4442-8362-2d999492f706` |
| Klik na formulář → začátek vyplňování → poptávka | `*#poptavka` → `form-start` → submit | `737b8f05-61f5-4d40-9f68-1cf83a923cae` |

Změna oproti první verzi: krok „ceník“ a „/kontakt“ nahrazen krokem „klik na formulář“
(`*#poptavka`), protože formulář je na každé stránce a reklamní stránky mají ceny samy v sobě.

## 3. Segmenty a kohorty

| Název | Typ | Definice | ID |
|---|---|---|---|
| Česko (bez botů) | segment | země = CZ | `28c8f334-e879-4eb9-be13-3aecd120b914` |
| Česko – mobil | segment | země = CZ a zařízení = mobil | `b6b32a9f-dd9f-4809-90fe-0483d182156b` |
| Návštěvy z Google Ads (celá návštěva) | kohorta | návštěvy, kde URL obsahuje `gclid` | `6dbefcd0-6f43-41ad-9a32-07e3794bb9fe` |
| Návštěvy z Meta kampaní (celá návštěva) | kohorta | návštěvy s `utm_campaign` obsahující `120249377` | `8fe67241-7cb4-4de4-ab1e-138f27a5b654` |

**Proč kohorty a ne segmenty u reklam:** `gclid` je jen v URL první stránky. Segment filtruje
jednotlivá zobrazení, takže by poptávku (událost bez `gclid`) nezapočítal – v segmentu vycházelo
0 poptávek z Google Ads, skutečnost jsou 4. Kohorta vybere celé návštěvy, ve kterých se
`gclid` objevil, a dává správná 4. Proto jsem původní segmenty „Google Ads (gclid)“ a
„Meta kampaně“ smazal a nahradil kohortami.

*Až budou Meta kampaně mít UTM podle TRACKING-SPEC, upravit kohortu na
`utm_source = facebook` (nebo založit novou).*

## 4. Poznámky na časové ose

Odvozené z dat (`gclid` a UTM v URL) – **ověřit podle účtů Google Ads a Meta a případně opravit**:

| Datum | Poznámka |
|---|---|
| 6. 10. 2026 | Start měření Umami; běží Google Ads i Meta kampaně |
| 12. 10. 2026 | Meta i Google Ads přestaly přivádět návštěvy (poslední kliky 11. 10.) |
| 7. 11. 2026 | Google Ads znovu přivádí návštěvy |
| 29. 11. 2026 | Google Ads přestaly přivádět návštěvy – vysvětluje pokles v prosinci |

## 5. Po nasazení měření na webu

Cíle a trychtýře pro `phone-click`, `email-click` a `form-start` už existují (ukazují 0).
Po nasazení stačí:

1. Přidat poznámku s datem nasazení:

```bash
curl -X POST "https://analytics.pavelprokes.cz/api/websites/58748295-3962-4cda-ad2b-50cf52a71f64/annotations" \
  -H "Authorization: Bearer $UMAMI_API_KEY" -H 'Content-Type: application/json' \
  --data '{"date":"2027-01-15","allDay":true,"note":"Nasazeno měření telefon/e-mail/form-start + Web Vitals"}'
```

2. Za 4 týdny vyhodnotit trychtýře „Začátek vyplňování → poptávka“ a
   „Klik na formulář → poptávka“ (výchozí stav: 42 → 3 u Čechů, tj. 7 %).

## 6. Výchozí stav pro porovnání (6. 10. – 10. 12. 2026)

| Metrika | Česko | Zdroj |
|---|---|---|
| Návštěvníci | 663 | segment Česko |
| Klik na Ověřit termín | 42 (6,3 %) | cíl |
| Odeslaná poptávka | 4 (0,6 %) | cíl |
| Klik na formulář → poptávka | 7 % (42 → 3) | trychtýř |
| Google Ads: návštěvníci → poptávky | 366 → 4 (1,1 %) | kohorta (vč. 1 poptávky z ciziny) |
| Meta: návštěvníci → poptávky | 127 → 0 | kohorta |
| Vstupy na `/cenik` z reklamy – okamžitý odchod | 81 % | filtr `gclid` + `/cenik` |
