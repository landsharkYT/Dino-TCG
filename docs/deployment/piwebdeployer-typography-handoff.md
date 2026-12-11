# PiWebDeployer handoff: deploy DinoTCG card typography

The first candidate was rejected for Oviraptor overflow in Chromium 149. That rendering issue is now fixed. Use the [Oviraptor retry handoff](oviraptor-typography-fix.md) together with the preservation requirements below.

Paste the prompt below into the PiWebDeployer agent session.

---

Deploy the latest approved DinoTCG application from `/home/vincenth/Documents/Projects/DinoTCG` to the existing live site at `https://landshark.tail92d8ae.ts.net/dino-tcg`.

The DinoTCG agent has implemented and locally verified the approved card typography. Cards request installed Times New Roman first and use locally bundled Tinos webfonts when it is unavailable. Tinos is loaded through `next/font/local`; no visitor requests to Google Fonts are required for this fallback. The navigation, editor controls, tables, card geometry, and frame colors retain their existing treatment. Regular and bold, plus real italic and bold italic files, are included. Card fitting and save validation share measurements that conservatively cover both fonts. The citations page includes Tinos and its SIL Open Font License.

The user approved both the Times New Roman card preview and the Tinos fallback preview. No paid font license or Microsoft font binary is needed for this deployment. Do not deploy `.data/font-previews/` or install Times New Roman on the Pi for this change.

Use the existing PiWebDeployer deployment procedure and secret configuration. The local source tree has substantial pre-existing uncommitted work and untracked application dependencies. Inspect the working tree and deploy an explicit snapshot of the intended current source; deploying Git HEAD alone may omit these changes. Do not reset, clean, or indiscriminately stage that working tree. Do not change unrelated DinoTCG behavior to make deployment pass. If an application defect requires source changes, return the failure to the DinoTCG agent with sanitized evidence.

Preserve the existing Pi database, designer accounts/password hashes, card catalog, artwork storage, backups, database connection settings, authentication secret, and shared PostgreSQL connection budget. This typography change needs no schema migration or data rewrite. Back up the existing Pi database and artwork using your established procedure before deploying. Do not copy the stale local catalog over the Pi database, import a backup, recreate volumes, reset accounts, run seed commands, or run `db:push` for this update. The repository's generic Docker entrypoint currently runs database push/seed; use the established PiWebDeployer launch path and verify it does not trigger those commands. Keep the currently agreed pool limits and account for candidate and production instances running simultaneously.

Application files for the typography change include:

- `src/app/layout.tsx`: local Tinos webfont loading and a CSS variable scoped for card use.
- `src/components/cards/card-face.tsx` and `src/lib/card-typography.ts`: the shared Times New Roman/Tinos stack and real font weights.
- `src/lib/card-font-metrics.json`: shared width measurements used by rendering and save validation.
- `public/fonts/tinos/`: all four WOFF2 styles, `OFL.txt`, and `SOURCE.md`. Include these assets in the deployment snapshot and build context.
- `src/app/citations/page.tsx`: font attribution and local license link.

Local verification completed:

- `pnpm build` passed. Existing Turbopack filesystem-tracing warnings in backup code remain.
- `pnpm test:editor`: 12 tests passed.
- TypeScript and targeted ESLint checks passed.
- Read-only audit of 48 local cards: no overflow under the combined Times/Tinos measurements. This does not establish that the Pi catalog has the same cards.
- The 16-card visual checks passed with the normal stack and with Tinos explicitly forced, covering long metadata, biomass 1/12/99 centering, palette tints, finishes, and full art.
- The local production build under `/dino-tcg` passed real-browser checks for card database, card detail, deck builder, bundled fallback selection, font asset URLs, and the license URL. All 48 local cards also passed rendered text-bound checks in both font modes.

Build and deploy a candidate using the configured `/dino-tcg` base path before promoting it. Confirm:

1. Existing accounts still log in and the production card catalog/artwork remain intact.
2. `/dino-tcg/cards`, `/dino-tcg/cards/gallimimus`, `/dino-tcg/builder`, and authenticated editor previews display the approved serif card typography. Use an existing card slug if Gallimimus is not present in the Pi catalog.
3. Long species/family names, dense rules, full art, and one/two-digit biomass costs fit without clipping. Test both available Times New Roman and forced Tinos fallback. Check the actual rendered font, not only computed CSS font-family.
4. Next's generated `/dino-tcg/_next/static/media/` font requests succeed, and `/dino-tcg/fonts/tinos/OFL.txt` is accessible. The four `/dino-tcg/fonts/tinos/Tinos-*.woff2` assets should also return font data rather than an HTML page.
5. Saving an existing card succeeds and repeated saves do not exhaust the database connection budget. Revert any deliberate test edit through the normal editor.
6. Navigation and editor controls retain their current sans-serif font, with no new browser/server errors.

If the candidate fails, keep the current deployment serving traffic and report sanitized logs and failing URLs. If rollback is needed after promotion, roll back the application release while retaining the existing database and artwork. Report the deployed snapshot/release identifier, checks performed, and rollback target. Never include passwords, secrets, session cookies, or complete connection strings in the response.
