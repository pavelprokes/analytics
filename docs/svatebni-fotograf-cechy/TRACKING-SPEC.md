# Specifikace měření (Umami) – svatebni-fotograf-cechy.cz

Pro vývojáře webu. Vše patří do preview větve webu (např. `preprod/konverze-formulare`), ne do `main`.

## 1. Skript Umami

Současný stav (ověřeno na živém webu 10. 12. 2026):

```html
<script src="https://analytics.pavelprokes.cz/stats.js"
        data-website-id="58748295-3962-4cda-ad2b-50cf52a71f64"
        data-domains="svatebni-fotograf-cechy.cz"></script>
```

Změna – zapnout Web Vitals (LCP, INP, CLS, FCP, TTFB):

```diff
 <Script src="https://analytics.pavelprokes.cz/stats.js"
         data-website-id={process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}
         data-domains="svatebni-fotograf-cechy.cz"
+        data-performance="true"
         strategy="afterInteractive" />
```

`data-website-id` dát do proměnné prostředí: v `main`/produkci ostré ID, v lokálním vývoji
a na Vercel Preview **ID testovacího webu** v Umami (Settings → Websites → Add website,
např. „svatebni-fotograf-cechy.cz – preview“). `data-domains` na preview buď vynechat, nebo
doplnit doménu preview, jinak Umami lokální/preview návštěvy neodešle.

## 2. Události

| Událost | Kdy | Data | Jak |
|---|---|---|---|
| `phone-click` | klik na `tel:` | `placement`, `target=phone` | automaticky (modul) |
| `email-click` | klik na `mailto:` | `placement`, `target=email` | automaticky (modul) |
| `form-start` | první fokus do pole formuláře (1× za zobrazení stránky) | `placement` | automaticky (modul) |
| `form-error` | neúspěšná validace na klientu | `placement`, `fields` (názvy polí oddělené čárkou, **nikdy hodnoty**) | `trackFormError(form, ['email','name'])` ve vlastní validaci |
| `form-submit-error` | chyba API / reCAPTCHA / sítě | `placement`, `reason` (`recaptcha`, `network`, `http-500`…) | `trackFormSubmitError(form, 'recaptcha')` |
| `contact-form-submit` | úspěšné odeslání (už existuje, posílá server) | navíc `landing`, `source` | `getAttribution()` přidat do těla požadavku na `/api/email/send` |

**Jak je to na webu skutečně (MR !127, `lib/umamiClient.ts`):** místo `target` nesou události
`page` (cesta bez parametrů). `phone-click`/`email-click` = `{page, placement}`, `form-start` =
`{page}`, `form-error` = `{page, fields}`, `form-submit-error` = `{page, reason}` s důvody
`recaptcha-not-configured`, `recaptcha-not-loaded`, `recaptcha-loading`, `recaptcha-token`,
`recaptcha-error`, `send-failed`. Hodnoty `placement` na webu: `sticky-bar`, `footer`,
`contact-channels`, `form-error`, jinak `body`. `form-more` = `{page}` při otevření
„Chci napsat víc“. `contact-form-submit` má nově `page`, `landing` a `source` (první stránka
a zdroj relace z `lib/attribution.ts`, uložené v `sessionStorage` jen za bránou sledování;
server přijme jen cestu a krátký kód, jinak `null`). `source` navíc umí `internal` (stránka
webu otevřená v nové kartě). Lepicí lišta i tlačítka u balíčků na ceníku skáčou na
`#poptavka` na stejné stránce.

`placement` = nejbližší atribut `data-placement` (např. `data-placement="sticky-bar"`),
jinak `body`. Hodnoty na webu: `sticky-bar`, `footer`, `contact-channels`, `form-error`.
(Formulář poptávky posílá ve `contact-form-submit` vlastní `placement`, např. „Ceník“.)

`source` (z prvního vstupu v rámci relace): `google-ads`, `sklik`, `meta`, `social`,
`organic`, `email`, `firmy-cz`, `referral`, `internal`, `direct`, `utm:<zdroj>`.
`fbclid` bez UTM je `social` (Facebook a Instagram ho přidávají i k organickým odkazům);
`meta` jen s placeným `utm_medium`.

### Proč vlastní validace potřebuje ruční volání

Formulář na webu nemá v HTML atributy `required` – validuje vlastním JS (zobrazí souhrn
„Formulář se nepodařilo odeslat – zkontrolujte prosím tato pole“). Událost `invalid`
prohlížeče se proto nespustí a `form-error` je potřeba zavolat tam, kde se souhrn chyb
zobrazuje:

```ts
import { trackFormError } from '@/lib/umami-events.mjs';

function onValidationFailed(form: HTMLFormElement, invalidFieldNames: string[]) {
  showErrorSummary(invalidFieldNames);
  trackFormError(form, invalidFieldNames); // jen názvy polí
}
```

## 3. Zapojení modulu (Next.js)

1. Zkopírovat [`tracking/umami-events.mjs`](tracking/umami-events.mjs) do `lib/umami-events.mjs`.
2. V `_app.tsx` (Pages Router – web ho používá) nebo v kořenovém layoutu:

```tsx
import { useEffect } from 'react';
import { initUmamiEvents } from '@/lib/umami-events.mjs';

export default function App({ Component, pageProps }) {
  useEffect(() => initUmamiEvents(), []); // vrací cleanup
  return <Component {...pageProps} />;
}
```

3. Formulář musí odpovídat selektoru `form#poptavka, #poptavka form, form[data-inquiry]`
   (dnes je formulář uvnitř sekce s kotvou `#poptavka` – sedí).
4. Při odeslání přidat atribuci:

```ts
import { getAttribution } from '@/lib/umami-events.mjs';
const body = { ...formValues, ...getAttribution(), placement: placement || 'Neznámé' };
```

   a na serveru přeposlat `landing`, `source` a vždy neprázdný `placement` do události
   `contact-form-submit` (dnes v `/en` chybí).

## 4. Testy modulu

```bash
node --test docs/svatebni-fotograf-cechy/tracking/umami-events.test.mjs   # 10 jednotkových testů
node docs/svatebni-fotograf-cechy/tracking/umami-events.e2e.cjs           # 10 testů v Chromiu (Playwright)
```

E2E test pouští stránku se stejnými poli jako živý formulář (vč. honeypotu) a ověřuje:
atribuci z Google Ads, `phone-click`/`email-click` s `placement`, že honeypot nespouští
`form-start`, `form-start` jen jednou, `form-error` jen s názvy polí (žádné osobní údaje),
úklid posluchačů a že bez Umami (zablokovaný skript) web funguje bez chyb.

## 5. Testovací checklist (preview / lokálně)

Projít dvakrát: jednou lokálně (`pnpm dev`), podruhé na Vercel Preview URL. Mobil = DevTools,
iPhone 12/13, a jednou skutečný telefon.

**Měření** (kontrola v Umami testovacího webu → Realtime / Události):

- [ ] Načtení stránky = 1 pageview; `#poptavka` po kliku na „Ověřit termín“ = další pageview.
- [ ] Klik na telefon v lepicí liště → `phone-click`, `placement=sticky-bar`.
- [ ] Klik na e-mail v patičce → `email-click`, `placement=footer`.
- [ ] Klik do pole Jméno → `form-start` (jen jednou i po kliknutí do dalších polí).
- [ ] Odeslání prázdného formuláře → `form-error` s `fields=…`, **bez** jména a e-mailu.
- [ ] Odeslání s testovacím e-mailem a textem „TEST – neodpovídat“ → `contact-form-submit`
      s `placement`, `package`, `landing`, `source`.
- [ ] Otevření s `?gclid=TEST` → u následné poptávky `source=google-ads`, `landing=/…`.
- [ ] `/en` → poptávka má vyplněný `placement`.
- [ ] Umami → Performance ukazuje měření (po `data-performance="true"`).
- [ ] Zablokovaný skript Umami (uBlock) → web, odkazy i formulář fungují, v konzoli žádná chyba.

**UX změny z plánu** (AUDIT-A-PLAN, P2/P3):

- [ ] Cookie lišta na mobilu nepřekrývá formulář (fokus v poli → lišta sbalená).
- [ ] Lepicí lišta „Ověřit termín“ skočí na formulář na stejné stránce.
- [ ] Tlačítko u balíčku na ceníku otevře formulář na ceníku s předvybraným balíčkem.
- [ ] Balíčky v rozbalovacím seznamu mají srozumitelný název a cenu.
- [ ] Formulář lze odeslat se 3 poli (jméno, e-mail, datum) – pokud se souhlas mění na informaci.
- [ ] Ceník: na mobilu je v prvním zobrazení přehled 4 cen.
- [ ] `/svatebni-fotograf`: cena v úvodu.
- [ ] Lighthouse mobil: LCP ≤ 2,5 s, CLS ≤ 0,1 na `/`, `/cenik`, `/fotograf-na-svatbu`.

## 6. Po nasazení do produkce

1. V Umami založit cíle `phone-click`, `email-click`, `form-start` a trychtýř
   „Začátek vyplňování → poptávka“ (`form-start` → `contact-form-submit`) –
   příkazy jsou připravené v [UMAMI-KONFIGURACE.md](UMAMI-KONFIGURACE.md#5-po-nasazení-měření-na-webu).
2. Do Umami přidat poznámku s datem nasazení.
3. Spustit `scripts/verify-umami.mjs`.
