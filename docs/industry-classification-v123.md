# Public product taxonomy update — 2026-10-07

Reference inspected signed out through public network topic cards and their expanded value-chain company lists: https://aistockmap.com/ . Exact observed detail URLs, product segments and company symbols are stored in dist/client/taxonomy-reference.js. Business descriptions are authored independently.

## Scope

28 topic cards, 116 nonempty product segments, 267 unique officially listed/OTC identities, across semiconductor, networking, energy/water, healthcare, enterprise software, retail, finance, industrial/defense and transport. The existing 14-family navigation remains. Prior verified topics and the official broad categories remain for uncovered companies. This is an incremental verified taxonomy, not a claim that all 1,981 companies have fine product classification.

Four reference symbols absent from the current official listed/OTC directory (6987, 6793, 6882, 2644) are excluded. No inferred exchange suffix, fabricated prices, revenue shares or contracts are added. Reference topics with only a verified subset are named to match that subset (e.g. charging infrastructure rather than all storage; cell/regenerative rather than all innovative drugs).

## Interaction

Family → compact topic → double-click for product segments → company. All classification facts are bundled, available without sign-in or network data requests. Overlapping memberships do not duplicate global ranking entries. Fixed primary product-topic homes are selected deterministically at initial load; quotation refresh cannot rotate the home. Explicit sector context remains supported. 6944 is water, 3443 ASIC/IP, 3037 IC substrate. Topic/segment relations are rendered as classification, not customer or upstream contracts.

## Validation

Actual browser scripts execute in JSDOM at widths 390, 820 and 1440. Checks cover all 14 families; nonempty segments and identity deduplication; water's eight segments and 6944 membership; ASIC's three observed segments and source URL; ranking → industry → stock; selected out-of-page ranks; unchanged DOM/fold/viewport during individual background quote responses. Auth, quotation integrity, scoring, institutional and ranking seed checks also pass through npm run build.
