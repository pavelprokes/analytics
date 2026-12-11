# Audit a plán změn – svatebni-fotograf-cechy.cz

Stav k 10. 12. 2026. Data z Umami (analytics.pavelprokes.cz) za období 6. 10. – 10. 12. 2026
(bez mých vlastních testovacích návštěv z 10. 12. po 22:00 UTC – viz NOTES),
kontrola živého webu (HTML 27 typových stránek, mobilní snímky v emulaci iPhone 13).

> **Proč jen plán:** repozitář webu není v dosahu této session (GitHub App k němu nemá přístup),
> proto kód webu neměním. Všechny změny jsou popsané tak, aby šly přímo přenést do preview větve
> webu. Změny v Umami (cíle, trychtýře, segmenty, kohorty, poznámky) jsou už nasazené – viz
> [UMAMI-KONFIGURACE.md](UMAMI-KONFIGURACE.md).

---

## 0. Shrnutí v pěti bodech

1. **Největší únik není ceník, ale formulář.** Na formulář („Ověřit termín“ → `#poptavka`)
   se za dva měsíce prokliklo 42 Čechů a odeslali ho jen 3 z nich (7 %; čtvrtá česká poptávka
   přišla přes `/kontakt` bez kliknutí). Ověřeno dvakrát, dvěma různými dotazy.
2. **Moje dřívější tvrzení o ceníku a reklamních stránkách byla nepřesná – opravuji je.**
   Formulář na ceníku *už je* a návštěvníci ceníku nepoptávají hůř než zbytek webu. Reklamní
   stránky mají ceny i formulář přímo v sobě, takže „neodchod na ceník“ není únik.
3. **Kampaně na Metě (6.–11. 10.) nepřinesly nic:** 127 návštěvníků, 95–97 % okamžitých
   odchodů, průměrná návštěva 1–2 s, 0 poptávek.
4. **Prosincový propad návštěvnosti vysvětluje vypnutí Google Ads 29. 11.**, ne sezóna. A právě
   prosinec–únor je u svateb nejsilnější období poptávek (zásnuby o Vánocích).
5. **Měření má díry:** neměří se kliky na telefon a e-mail (telefon je v lepicí liště na každé
   stránce), začátek vyplňování formuláře ani rychlost webu. Část poptávek tak vůbec nevidíme.

---

## 1. Metodika a omezení

- **Boti:** návštěvy z USA, Číny a Singapuru (476 návštěvníků, 98 % okamžitých odchodů, 2 s)
  jsou téměř jistě boti. Většina čísel je proto jen za Česko (segment „Česko (bez botů)“).
- **Malý vzorek:** za celé období je 6 poptávek (4 z Česka). Rozdíly mezi stránkami jsou
  *signály*, ne statisticky průkazné závěry. U každého doporučení je uvedená metrika,
  podle které se po nasazení ověří, jestli pomohlo.
- **Dvojí ověření:** každé číslo v kapitolách 2 a 3 je spočítané dvěma nezávislými cestami
  (např. trychtýř a rozbor jednotlivých návštěv, nebo filtr a kohorta). Kde se lišily,
  je to uvedeno a vysvětleno.
- **Kotva `#poptavka`:** když návštěvník klikne na „Ověřit termín / Zjistit, jestli mám volný
  termín“, Umami zaznamená zobrazení s `#poptavka`. Používám to jako měřítko „zájmu o formulář“.
  Kdo k formuláři doscrolluje bez kliknutí, se do něj nepočítá – skutečný zájem je tedy vyšší.
- **Událost `contact-form-submit`** se odesílá ze serveru (`/api/email/send`), ale nese
  vlastnost `placement` (na které stránce byl formulář odeslán) a `package`.

---

## 2. Ověření tří závěrů z minula

### 2.1 „Formulář není jen na `/kontakt`“ – ✅ POTVRZENO

| Ověření | Metoda | Výsledek |
|---|---|---|
| 1 | HTML živého webu | Stejný formulář (`#poptavka`, 9 viditelných prvků + skrytá past na spam) je na `/`, `/cenik`, `/fotograf-na-svatbu`, `/svatebni-fotograf`, `/kontakt`, detailu portfolia a dalších. |
| 2 | Rozbor všech 6 návštěv s poptávkou + vlastnost `placement` | Poptávky přišly z: Ceník, Fotograf na svatbu, Kontakt, Portfolio, Portfolio – Aneta a Petr, `/en` (placement chybí). |

**Co z toho plyne:** trychtýře musí končit událostí odeslání, ne návštěvou `/kontakt`
(už upraveno). A protože formulář je všude, rozhoduje hlavně to, *jak snadné je ho vyplnit* –
viz 3.1.

### 2.2 „Ceník je nejslabší místo, chce to na ceník formulář“ – ❌ OPRAVENO

| Ověření | Metoda | Výsledek |
|---|---|---|
| 1 | HTML a mobilní snímky ceníku | Ceník **už má** u každého balíčku tlačítko „Ověřit dostupnost termínu“ a na konci celý formulář. |
| 2 | Cíle v segmentu Česko | Ceník vidělo 232 Čechů, z nich 2 poptali (0,9 %). Celý web: 4 z 663 (0,6 %). Ceník tedy **není horší** než průměr. |

**Co je na ceníku skutečně slabé** (ověřeno dvakrát – trychtýř a cesty návštěvníků):

- Ceník je nejčastější vstupní stránka z Google Ads (108 vstupů). Ze 150 lidí, kteří na ceníku
  začali, 127 neudělalo žádný další krok. Kombinace „reklama → rovnou ceník“ přivádí lidi,
  kteří porovnávají ceny, a ti odcházejí. Je to spíš otázka reklamy než stránky.
- Tlačítka u balíčků vedou na **jinou stránku** (`/kontakt?balicek=…#poptavka`). Cesta
  „ceník → kontakt#poptavka → zpět na ceník“ bez odeslání se objevila u 4 lidí:
  odchodem na jinou stránku se ztrácí kontext.
- Na mobilu není v prvním zobrazení žádná cena – první („9 500 Kč“) začíná až 1,3 výšky
  obrazovky od začátku stránky. Přehled všech čtyř cen v prvním zobrazení chybí.

### 2.3 „Na reklamních stránkách odpadá 70–80 % lidí ještě před ceníkem“ – ❌ OPRAVENO

Reklamní stránky (`/fotograf-na-svatbu`, `/svatebni-fotograf`) mají ceny i formulář samy
v sobě, takže přechod na ceník není potřeba a jeho chybění není únik. Správné měřítko je
**reklamní stránka → klik na formulář → odeslání**:

| Vstupní stránka (Google Ads, celé návštěvy) | Návštěvníci | Okamžitý odchod | Prům. návštěva | Klik na formulář | Poptávky |
|---|---|---|---|---|---|
| `/fotograf-na-svatbu` | 92 | 69 % | 68 s | 16 (17 %) | **2** |
| `/svatebni-fotograf*` (vč. `-pavel-prokes`) | 155 | 71–81 % | 10–18 s | 6 (4 %) | **0** |
| `/cenik` | 110 | 81 % | 30 s | – | 1 |

*Ověření 1:* filtr `gclid` + stránka. *Ověření 2:* kohorta „Návštěvy z Google Ads“ + uložené trychtýře.
Čísla se shodují (rozdíl 92 vs. 101 u první řádky = návštěvy bez gclid, tj. mimo reklamu).

**Co z toho plyne:** `/fotograf-na-svatbu` funguje výrazně lépe než `/svatebni-fotograf`.
Rozdíl v prvním zobrazení: `/fotograf-na-svatbu` má **cenu přímo v úvodu** („Obřad nafotím
za 9 500 Kč, celý svatební den za 24 000 Kč…“), `/svatebni-fotograf` ne. Vzorek je malý,
proto doporučuji změnu ověřit testem, ne brát jako jistotu (viz P2).

---

## 3. Nová zjištění

### 3.1 Formulář: přes 90 % lidí, kteří na něj kliknou, ho neodešle

| Ověření | Metoda | Česko | Vše |
|---|---|---|---|
| 1 | Statistika zobrazení `*#poptavka` | 42 lidí | 72 lidí |
| 2 | Trychtýř „Klik na formulář → poptávka“ | 42 → 3 (7 %) | 72 → 5 (7 %) |

Pravděpodobné brzdy, které jsem na mobilu (79 % návštěv z reklam) ověřil:

1. **Cookie lišta překrývá formulář.** Dokud ji návštěvník neodklikne, zakrývá na mobilu
   cca pětinu obrazovky – při vyplňování formuláře přímo pole „Zájem o balíček“ a „Zpráva“.
   Spolu s hlavičkou a lepicí lištou „774 955 650 / Ověřit termín“ zbývá na formulář jen asi 60 % displeje.
2. **Povinný souhlas se zpracováním osobních údajů.** Bez zaškrtnutí formulář neodejde
   (ověřeno odesláním prázdného formuláře, nic se neodeslalo). Pro odpověď na poptávku
   obvykle souhlas není potřeba – stačí informace (právní titul „jednání o smlouvě“).
   *Doporučuji ověřit s právníkem / GDPR dokumentací webu.*
3. **9 viditelných prvků formuláře.** Povinná jsou jen 2 pole + souhlas, ale vizuálně je formulář
   dlouhý: 7 polí (z toho 2 rozbalovací seznamy a velké textové pole) a 2 zaškrtávací políčka
   (galerie pro hosty, souhlas). Desátý prvek je skrytá past na spamboty.
4. **Názvy balíčků v rozbalovacím seznamu** („Intimní Vzpomínky“, „Vizuální Dědictví“) bez
   ceny a rozsahu – návštěvník z reklamy neví, který je který.
5. **Formulář je daleko:** na mobilu začíná po 10,4 obrazovky scrollování ze 13,4
   (`/fotograf-na-svatbu`) a po 14,6 z 18,5 (`/cenik`). Tlačítka v úvodu i „Ověřit termín“ v lepicí liště na něj skočí na stejné stránce
   (lišta má v odkazu `/kontakt`, ale skript ji přesměruje na `#poptavka`, pokud na stránce
   formulář je). Na `/kontakt` vedou tlačítka u balíčků na ceníku.
6. **reCAPTCHA v3:** 1 zablokované odeslání (`contact-form-blocked`, US, 8. 12.) – v pořádku,
   ale stojí za hlídání (nový cíl „Zablokovaný formulář“).

Co bez dalšího měření nevíme: na kterém poli lidé končí. Proto je v plánu měření
`form-start` a `form-error` (viz [TRACKING-SPEC.md](TRACKING-SPEC.md)). Na webu běží
i Microsoft Clarity – záznamy relací s `#poptavka` ukážou přesné místo odchodu.

### 3.2 Meta kampaně: návštěvy bez zájmu

| Ověření | Metoda | Návštěvníci | Okamžitý odchod | Prům. návštěva | Poptávky |
|---|---|---|---|---|---|
| 1 | Filtr `utm_campaign` | 127 | 96,9 % | 1 s | 0 |
| 2 | Kohorta „Návštěvy z Meta kampaní“ | 127 | 94,7 % | 2 s | 0 |

- Všechny vedly na úvodní stránku (`/`), 100 % mobil (iOS 84, Android 43).
- 35 % z Moravskoslezského kraje (44 lidí), přestože web cílí na Čechy.
- Názvy kampaní jsou jen číselná ID (`120249377411170355`, `120249377639270355`).

Tak krátké návštěvy obvykle znamenají náhodné kliky (umístění typu Audience Network,
Reels) nebo zavření prohlížeče v aplikaci před načtením. Před případným opětovným spuštěním
viz P2.

### 3.3 Google Ads: čtvrtina návštěv z Moravskoslezského kraje

Čeští návštěvníci z Google Ads (340 z celkových 366, filtr `gclid`) podle kraje: Praha 120, **Moravskoslezský kraj 85**,
Středočeský 24, ostatní kraje po 7–18. Všechny 3 české poptávky z reklam přišly z Prahy a Středočeského kraje.
*Pozor:* mobilní IP adresy českých operátorů se někdy geolokalizují do Ostravy nebo Prahy,
takže číslo může být nadsazené. Rozhodnout podle přehledu **Místa → Poloha uživatele**
přímo v Google Ads.

### 3.4 Prosinec: pokles = vypnuté reklamy

Návštěvy s `gclid` prakticky končí 29. 11.: v týdnu před tím 7–19 návštěv denně, od 30. 11. do 10. 12.
už jen 7 zobrazení celkem (0–2 denně; jedna z těch návštěv je stejný člověk, který 6. a 10. 12.
znovu otevřel starou kartu s reklamním odkazem). Návštěvnost celého webu klesla
z obvyklých 25–40 návštěv denně (24.–28. 11.) na 10–27 (od 30. 11.). Pokles časově přesně odpovídá. Doplněno jako poznámky
na časové ose v Umami („odvozeno z dat – ověřit“).

### 3.5 Co lidé poptávají

Balíček ve 4 z 6 poptávek: Obřad (9 500 Kč) 2×, Obřad a hostina 1×, Celý den 1×,
2× neuvedeno. Jak se o mně dozvěděli: Google 3×. *Malý vzorek – jen orientačně.*

### 3.6 Díry v měření

| Co | Stav | Dopad |
|---|---|---|
| Klik na telefon (`tel:`) | neměří se | Telefon je v lepicí liště na každé stránce; telefonické poptávky jsou neviditelné. |
| Klik na e-mail (`mailto:`) | neměří se | Totéž pro e-maily. |
| Začátek vyplňování formuláře | neměří se | Nevíme, kolik lidí formulář rozvyplní a vzdá. |
| Chyby validace | neměří se | Nevíme, které pole brzdí. |
| `placement` u poptávky | 1× chybí (`/en`) | Anglická verze ho neposílá. |
| Rychlost webu (Web Vitals) | vypnuto | Na skriptu chybí `data-performance="true"`. |
| Názvy Meta kampaní | jen ID | Nejde je porovnat. |

---

## 4. Pohled čtyř rolí

### 4.1 Online marketingový specialista

- **Rozpočet přesunout do toho, co funguje:** Google Ads → `/fotograf-na-svatbu` (2 poptávky
  z 92 návštěv). `/svatebni-fotograf` a `/svatebni-fotograf-pavel-prokes` jako vstupní stránky
  přinesly 0 poptávek ze 155 návštěv.
- **Cenová klíčová slova** („kolik stojí svatební fotograf“, „svatební fotograf cena“) vést na
  `/kolik-stoji-svatebni-fotograf` nebo `/fotograf-na-svatbu` (cena + reference + formulář),
  ne na holý ceník (81 % okamžitých odchodů).
- **Nevypínat reklamy na prosinec–únor.** Je to hlavní období poptávek pro sezónu 2027.
  Lepší je snížit nabídky než reklamy zastavit.
- **Geografie:** zkontrolovat „Polohu uživatele“ v Google Ads a omezit cílení na Čechy +
  Prahu s okolím, případně Moravu vyřadit nebo jí dát nižší nabídky.
- **Meta:** pokud znovu, tak s cílem *Potenciální zákazníci / Konverze*, bez Audience Network,
  s vlastními UTM (viz TRACKING-SPEC) a se vstupem na příběh svatby z portfolia, ne na úvod.
- **Konverze do Google Ads:** importovat `contact-form-submit` (přes GTM, které na webu běží)
  a kliky na telefon, aby se Ads optimalizovaly na poptávky, ne na kliky. *Ověřit v GTM –
  z této session jsem GTM neviděl.*

### 4.2 UX designér

- **Cookie lišta:** na mobilu menší (jeden řádek + dvě malá tlačítka) a nikdy přes formulář.
  Když je fokus ve formuláři, lištu sbalit.
- **Formulář:** 3 pole nahoře (jméno, e-mail, datum), „Místo“, „Balíček“, „Zpráva“ a
  „Jak jste se o mně dozvěděli“ pod rozbalovací odkaz „Chci napsat víc (nepovinné)“.
  Povinný souhlas nahradit informační větou (po ověření právníkem).
- **Balíčky v rozbalovacím seznamu s cenou:** „Obřad – 9 500 Kč“, „Obřad a hostina –
  18 000 Kč“, „Celý den – 24 000 Kč“, „Celý den Premium – 35 000 Kč“, „Ještě nevím“.
- **Ceník:** v prvním zobrazení kompaktní přehled 4 balíčků (název, hodiny, cena, jedno
  tlačítko). Tlačítko u balíčku má otevřít formulář **na stejné stránce** s předvybraným
  balíčkem, ne odvést na `/kontakt`.
- **Lepicí lišta:** „Ověřit termín“ už skáče na formulář na aktuální stránce (`#poptavka`)
  a do pole Jméno – tady se nic nemění (ověřeno v kódu i v prohlížeči, oprava původního tvrzení).
- **Po odeslání** jasná děkovací obrazovka s dalším krokem („Ozvu se do 24 hodin. Mezitím:
  prohlédněte si celou svatbu →“) – a jen jedna událost odeslání.

### 4.3 Svatební fotograf s dlouholetou praxí

- Obsah je silný: pevné ceny, ukázky do 72 hodin, galerie do 3 týdnů, recenze 5,0 ★, kdo fotí.
  To bych neměnil.
- **Názvy balíčků** jsou hezké pro ceník, ale v reklamě a formuláři má zaznít, *co* to je
  (Obřad / Obřad a hostina / Celý den / Celý den Premium). Poetický název ponechat jako podtitul.
- **Dostupnost termínů je nejsilnější argument pro rychlou poptávku:** pokud je to pravda,
  ukázat „Sezóna 2027: volné ještě X sobot v září“. Nikdy nevymýšlet – jen skutečný stav.
- **Kompletní galerie jedné svatby** – páry chtějí vidět celý den, ne výběr. Odkaz na plnou
  galerii (nebo „pošlu vám celou galerii podobné svatby“) dát přímo k formuláři.
- Telefon je pro část párů (a rodičů, kteří platí) přirozenější než formulář – měřit ho.

### 4.4 Demo klientka „Tereza“

*Tereza, 29 let, Praha, svatba září 2027 na statku u Prahy, rozpočet na fotografa kolem
20 000 Kč, hledá v Googlu na mobilu „fotograf na svatbu cena“.*

1. Klikne na reklamu → `/fotograf-na-svatbu`. **Hned vidí cenu (9 500 / 24 000 Kč) a 5,0 ★** – dobré.
2. Spodní třetinu obrazovky zabírá cookie lišta a pod ní lepicí lišta s telefonem. Klikne
   „Zamítnout vše“.
3. Scrolluje, prohlíží fotky a recenze. Chce vědět, **jestli má Pavel 12. 9. 2027 volno.**
4. Klikne „Zjistit, jestli mám volný termín“ → skočí na formulář. Vidí 7 polí, 2 zaškrtávací políčka a
   rozbalovací seznam „Intimní Vzpomínky / Svatební Oslava / Váš Kompletní Svatební Příběh /
   Vizuální Dědictví“ – **neví, co který znamená**, vrací se nahoru do ceníku.
5. Vyplní jméno, e-mail, datum, klikne „Ověřit dostupnost“ → chyba „zaškrtněte souhlas“.
   *Tady část lidí odejde.*
6. Co by jí pomohlo: „Napište datum a e-mail – do 24 hodin vám řeknu, jestli mám volno“
   a hned pod tím telefon/WhatsApp.

---

## 5. Plán změn (prioritizovaný)

Každá změna má metriku v Umami, podle které se po nasazení vyhodnotí. Hodnotit nejdřív po
4 týdnech nebo 30 klicích na formulář – dřív je vzorek příliš malý.

### P1 – měření (bez něj nejde nic vyhodnotit), 1–2 h práce

| # | Změna | Kde | Metrika |
|---|---|---|---|
| P1.1 | Měřit kliky na telefon a e-mail (`phone-click`, `email-click` s `placement`) | všechny `tel:` / `mailto:` odkazy | cíle „Klik na telefon“, „Klik na e-mail“ (už založené, čekají na data) |
| P1.2 | `form-start` při prvním fokusu formuláře, `form-error` s výčtem chybných polí | komponenta formuláře | trychtýře „Začátek vyplňování → poptávka“ a „Klik na formulář → začátek vyplňování → poptávka“ (už založené) |
| P1.3 | `placement` vždy vyplněný (i v `/en`), přidat `landing` a `source` | odeslání formuláře | vlastnosti události |
| P1.4 | Zapnout Web Vitals: `data-performance="true"` na skriptu Umami | `<Script>` v layoutu | `get_performance` (LCP p75 ≤ 2,5 s) |
| P1.5 | UTM u Meta kampaní: `utm_source=facebook&utm_medium=paid_social&utm_campaign=<název>` | Meta Ads Manager | segmenty podle kampaní |

Přesná specifikace a hotový kód: [TRACKING-SPEC.md](TRACKING-SPEC.md),
[tracking/umami-events.mjs](tracking/umami-events.mjs) (s testy).

### P2 – konverze formuláře a reklamy, nejvyšší očekávaný dopad

| # | Změna | Proč (data) | Metrika úspěchu |
|---|---|---|---|
| P2.1 | Cookie lišta na mobilu menší, nikdy přes formulář | překrývá formulář (snímek), 79 % reklamních návštěv je z mobilu | Klik na formulář → poptávka: ze 7 % na ≥ 15 % |
| P2.2 | Povinný souhlas nahradit informací (po ověření s právníkem) | blokuje odeslání (ověřeno) | `form-error` s polem `consent` → 0 |
| P2.3 | Formulář zkrátit na 3 viditelná pole + „Chci napsat víc“ | 9 viditelných prvků, 93 % opuštění | `form-start` → poptávka |
| P2.4 | Balíčky ve formuláři s cenou a srozumitelným názvem | klientka neví, co je co | podíl poptávek s vyplněným balíčkem |
| P2.5 | Tlačítka u balíčků na ceníku → formulář na stejné stránce (lepicí lišta to už dělá) | 4× ceník → kontakt → zpět bez odeslání | trychtýř „Ceník → klik na formulář → poptávka“ |
| P2.6 | Google Ads: vstup jen přes `/fotograf-na-svatbu` (a cenové dotazy na `/kolik-stoji-svatebni-fotograf`), pozastavit `/svatebni-fotograf*` jako vstupní stránky | 2 vs. 0 poptávek | kohorta Google Ads: poptávky / návštěvníci ≥ 1,5 % |
| P2.7 | Google Ads zapnout pro prosinec–únor (sníženě, ne vypnout) | pokles od 29. 11.; hlavní období poptávek | poptávky za měsíc |
| P2.8 | Ověřit polohu uživatelů v Google Ads, omezit Moravu | 85 z 340 návštěv, 0 poptávek | podíl kraje CZ-80 v kohortě Google Ads |

### P3 – obsah a důvěra

| # | Změna | Metrika |
|---|---|---|
| P3.1 | `/svatebni-fotograf`: cena do úvodu (jako na `/fotograf-na-svatbu`) | trychtýř „Reklama /svatebni-fotograf* → klik na formulář“ ze 4 % na ≥ 10 % |
| P3.2 | Ceník: přehled 4 cen v prvním zobrazení na mobilu | okamžité odchody ze vstupů na `/cenik` (81 %) |
| P3.3 | U formuláře odkaz „Prohlédněte si celou svatbu“ + skutečná dostupnost termínů (jen pokud pravdivá) | klik na formulář → poptávka |
| P3.4 | Meta: případně znovu, ale s cílem Konverze, bez Audience Network, vstup na příběh svatby | kohorta Meta: okamžitý odchod < 70 %, ≥ 1 poptávka / 150 návštěv |

---

## 6. Nasazení: preview větev a lokální test

Doporučený postup pro repozitář webu (Next.js na Vercelu):

1. Větev `preprod/konverze-formulare` z `main`. **Nic přímo do `main`.**
2. Lokálně `pnpm dev` (nebo `npm run dev`), proměnná pro Umami **jiné website-id** (testovací
   web v Umami), aby testovací kliky nešly do ostrých dat.
3. Projít [checklist v TRACKING-SPEC.md](TRACKING-SPEC.md#5-testovací-checklist-preview--lokálně)
   na mobilu (DevTools → iPhone) i desktopu, včetně kontroly v Umami → Realtime → Události.
4. Push → Vercel Preview URL. Projít checklist znovu na preview (druhé ověření).
5. Formulář na preview odesílat **jen s testovacím e-mailem** a s textem „TEST – neodpovídat“.
6. Teprve potom merge do `main`. Datum nasazení zapsat do Umami jako poznámku.

### Stav 11. 12. 2026: hotovo v merge requestu webu

Větev `preprod/konverze-formulare` v repozitáři webu (GitLab), merge request
[!127](https://gitlab.com/pavel12/svatebni-fotograf-cechy-2.0/-/merge_requests/127) do `master`
– čeká na tvé schválení, sám nic nemerguji.

| Bod | Co je v MR | Ověřeno |
|---|---|---|
| P1.1–P1.4 | `phone-click`, `email-click` (`page`, `placement`), `form-start`, `form-error` (jen názvy polí), `form-submit-error` (důvod), `form-more` (otevření podrobností), Web Vitals (`data-performance`); `contact-form-submit` nově s `page`, `landing` a `source`; `placement` i na úvodní stránce (cs i en) | unit testy + prohlížeč lokálně |
| P2.1 | Cookie lišta se na mobilu (do 992 px) schová, dokud je fokus ve formuláři poptávky; na desktopu beze změny | prohlížeč (iPhone 13 i desktop), snímky |
| P2.3 | Formulář ukazuje jen jméno, e-mail, datum a souhlas; místo, balíček, galerie pro hosty, zpráva a „Jak jste se o mně dozvěděli“ jsou pod „Chci napsat víc“ (otevřené, když je v nich něco předvyplněné). Výška formuláře na mobilu 458 px místo 1 013 px | unit testy + prohlížeč |
| P2.4 | Volba balíčku ukazuje rozsah a cenu z `lib/priceList.ts` („Intimní Vzpomínky – obřad, 9 500 Kč“) | unit testy cs/en + prohlížeč |
| P2.5 | Tlačítka u balíčků na ceníku otevřou formulář na ceníku s předvybraným balíčkem; už vyplněné jméno zůstane. `/kontakt` zůstává jen jako záloha | unit testy + prohlížeč (mobil i desktop) |
| P3.1 | `/svatebni-fotograf`: úvodní text uvádí cenu obřadu a celého dne | unit test cs/en |
| P3.2 | Ceník na mobilu: hned pod nadpisem přehled 4 balíčků (rozsah, hodiny, cena) s odkazy na jejich řádky – celý v prvním zobrazení iPhonu 13 | unit test cs/en + prohlížeč, snímek |

Celá sada testů webu prošla (1 366 testů), TypeScript, lint, prettier a kontrola překladů
bez chyb. V prohlížeči prošlo 26 nových kontrol a 11 kontrol z prvního kola (opakovaně).
Lokálně nešly otevřít stránky z Contentfulu (`/`, `/fotograf-na-svatbu`,
`/svatebni-fotograf`) – chybí přístupový klíč; ty ověří až náhled na Vercelu.

**Pozor na vyhodnocení P2.3:** zkrácení formuláře jde ven zároveň s měřením `form-start`,
takže pro nový formulář nebude srovnání „před“ z událostí. Srovnávat proto trychtýřem
„Klik na formulář → poptávka“ (má historii: 7 %) – 4 týdny po nasazení.

Záměrně **není** v MR:

- P2.2 povinný souhlas – právní rozhodnutí; formulář ho dál vyžaduje.
- P3.3 dostupnost termínů – jen se skutečnými daty, ta web nemá; odkaz na celé svatby
  v portfoliu už je na děkovací obrazovce (odkaz přímo u formuláře by odváděl od odeslání).
- P1.5, P2.6–P2.8, P3.4 – nastavení Google Ads a Mety, ne kód webu (nemám přístup).

---

## 7. Otevřené body k tvému rozhodnutí

1. Schválit a sloučit merge request !127 na webu (po kontrole náhledu na Vercelu).
2. Právní posouzení povinného souhlasu ve formuláři (P2.2).
3. Data z Google Ads a Mety (náklady, umístění, poloha uživatele) – Umami je nevidí.
4. Potvrdit nebo opravit poznámky na časové ose v Umami (data spuštění/vypnutí kampaní
   jsou odvozená z dat).
5. Skutečná dostupnost termínů 2027 – jen pokud chceš ukazovat (P3.3).
