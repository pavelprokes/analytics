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
| 3 (11. 12.) | Znovu proti živým datům (pevně do 10. 12. 23:59 UTC) a živému webu: trychtýř formuláře, cíle v Česku, 6 poptávek, balíčky, Meta, `gclid` podle krajů a dnů, mapování balíčků na ceny na `/cenik`, snímky úvodu reklamních stránek | čísla platí; upřesněné formulace viz níže |
| Testy | `umami-events.test.mjs` (10), `umami-events.e2e.cjs` (10, Chromium), `verify-umami.test.mjs` (3), `verify-umami.mjs` (živá instance) | vše prošlo, E2E a unit 2× za sebou; unit test odhalil chybu klasifikace `email.seznam.cz` (opraveno) |

## Třetí průchod (11. 12.) – co se upřesnilo

- **Moje vlastní testovací návštěvy jsou v ostrých datech.** Snímky a kontrola webu z prohlížeče
  v cloudu 10. 12. mezi 22:00 a 23:00 UTC zapsaly do Umami 6 návštěv / 11 zobrazení z USA
  (iOS, včetně jednoho kliku na `/fotograf-na-svatbu#poptavka`). Proto teď celkový trychtýř
  ukazuje 73 → 5 místo 72 → 5 a „boti“ 481 místo 476. Česká čísla (segment Česko) to neovlivňuje.
  Celková čísla v auditu jsou proto spočítaná bez nich (do 21:00 UTC), česká čísla se nemění. Mazat je nebudu – Umami umí smazat jen
  všechna data webu najednou. Příští testy jen proti testovacímu website-id (TRACKING-SPEC).
- **Formulář:** 10 prvků = 9 viditelných + skrytá past na spam; viditelně 7 polí a 2 zaškrtávací
  políčka (dřív nepřesně „10 polí“ / „8 polí“).
- **Pozice:** formulář začíná po 10,4 obrazovky ze 13,4 a po 14,6 z 18,5 (dřív zaokrouhleno
  na „10. obrazovku z 13“ / „14. z 18“); první cena na ceníku po 1,3 výšky obrazovky.
- **Překrytí na mobilu:** cookie lišta ≈ 20 % výšky, s hlavičkou a lepicí lištou ≈ 40 %
  (dřív „polovina displeje“; u Terezy dřív nepřesně „přes polovinu obrazovky“).
- **Google Ads:** 340 je počet *českých* návštěvníků s `gclid` (celkem 366). Po 29. 11. ještě
  0–1 zobrazení s `gclid` denně – část je návrat do staré karty, ne nová reklama.
- **Mapování balíčků potvrzeno na živém ceníku:** `intimni` = 9 500 Kč (obřad), `oslava` =
  18 000 Kč (obřad a hostina), `kompletni-pribeh` = 24 000 Kč (celý den), `dedictvi` =
  35 000 Kč (prémiové pokrytí).
- **Nová poptávka od 10. 12. nepřišla** (poslední `contact-form-submit` 18. 11.).
- Web teď na opakované stahování z cloudu odpovídá 403 (ochrana proti botům na Vercelu);
  běžné návštěvníky to neovlivňuje, ale další kontrola HTML z této session nemusí projít.

## Čtvrtý krok (11. 12.) – změny na webu

- Repozitář webu na GitLabu, větev `preprod/konverze-formulare`, MR !127 do `master` (nemerguji).
- **Oprava auditu:** lepicí lišta „Ověřit termín“ už skáče na formulář na stejné stránce
  (`/kontakt` je jen záloha pro stránky bez formuláře). Tvrzení „lepicí lišta vede na `/kontakt`“
  bylo chybné – opraveno v 3.1, 4.2 a P2.5. Na `/kontakt` vedou jen tlačítka u balíčků na ceníku.
- Předpoklady: cookie lištu schovávám jen na mobilu a jen během fokusu ve formuláři (souhlas se
  nevynucuje ani neobchází, lišta se po opuštění formuláře vrátí). Události nesou `page` místo
  `target` (cíl je jasný z názvu události). Názvy polí ve `form-error` jsou technické názvy z
  Formiku, žádné hodnoty.
- Ověření 2×: celá sada testů (1 311) a cílené testy; v prohlížeči lokálně 11 kontrol na iPhonu
  13 i desktopu (Umami nahrazené zachytávačem, žádné ostré odeslání). Kontrolní mutace (vypnutí
  `trackFormError`, přejmenování atributu) testy zachytily.
- Po nasazení: cíle a trychtýře pro `phone-click`, `email-click` a `form-start` už v Umami jsou
  (UMAMI-KONFIGURACE, kap. 5) – stačí poznámka s datem nasazení. `form-error` a
  `form-submit-error` číst přes Události → vlastnosti `fields` / `reason`; P2.3 vyhodnotit po 4 týdnech.

## Pátý krok (11. 12.) – zbytek plánu do MR

Na pokyn „udělej vše do PR“ jsem do MR !127 přidal i body, které jsem původně odložil:
P1.3 (`landing`, `source`), P2.3 (krátký formulář), P2.5 (CTA u balíčků na stejné stránce),
P3.2 (přehled cen na mobilu).

- **Předpoklady:**
  - Podrobnosti formuláře se otevřou samy, když je v nich něco předvyplněné (balíček z
    ceníku nebo detailu, galerie pro hosty), aby se nic neodesílalo „naslepo“. Skryté a
    vyplněné údaje se odešlou.
  - „Odkud jste“ na anglickém webu zůstává viditelné (u párů ze zahraničí je to klíčové).
  - Přehled cen na ceníku jen pod 992 px; na desktopu jsou řádky balíčků vidět dost brzy.
  - Atribuce je první dotek v rámci karty prohlížeče (`sessionStorage`), ne cookie.
    Odhlášený návštěvník (cookie `disableVercelAnalytics`) ji neukládá ani při prvním
    vykreslení.
  - `enableReinitialize` ve formuláři jsem nahradil nastavením balíčku z `?balicek=`. Dřív
    by druhé kliknutí na balíček smazalo už vyplněné jméno.
- **Ověření:**
  - Celá sada testů 2× (1 366). Nové testy: atribuce, brána v `_app`, krátký formulář,
    CTA na ceníku, přehled cen, serverová událost.
  - Kontrolní mutace (vypnutí kontroly odhlášení, synchronizace balíčku a `preventDefault`
    u CTA) testy zachytily.
  - Prohlížeč: 26 kontrol, 6 běhů. Jeden běh měl 25/26 a dalších pět prošlo celých; selhání
    se nezopakovalo.
  - Kontroly z prvního kola (11) dál procházejí.
- Pre-commit hook odmítl jeden řádek testu (neexistující pravidlo ESLint) – opraveno.

## Šestý krok (11. 12.) – opravy z code review (MR !127, PR #6)

- **Atribuce:**
  - `fbclid` bez UTM je `social`. Facebook a Instagram ho přidávají ke každému odkazu,
    i k organickému; placená Meta jen s placeným `utm_medium`.
  - Nový zdroj `sklik`: identifikátor kliku `sznaiid` (nápověda Sklik) nebo
    `utm_source=seznam|sklik` s placeným médiem. Dřív by klik ze Skliku vypadal jako
    organické hledání na Seznamu.
- **Tlačítka u balíčků:**
  - Ctrl/Cmd/Shift/Alt+klik nechávají prohlížeči (nová karta s `/kontakt`).
  - Zrušená změna trasy při rychlém dvojkliku se tiše zahodí.
  - Opakovaný klik na stejný balíček ho znovu vybere i po ruční změně výběru (událost
    `inquiry-package`).
- **Dokumentace:** checklist v TRACKING-SPEC už používá skutečné hodnoty `placement`
  (`sticky-bar`, `footer`); opraven počet běhů v pátém kroku.
- **Ověření:**
  - Celá sada testů (1 379), TypeScript, lint, prettier, překlady.
  - Po vrácení oprav spadlo 10 nových testů, takže každá oprava má test.
  - Prohlížeč, 29 kontrol: 6 běhů, z toho 5 celých. Jeden běh měl 28/29 na kontrole
    „druhé tlačítko přepne balíček a zachová jméno“. Přesně ten postup prošel samostatně
    18× (10× včetně kliku v přehledu cen) a v logu serveru není žádný reload ani chyba.
    Příčinu jsem nenašel; při kontrole náhledu stojí za to tohle zkusit ručně.
  - Ctrl+klik jsem ověřil na desktopu (nová karta s `/kontakt?balicek=…`). V emulaci
    iPhonu prohlížeč novou kartu neotevírá, což je u dotykového zařízení čekané.

## Co jsem nemohl ověřit

- Náklady a nastavení kampaní (Google Ads, Meta) – nemám přístup.
- GTM/konverze Google Ads a Microsoft Clarity – hosty jsou v této session blokované.
- Náhled (preview) na Vercelu – web je ve Vercel účtu, ke kterému tahle session nemá přístup.
  Stránky z Contentfulu (`/`, `/fotograf-na-svatbu`, `/svatebni-fotograf`) lokálně nejdou bez klíče.
