import "dotenv/config";

import { count } from "drizzle-orm";

import { db } from "./client";
import { cards, features, speciesFamilies } from "./schema";

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "-");

type FeatureSeed = {
  slug: string;
  name: string;
  kind: "keyword" | "trait" | "both";
  group?: "diet" | "thermoregulation";
  behaviorText: string | null;
  valueSupported: boolean;
  aliases: string[];
};

const keyword = (
  name: string,
  behaviorText: string,
  extra: Partial<FeatureSeed> = {},
): FeatureSeed => ({
  slug: slugify(name),
  name,
  kind: "keyword",
  group: undefined,
  behaviorText,
  valueSupported: false,
  aliases: [],
  ...extra,
});

const trait = (
  name: string,
  extra: Partial<FeatureSeed> = {},
): FeatureSeed => ({
  slug: slugify(name),
  name,
  kind: "trait",
  group: undefined,
  behaviorText: null,
  valueSupported: false,
  aliases: [],
  ...extra,
});

/**
 * Feature catalog from Official Dino TCG rules §21 + traits (kind "trait").
 * Note: Double Strike's official text contains a duplicated Stampede sentence;
 * the seam is cleaned here per CONTEXT.md open questions.
 */
const featureCatalog: FeatureSeed[] = [
  keyword("Apex", "This dinosaur cannot be blocked by dinosaurs with a lower Size."),
  keyword(
    "Aquatic Ambush",
    "If this dinosaur migrates from Wetlands into another biome, its first attack gains Puncture.",
  ),
  keyword(
    "Bone Collector",
    "This dinosaur gets +1 DEF for every 2 cards currently in your Tarpits, up to +5 DEF.",
  ),
  keyword(
    "Camo",
    "This dinosaur cannot be targeted by enemy Instants or Adaptations until it attacks or blocks for the first time. Once it attacks or blocks, it permanently loses Camo.",
  ),
  keyword(
    "Corrosive Spit",
    "When this dinosaur attacks or is attacked, destroy all Adaptations attached to the opposing dinosaur before damage is calculated.",
  ),
  keyword("Crush", "Damages an enemy dinosaur's DEF within the current turn when attacking."),
  keyword(
    "Death Throes",
    "When this dinosaur is sent to the Tarpits by an attack, it deals damage equal to its base ATK to the attacker.",
  ),
  keyword("Decompose", "When this card is sent to the Tarpits, generate 1 Biomass for the current turn."),
  keyword("Devastate", "When this dinosaur attacks, you may destroy target Phenomenon."),
  keyword(
    "Double Biomass",
    "If this card is placed into the Biomass Row, place it face-up. It produces 2 Biomass when tapped.",
  ),
  keyword(
    "Double Strike",
    "This dinosaur deals its attack damage in two separate hits. Split its ATK as evenly as possible. If the ATK is odd, the first hit rounds up and the second hit rounds down. If the first hit defeats the blocker and this dinosaur also has Stampede, the second hit can continue to the defending player.",
  ),
  keyword(
    "Ectotherm",
    "This dinosaur cannot attack in cold biomes. While in a hot biome, it gets +2 ATK.",
    { kind: "both", group: "thermoregulation", aliases: ["Cold Blooded"] },
  ),
  keyword(
    "Endotherm",
    "This dinosaur ignores negative weather conditions.",
    { kind: "both", group: "thermoregulation", aliases: ["Insulated"] },
  ),
  keyword(
    "Fearsome",
    "This dinosaur cannot be blocked unless two or more dinosaurs block it. Use the Multiple Blockers rules when this happens.",
  ),
  keyword("Feeder", "At the beginning of your first Main Phase, if this dinosaur is untapped, gain 1 Biomass."),
  keyword("Frenzied", "This dinosaur must attack every turn if able."),
  keyword(
    "Gorge",
    "When this dinosaur sends an enemy dinosaur to the Tarpits, heal this dinosaur for 2 HP.",
  ),
  keyword(
    "Grappler",
    "When this dinosaur attacks or blocks, you may tap an enemy dinosaur that is at least 2 Sizes smaller. That dinosaur cannot attack, block, or use active skills for the rest of the turn. Tapping a dinosaur already attacking or blocking does not remove it from combat unless an effect specifically says otherwise.",
  ),
  keyword("Haste", "This dinosaur can attack during the turn it enters the board."),
  keyword("Herd", "This dinosaur gets +1 DEF for each other dinosaur you control with Herd."),
  keyword(
    "Hunter",
    "When this dinosaur attacks, its controller may choose an eligible opposing dinosaur in the same biome to block it.",
  ),
  keyword("Immune", "This dinosaur is immune to Poison."),
  keyword(
    "Intimidate",
    "When this dinosaur enters the board, target enemy dinosaur with a lower Size cannot block this turn.",
  ),
  keyword("Keen Eyes", "This dinosaur can target dinosaurs with Camo."),
  keyword("Nesting", "During your Upkeep, create one Hatchling token."),
  keyword(
    "Pack Animal",
    "This dinosaur gets +1 ATK for each other non-token dinosaur you control with Pack Animal that shares its Species.",
  ),
  keyword(
    "Poisonous",
    "This dinosaur gives the listed number of Poison Counters to attacking Omnivore or Carnivore dinosaurs as specified by the card.",
    { valueSupported: true },
  ),
  keyword("Prowler", "This card can be played at any time, including during an opponent's turn."),
  keyword("Puncture", "This dinosaur ignores the enemy dinosaur's DEF when dealing damage."),
  keyword("Reach", "This dinosaur can block Flying dinosaurs.", {
    aliases: ["Anti-Air"],
  }),
  keyword(
    "Regeneration",
    "If this dinosaur's HP would be reduced to 0, you may immediately pay 2 Biomass. If you do, remove all damage from it, tap it, and keep it on the board. Regeneration can only be used once per turn and does not remove the dinosaur from combat.",
  ),
  keyword("Scavenge", "Once per turn, you may exile a card from your Tarpits to heal this dinosaur to full HP."),
  keyword("Spiked", "When an opposing dinosaur attacks this dinosaur, the attacker takes 2 damage."),
  keyword(
    "Stampede",
    "If this dinosaur deals more combat damage to a blocker than is needed to reduce that blocker to 0 HP, deal the excess damage to the defending player.",
  ),
  keyword(
    "Swallow Whole",
    "When this dinosaur enters the board, send target enemy dinosaur with Size 2 or less directly to the Tarpits.",
  ),
  keyword(
    "Symbiosis",
    "When this dinosaur enters the board, choose a dinosaur with Size 3 or greater. Heal that dinosaur for 3 HP immediately. During each of your future Upkeep Phases, heal that dinosaur for 3 HP.",
  ),
  keyword(
    "Territorial",
    "This dinosaur gets +2 ATK and +1 DEF while it is the only dinosaur in its current biome.",
  ),
  keyword(
    "Thick Hide",
    "Prevent effects that trigger specifically because this dinosaur was dealt combat damage.",
  ),
  keyword(
    "Unearthed",
    "This card can be played directly from the Tarpits. Its Biomass Cost is increased by 2 when played this way.",
  ),
  keyword(
    "Venomous",
    "This card places the listed number of Poison Counters on target dinosaurs as specified by the card.",
    { valueSupported: true },
  ),
  trait("Carnivore", { group: "diet" }),
  trait("Herbivore", { group: "diet" }),
  trait("Omnivore", { group: "diet" }),
  trait("Flying"),
  trait("Aquatic"),
  trait("Amphibious", {
    behaviorText:
      "Ignores the Wetlands Aquatic blocking restriction and may attack or block Aquatic dinosaurs normally.",
  }),
];

const FAMILIES = [
  "Tyrannosaurid",
  "Spinosaurid",
  "Ornithomimid",
  "Therizinosaurid",
  "Abelisaurid",
  "Iguanodontid",
  "Stegosorid",
  "Ankylosaurid",
  "Sauropoda",
  "Ceratopsid",
  "Dromeasaur",
  "Pachycephasaurid",
  "Hadrosaurid",
  "Pterosaur",
  "Mosasaur",
  "Plesiosaur",
  "Ichtyosaur",
  "Crocodilian",
];

type CardSeed = {
  slug: string;
  name: string;
  biomassCost: number;
  cardType: "instant" | "adaptation" | "phenomenon";
  rulesText: string;
};

const card = (
  name: string,
  biomassCost: number,
  cardType: CardSeed["cardType"],
  rulesText: string,
): CardSeed => ({
  slug: slugify(name),
  name,
  biomassCost,
  cardType,
  rulesText,
});

/** Official card pool from Official Dino TCG rules §24. Seeded as playtest. */
const cardPool: CardSeed[] = [
  // Instants (§24.1)
  card("Thick Skull", 1, "instant", "Nullify all negative stat changes applied to target dinosaur this turn."),
  card(
    "Evasive Maneuver",
    1,
    "instant",
    "If target dinosaur is targeted by an Instant or Adaptation, move it to an adjacent biome.",
  ),
  card(
    "Apex Roar",
    2,
    "instant",
    "Target Carnivore may absorb the effect of an enemy Instant instead of the original target.",
  ),
  card("Crushing Weight", 3, "instant", "Target dinosaur adds its Size to its ATK for this Combat Phase."),
  card(
    "Adrenaline Surge",
    3,
    "instant",
    "Untap target dinosaur. It gains Haste and Frenzied until the end of the turn.",
  ),
  card(
    "Cornered Beast",
    1,
    "instant",
    "If target dinosaur has 2 or fewer HP remaining, it gains Puncture and Double Strike until the end of the turn.",
  ),
  card(
    "Herding Call",
    2,
    "instant",
    "Target Herbivore gets +2 DEF. If you control another dinosaur of the same Species, it gets +4 DEF instead.",
  ),
  card(
    "Ambush",
    1,
    "instant",
    "Play only if you have a dinosaur in Jungle/Plains or Wetlands. Target enemy dinosaur attacking that biome loses Apex and Camo until the end of the turn.",
  ),
  card("Shatter Armor", 2, "instant", "Target dinosaur loses all DEF until the end of the turn."),
  card(
    "Flash Flood",
    4,
    "instant",
    "Tap all grounded dinosaurs in one targeted Wetlands or adjacent biome.",
  ),
  card(
    "Desperate Migration",
    2,
    "instant",
    "Move up to two of your dinosaurs to adjacent biomes without paying their normal Migration cost.",
  ),
  card(
    "Emergency Composting",
    1,
    "instant",
    "Exile a card from your hand or your Tarpits to immediately generate 2 Biomass for this turn.",
  ),
  card(
    "Toxic Spores",
    3,
    "instant",
    "All dinosaurs that attack this turn receive 1 Poison Counter at the end of the Combat Phase.",
  ),
  card(
    "Shedding",
    1,
    "instant",
    "Target dinosaur removes all Adaptations and Poison Counters attached to it.",
  ),
  card(
    "Tectonic Shift",
    3,
    "instant",
    "Destroy target Phenomenon. If you control a dinosaur with Size 8 or greater, draw a card.",
  ),
  card(
    "Overpopulation",
    4,
    "instant",
    "Destroy all Adaptations on the board. Players take 1 damage for each Adaptation destroyed this way.",
  ),
  card("Tar Pit Sinkhole", 5, "instant", "Send target tapped dinosaur directly to the Tarpits."),
  card(
    "Starvation",
    2,
    "instant",
    "Send target dinosaur to the Tarpits if its Biomass Cost is strictly greater than the number of cards in its controller's Biomass Row.",
  ),
  card(
    "Territorial Dispute",
    3,
    "instant",
    "Choose two target dinosaurs in the same biome, regardless of who controls them. They deal their ATK to each other simultaneously.",
  ),
  card(
    "Catastrophic Impact",
    2,
    "instant",
    "Send target dinosaur to the Tarpits. Its controller may search their deck for up to two cards, place them face-down into their Biomass Row, then shuffle.",
  ),
  card(
    "Scent on the Wind",
    1,
    "instant",
    "Look at the top 4 cards of your deck. You may reveal a Carnivore from among them and put it into your hand. Send the remaining cards to the Tarpits.",
  ),
  card(
    "Primal Instinct",
    3,
    "instant",
    "If you control a dinosaur, look at the top 3 cards of your deck. Put 1 into your hand, 1 face-down into your Biomass Row, and 1 into the Tarpits.",
  ),
  card("Marrow Extraction", 1, "instant", "Exile one card from your Tarpits to heal target dinosaur for 4 HP."),
  card(
    "Metabolic Overdrive",
    3,
    "instant",
    "Heal target dinosaur to full HP. That dinosaur cannot attack this turn.",
  ),
  card(
    "Consume the Weak",
    2,
    "instant",
    "Send one of your own dinosaurs to the Tarpits to heal another target dinosaur by an amount equal to the sacrificed dinosaur's maximum HP.",
  ),
  card("Feeding Frenzy", 1, "instant", "Target Carnivore gains Gorge until the end of the turn."),
  // Adaptations (§24.2)
  card("Alpha", 3, "adaptation", "Attached dinosaur gets +2 ATK and gains Apex."),
  card(
    "Symbiotic Parasite",
    2,
    "adaptation",
    "At the beginning of your Upkeep, the attached dinosaur takes 1 damage that ignores DEF. You draw a card.",
  ),
  card("Osteoderm Armor", 2, "adaptation", "Attached dinosaur gets +3 DEF and gains Thick Hide."),
  card("Feathered Coat", 1, "adaptation", "Attached dinosaur gains Endotherm / Insulated."),
  card("Venom Glands", 2, "adaptation", "Attached dinosaur gains Venomous."),
  card(
    "Rapid Cell Division",
    2,
    "adaptation",
    "At the beginning of your Upkeep, the attached dinosaur heals 2 HP.",
  ),
  // Phenomena (§24.3)
  card(
    "Ice Age",
    3,
    "phenomenon",
    "All non-Endotherm dinosaurs get -1 ATK. If you control a dinosaur in Frost, one Biomass card you tap produces +1 additional Biomass for this turn. Aquatic dinosaurs cannot attack or block.",
  ),
  card(
    "Heatwave",
    4,
    "phenomenon",
    "Dinosaurs outside Wetlands have -1 maximum HP. If this reduces a dinosaur's maximum HP below its current HP, reduce its current HP to the new maximum. A dinosaur reduced to 0 maximum HP is immediately sent to the Tarpits. Aquatic dinosaurs get -1 DEF while Heatwave is in play.",
  ),
  card(
    "Monsoon",
    3,
    "phenomenon",
    "Flying dinosaurs cannot attack. Aquatic dinosaurs are treated as though they occupy Wetlands for attacking and blocking purposes, regardless of their current biome.",
  ),
  card(
    "Lava Eruption",
    8,
    "phenomenon",
    "Destroy all dinosaurs in Scorched Earth. All other dinosaurs take 4 damage that ignores DEF.",
  ),
  card(
    "Overgrowth",
    4,
    "phenomenon",
    "If you control a dinosaur in Jungle/Plains, one Biomass card you tap each turn produces +1 additional Biomass.",
  ),
  card(
    "Meteor Shower",
    5,
    "phenomenon",
    "Send all dinosaurs with Size 8 or greater directly to the Tarpits.",
  ),
  card(
    "The Great Oasis",
    3,
    "phenomenon",
    "During each Upkeep Phase, all dinosaurs currently in Wetlands or Jungle/Plains heal 1 HP.",
  ),
];

async function main() {
  const featuresResult = await db.insert(features).values(featureCatalog).onConflictDoNothing();
  const familiesResult = await db
    .insert(speciesFamilies)
    .values(FAMILIES.map((name) => ({ name })))
    .onConflictDoNothing();
  const cardsResult = await db
    .insert(cards)
    .values(cardPool.map((c) => ({ ...c, status: "playtest" as const })))
    .onConflictDoNothing();

  const [[{ featuresCount }], [{ familiesCount }], [{ cardsCount }]] = await Promise.all([
    db.select({ featuresCount: count(features.slug) }).from(features),
    db.select({ familiesCount: count(speciesFamilies.name) }).from(speciesFamilies),
    db.select({ cardsCount: count(cards.slug) }).from(cards),
  ]);

  console.log(
    `Seeded: ${featuresResult.rowCount} features, ${familiesResult.rowCount} families, ${cardsResult.rowCount} cards`,
  );
  console.log(
    `Totals in DB: ${featuresCount} features, ${familiesCount} families, ${cardsCount} cards`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });