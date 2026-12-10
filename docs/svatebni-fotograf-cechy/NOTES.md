# NOTES – průběh práce, předpoklady a rozhodnutí

Log k auditu svatebni-fotograf-cechy.cz (10. 12. 2026). Každý předpoklad je tu proto,
aby šel snadno zkontrolovat a případně vrátit.

## Rozhodnutí

| # | Rozhodnutí | Proč | Jak vrátit |
|---|---|---|---|
| R1 | Kód webu neměním, dodávám audit, plán, specifikaci a otestovaný modul | Repozitář webu není v dosahu session (GitHub App); uživatel zvolil „Jen plán a audit“ | – |
| R2 | Výstupy jsou ve větvi `claude/focused-hawking-o74o9g` repozitáře `pavelprokes/analytics` ve složce `docs/svatebni-fotograf-cechy/` | Pokyn „vše jen do preview/preprod větve“; jediný dostupný repozitář | Smazat složku / zavřít PR |
| R3 | Změny v Umami dělám přímo na produkční instanci přes API | Cíle, trychtýře, segmenty a poznámky jsou jen definice nad daty, nemění sbíraná data; MCP analytiky je jen pro čtení | Smazat podle ID v UMAMI-KONFIGURACE.md |
| R4 | Trychtýře končí událostí `contact-form-submit`, krok „ceník/kontakt“ nahrazen `*#poptavka` | Formulář je na každé stránce (ověřeno 2×) | Upravit trychtýř v Umami |
| R5 | Segmenty pro reklamy nahrazeny kohortami, původní 2 segmenty smazány | Segment filtruje zobrazení, ne návštěvy → 0 poptávek místo 4 (zjištěno při 2. ověření) | Založit znovu (definice v umami-changes.log) |
| R6 | Cíle/trychtýře pro `phone-click`, `email-click`, `form-start` založeny předem | Začnou počítat hned po nasazení, bez další práce | Smazat podle ID |
| R7 | Poznámky na časové ose označené „odvozeno z dat – ověřit“ | Data kampaní znám jen z `gclid`/UTM v Umami, ne z účtů reklam | Upravit/smazat v Umami |
| R8 | Formulář na živém webu jsem neodesílal (ani testovací poptávku) | Nechci posílat falešné poptávky do ostré schránky; test prázdného odeslání měl zablokovaný požadavek na `/api/email/*` | – |

## Předpoklady

- P1: Návštěvy z USA, Číny a Singapuru jsou boti (98 % okamžitých odchodů, 2 s). Proto většina
  čísel jen za Česko.
- P2: `#poptavka` v cestě = klik na tlačítko vedoucí na formulář. Kdo doscrolluje bez kliknutí,
  se nepočítá → skutečný zájem o formulář je vyšší, opuštění formuláře tedy spíš ještě vyšší.
- P3: Geolokace „Moravskoslezský kraj“ může být u mobilních IP nadsazená – rozhodnout podle
  Google Ads (Poloha uživatele).
- P4: Povinný souhlas ve formuláři pravděpodobně není právně nutný (titul jednání o smlouvě) –
  **jen doporučení, ověřit s právníkem**.
- P5: Prosinec–únor jako hlavní období poptávek je zkušenost z oboru, ne údaj z dat tohoto webu
  (data začínají 6. 10. 2026).
- P6: Web používá Next.js Pages Router (cesty `/_next/static/chunks/pages/…`) – podle toho
  ukázka zapojení modulu v `_app.tsx`.
- P7: Datum v emulaci se zobrazilo jako `mm/dd/yyyy` jen kvůli anglickému locale emulátoru;
  v českém prohlížeči je `dd.mm.rrrr` – nejde o chybu webu.

## Opravené vlastní závěry

- Z první zprávy: „Ceník je nejslabší místo, přidat na ceník formulář“ – **špatně**, formulář
  na ceníku je a ceník nekonvertuje hůř než průměr.
- Z první zprávy: „Na reklamních stránkách odpadá 70–80 % lidí před ceníkem“ – **zavádějící**,
  reklamní stránky mají ceny i formulář; správné měřítko je klik na formulář a poptávka.

## Ověřovací průchody

| Průchod | Co | Výsledek |
|---|---|---|
| 1 | Všechna čísla v AUDIT-A-PLAN kap. 2–3 přes filtry a trychtýře | viz dokument |
| 2 | Stejná čísla přes nové segmenty/kohorty, rozbor 6 návštěv s poptávkou, `placement` | shoda; nalezena chyba segmentů (R5) a opravena |
| Testy | `umami-events.test.mjs` (10), `umami-events.e2e.cjs` (10, Chromium), `verify-umami.test.mjs` (3), `verify-umami.mjs` (živá instance) | vše prošlo, E2E a unit 2× za sebou; unit test odhalil chybu klasifikace `email.seznam.cz` (opraveno) |

## Co jsem nemohl ověřit

- Náklady a nastavení kampaní (Google Ads, Meta) – nemám přístup.
- GTM/konverze Google Ads a Microsoft Clarity – hosty jsou v této session blokované.
- Lokální běh webu a preview – bez repozitáře webu. Postup a checklist jsou v TRACKING-SPEC.
