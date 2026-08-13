# DinoTCG

The designer tool and public card database for a dinosaur-themed TCG: four shared biomes, persistent damage, and movement between biomes. The designer creates cards; the public browses the database and builds decklists. Networking and match play are out of scope for now.

Source of truth for game rules: `Official Dino TCG rules.md` (v0.1). `Dinosaur TCG(7).md` is the older working doc and contains a few contradictions (noted below).

## Language

### Cards

**Card**:
The minimal unit of content the designer creates and publishes: a name, a Biomass cost, a card type, and type-specific stats or text.
_Avoid_: unit, creature

**Dinosaur**:
A card type that is played into a biome and attacks/blocks. The only card type with HP, ATK, DEF, Size, and Species.
_Avoid_: creature

**Instant**:
A card type that can be played at any time during either player's turn, in response to other cards; effects resolve immediately.
_Avoid_: trick, interrupt

**Adaptation**:
A card type that attaches to a dinosaur and applies a conditional or permanent change to it.
_Avoid_: enchantment

**Phenomenon**:
A card type representing a global environmental effect; only one Phenomenon may be in play at a time.
_Avoid_: global enchantment

**Keyword**:
A named, reusable ability with canonical rules text (e.g. Haste, Stampede). Some keywords carry a numeric value (Venomous 3). Several have accepted aliases: Reach / Anti-Air, Ectotherm / Cold Blooded, Endotherm / Insulated. Adding a new keyword is an in-app operation, never a code change. Card rules text never restates a keyword's text — the card references the keyword.
_Avoid_: skill, ability

**Trait**:
A non-ability property of a dinosaur that other cards reference. Includes diet (Carnivore, Herbivore, Omnivore) and ecology (Flying, Aquatic, Amphibious, Endotherm, Ectotherm).
_Avoid_: attribute

**Feature catalog**:
The single self-service dictionary holding every keyword and trait. An entry has a name, optional canonical behavior text, its kind (trait, keyword, or both), an optional exclusivity group (e.g. diet), aliases, and value support (Venomous 3). "Keyword" and "trait" are facets of the same catalog; Amphibious is a trait, Endotherm and Ectotherm are both. Adding any feature is an in-app operation, never a code change.
_Avoid_: skills list, keyword table

**Species**:
The dinosaur subject of a card, e.g. Tyrannosaurus rex. Effects can reference species ("another dinosaur of the same Species").
_Avoid_: type

**Species Family**:
A taxonomic grouping (e.g. Tyrannosaurid). Currently has no inherent gameplay effect, but cards may reference it.

**Hatchling token**:
A token dinosaur created by Nesting: Size 1, 1 ATK, 0 DEF, 1 HP. Cannot be biomassed, resurrected, or exiled; leaves the game if killed or removed; does not count for Pack Animal or Bone Collector.
_Avoid_: token (alone)

**Card status**:
A card's lifecycle stage: draft → playtest → final. Only non-draft cards are visible on the public site. (Decided.)

**Card version**:
An immutable snapshot of a card's content. A version is captured when the card's status changes or when the designer explicitly saves one; the editor edits a mutable working copy. Decklists reference the card, not a version (Decided: version capture on status transition + manual).

**Card face**:
The rendered visual representation of a card, produced by a deterministic SVG template from card data. The designer edits data, never layout; each card type has one template. Cards reference art assets by link; image blobs live in storage outside the database (Decided: data-driven SVG renderer + art storage adapter — Pi-local disk by default, R2 via `ART_STORAGE=r2`, ADR 0004). Owned blobs are deleted on clear/replace; `POST /api/art/cleanup` sweeps orphans.

**Live preview**:
The editor's real-time rendering of the card's working copy. Has two views: 2D (flat face) and 3D (the same face split into parallax planes — art recedes, text pops — tiltable by dragging). (Decided: ADR 0003.)

**Finish**:
The visual treatment of a card face, chosen while previewing: Normal, Foil (rainbow), Gold foil (pure metallic gold), or Reverse holo (frame-clipped holo). Finishes are preview affordances only; not yet stored card attributes. (Decided: ADR 0003 + amendment.)

**Frame**:
The layout variant of a card face in the preview: Standard (type-colored gradient frame around a wide art window) or Full art (art bleeds edge-to-edge with dark text-backing strips). A preview affordance only; not yet a stored card attribute. (Decided: ADR 0003, amendment.)

**Crop window**:
The rectangle that IS a card's art output — exact WYSIWYG: the pixels inside it are precisely the pixels the card shows, nothing cropped off, nothing extra, at any source aspect. Its aspect follows the destination window per Frame (Standard 1.7, Full art ≈0.74), enforced in source-pixel space (a normalized-only enforcement would make odd-aspect uploads letterbox or off-cut on the card). The **Full frame** is the no-crop state. **Reframe** is the opposite-corner marquee gesture (threshold ~6px; Esc cancels); **trim** is the aspect-locked corner-handle resize; drag inside **moves** the window. A **zoom floor** silently caps the window at 4× magnification. (Decided: ADR 0005.)

**Holo layer**:
The material beneath the print that gives a foil card its character: it carries the etch and produces the sheen. It sits below the artwork and the frame, so the etch is only visible where the print is thin or absent — the art window stays clean, the frame and edges glint. (The reflective *sheen paint* itself is a flush laminate over the whole card, art included.) Reverse holo is the same flush laminate with a cooler ice-blue reflective palette.
_Avoid_: foil overlay, sheen layer

**Holo etch**:
The static micro-pattern embossed on the holo layer — dense diagonal stripes at low contrast. It is fixed to the card: it rotates with the card and never moves on its own; only the sheen responds to angle.
_Avoid_: foil pattern (ambiguous), holo texture

**Holo sheen**:
The angle-dependent color response of the holo layer, as if a light is fixed in the scene while the card turns under it. The finish is **one transparent reflective sheet covering the whole card face** — a single static gradient rect (full-bleed color stops) in a `<g>` masked by the frame silhouette (`frame-finish-mask`, `6,6,W-12,H-12,rx=28`, user-space units) — so the reflection always sits flush on the card: one piece, no art-window hole (the sheet covers art and frame alike), and nothing ever renders outside the silhouette. The glint is **world-anchored but surface-capped**: tilting the card slides the glint pattern mirror-style via the gradient's `gradientTransform` (`translate(band) rotate(115)`, `band = rot·1.6·(750/boxW)`, ~4px·deg⁻¹ screen) — the pattern moves like a fixed light's reflection, the sheet itself never moves; coverage is structural because the rect never translates (a translated rect once exposed a bare strip at the far edge mid-card at tilt, reading as the foil trapped under a window). Tilt also maps `alpha` from a rest-visible floor (flares as the card turns). Holo/art parallax is a subtle paint-level illusion (±14px max). No DOM overlays exist.
_Avoid_: foil sweep, holo animation, any finish geometry that is not the frame rect, any transform on the finish rect itself, any paint not masked to the frame silhouette, any tilt-driven translation of finish paint beyond the card's own motion

**Dead-front**:
Viewing a card straight on at zero rotation. Real foil is nearly invisible here; our preview keeps a rest-visible reflection (alpha floor 0.35–0.6) concentrated by the gradient's edge tails so the finish is identifiable flat-on, with the full sheen appearing as the card tilts.

### Board

**Biome**:
One of four shared board zones: Frost, Wetlands, Jungle/Plains, Scorched Earth. Arranged linearly; migration moves a dinosaur to an adjacent biome. Frost is cold; Scorched Earth is hot.
_Avoid_: zone, field

**Biomass**:
The resource spent to play cards and pay abilities. Produced by tapping cards in the Biomass Row. Unspent Biomass disappears at end of turn.
_Avoid_: mana

**Biomass Row**:
A player's row of face-down cards, each of which taps to produce 1 Biomass. A card in the Biomass Row is not considered its original card type unless an effect says otherwise.
_Avoid_: land, mana pool

**Tarpits**:
The discard zone. Dinosaurs at 0 HP or less are sent there; discarded cards go there; effects can play cards from or reference it.
_Avoid_: graveyard

**Tap / Untap**:
To tap a card is to tip it sideways to mark use (attack, block, produce Biomass); untapped cards are usable. Cards untap during the Untap Phase.
_Avoid_: exhaust, ready

### Roles and community

**Designer**:
The sole editor of the card database. Only the designer creates or changes cards.

**Visitor**:
A member of the public: browses card data and builds decklists, without an account.
_Avoid_: player, user

**Decklist**:
A shareable, validated 60-card selection of cards built by a Visitor, persisted anonymously in the browser and reconstructible from a link. Distinct from the deck a player shuffles up to play a game.
_Avoid_: deck (when meaning the artifact)

**Copy limit**:
A decklist may contain at most 4 copies of any card. A decklist is exactly 60 cards; there is no sideboard. (Decided: 4-of.)

**Full backup**:
The single JSON file containing every piece of designer content — cards (with art links, crop windows, card colors, and timestamps), dinosaur stats, card features, the feature catalog, species and species families, and card version history (always with full version payloads). Art image blobs are never included, only their links. Exported on demand and imported by merge.
_Avoid_: dump, snapshot (as synonyms for the file)

**Checkpoint**:
A server-side snapshot of the whole database content, written by the app itself — automatically after a burst of designer edits (once ten minutes of inactivity pass) or on demand via the Save checkpoint button, which is disabled when nothing changed. Stored in the backup store as a gzipped JSON file, identical in format to a full backup except that older card-version payloads are trimmed to metadata (the live database keeps the full history; checkpoints written before trimming was enabled keep it too). Kept forever by default, with retention tiers pruning after 90 days (daily → weekly → monthly).
_Avoid_: commit, autosave (ambiguous with card versions)

**Backup store**:
The local folder (`.data/backups` on the app's volume) where checkpoints live, behind a write/list/prune interface with a seam for a future remote mirror (R2 bucket or git). On the Pi it survives container rebuilds; it dies only with the disk, which the manual full backup export covers.

**CSV export**:
The human-facing flat spreadsheet of the card database — one row per card, features condensed into a single semicolon-joined column. Read-only for humans; never a restore format.
_Avoid_: backup (for the CSV)

**Backup import**:
Applying a full backup to the database as a merge: rows keyed by slug (cards, features) or name (species, families) are written only when the backup is newer (newest-wins); nothing is deleted, and a diff with a warning is shown before anything changes. The backup file is its own undo — a bad import is fixed by importing an older backup.
_Avoid_: restore (which implies wipe semantics)

## Open domain questions

- "Dinosaur TCG(7).md" Nesting entry says the Hatchling has Pack Animal, contradicting the official rules ("Do not count for Pack Animal"). Official rules win; needs a decision on which doc "Dinosaur TCG(7).md" becomes afterward.

## Deployment (Pi "landshark")

Self-hosted at home behind a Cloudflare Tunnel; Postgres and the app run in Docker, the tunnel runs natively on the host. The app never listens on the public interface (compose binds `127.0.0.1:3000`).

First deploy, on the Pi, from a checkout of the repo:

1. `cp deploy/.env.production.example .env` and fill values: a strong `POSTGRES_PASSWORD`, `AUTH_SECRET` (`openssl rand -base64 32`), and a `DESIGNER_PASSWORD` for the initial designer account.
2. `docker compose -f docker-compose.prod.yml up -d --build` — builds the image and starts Postgres + app.
3. The app's entrypoint (`deploy/entrypoint.sh`) runs `db:push` (schema, no-op when in sync), `db:seed` (idempotent) and, only when `DESIGNER_PASSWORD` is set, upserts the `designer` account (omit the variable on later deploys to keep the password). `CI=1` keeps `drizzle-kit push` non-interactive.
4. Health: `curl http://127.0.0.1:3000/api/health` → `{"ok":true}` (also the container HEALTHCHECK).

Art uploads are stored in the `artdata` volume at `/app/.data/art`; the database lives in `pgdata`. Both survive rebuilds/recreates. Dockerfiles build the image on the Pi itself (arm64) — no cross-arch step.

Exposure: a `cloudflared` tunnel on the host points a hostname at `http://localhost:3000`, e.g. `cloudflared tunnel run` with a config like:

```
tunnel: <tunnel-id>
credentials-file: /home/<user>/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: dinotcg.<your-domain>
    service: http://localhost:3000
  - service: http_status:404
```

Updates: `git pull && docker compose -f docker-compose.prod.yml up -d --build` (schema changes apply automatically via `db:push`).

Notes: the runtime image ships full node_modules (including dev deps) because the entrypoint runs `tsx`/`drizzle-kit` — a `standalone` output was tried and reverted for this reason; image size is the accepted tradeoff. The container runs as root; the tradeoff is accepted for a private homelab (volume permissions).