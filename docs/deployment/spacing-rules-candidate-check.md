# Candidate check interface and fixture evidence

`scripts/check-release-candidate.mjs` reads PiWebDeployer's version-1 check context from stdin. It requires stage `candidate`, a candidate base URL, frozen workspace, output directory, and reviewed `tools.CHROME_BIN`. It needs no credentials, database connection, browser package, or package installation. It drives the reviewed Chrome executable using Node's WebSocket support and the Chrome DevTools Protocol.

The runner makes only public GET requests to the application. It checks health, Oviraptor, Leedsichthys, Gallimimus, the card catalog, and deck builder on the actual supplied candidate URL. It checks expected fitted sizes, divider position, text bounds at desktop/mobile widths, retained flavor, exact official reference text against frozen source, and JavaScript exceptions. Expected body sizes are 24 for both long cards and 26 for Gallimimus. Changes to those reference cards may require an owner-reviewed check update.

Evidence in the supplied output directory contains check identifiers, phase, geometry results, and pass/fail status. It excludes credentials, cookies, and raw page contents. Nonzero exit means rejection. The runner never saves cards, logs in, uses an editor session, or reads deployment/database secrets.

## Simulated verification

Run `CHROME_BIN=/path/to/chrome node scripts/check-release-candidate.test.mjs`.

The local HTTP fixture uses actual rendered SVG artifacts and the source registry. It exercised the real runner with the stdin interface:

- Approved spacing and current definitions: accepted.
- Old fitted sizes: rejected.
- Stale Haste wording: rejected.
- All application requests were GETs; no database was connected.

These results prove the check can accept and reject its assertions. They do not prove that a built or deployed candidate passes. Only PiWebDeployer's execution against the actual candidate can provide that acceptance.
