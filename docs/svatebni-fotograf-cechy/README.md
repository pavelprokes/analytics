# svatebni-fotograf-cechy.cz – audit, plán a měření

| Soubor | Pro koho | Obsah |
|---|---|---|
| [AUDIT-A-PLAN.md](AUDIT-A-PLAN.md) | Pavel | Ověřené závěry z dat, pohled 4 rolí, prioritizovaný plán změn |
| [TRACKING-SPEC.md](TRACKING-SPEC.md) | vývoj webu | Události Umami, zapojení modulu, testovací checklist pro preview |
| [UMAMI-KONFIGURACE.md](UMAMI-KONFIGURACE.md) | Pavel / analytika | Cíle, trychtýře, segmenty, kohorty, poznámky – s ID a výchozím stavem |
| [NOTES.md](NOTES.md) | kontrola | Rozhodnutí, předpoklady, opravené závěry, ověřovací průchody |
| [tracking/](tracking/) | vývoj webu | `umami-events.mjs` + jednotkové a E2E testy |
| [scripts/verify-umami.mjs](scripts/verify-umami.mjs) | kontrola | Ověří, že konfigurace Umami odpovídá dokumentaci (jen čte) |
| [umami-changes.log](umami-changes.log) | kontrola | Záznam všech změn provedených v Umami přes API |

Testy:

```bash
node --test docs/svatebni-fotograf-cechy/tracking/umami-events.test.mjs docs/svatebni-fotograf-cechy/scripts/verify-umami.test.mjs
node docs/svatebni-fotograf-cechy/tracking/umami-events.e2e.cjs
UMAMI_API_KEY=umami_… node docs/svatebni-fotograf-cechy/scripts/verify-umami.mjs
```
