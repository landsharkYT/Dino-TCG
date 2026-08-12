# DINOSAUR TCG — OFFICIAL RULEBOOK

## Version 0.1 — Core Rules

# 1\. OVERVIEW

Dinosaur TCG is a strategy card game built around dinosaurs, changing environments, persistent damage, and movement between biomes. Each player builds a 60-card deck and uses dinosaurs, Instants, Adaptations, and Phenomena to control the board and pressure the opposing player.

Each player starts with 40 health, draws a starting hand of 7 cards, and can hold up to 9 cards at the end of their turn.

# 2\. WHAT YOU NEED TO PLAY

Each player needs:  
• A 60-card deck.  
• A way to track player health.  
• A way to track damage, Poison Counters, Bleed, and other temporary effects.  
• A play area showing the four shared biomes.  
• Tokens if a card creates them.

The four biomes are arranged horizontally in this order:

**Frost — Wetlands — Jungle/Plains — Scorched Earth**

Frost is considered a cold biome. Scorched Earth is considered a hot biome.

There is no limit to how many dinosaurs can occupy a biome unless a card says otherwise. Each biome is a shared battlefield, so dinosaurs controlled by both players can occupy the same biome on their respective sides of the board.

# 3\. CARD INFORMATION

Dinosaur cards use the following core stats:

Biomass Cost — How much Biomass must be paid to play the card.  
HP — How much damage the dinosaur can take before it is sent to the Tarpits.  
ATK — The dinosaur’s attack power.  
DEF — The dinosaur’s defense.  
Size — A number from 1 to 10 representing the dinosaur’s overall size class.  
Species — The dinosaur’s species, used by certain skills and effects.

Some cards may also have traits such as Carnivore, Herbivore, Flying, Aquatic, Amphibious, Endotherm, Ectotherm, or a Species Family.

# 4\. GAME ZONES

Deck — Your face-down draw pile.  
Hand — Cards available for you to play.  
Player Area — Dinosaurs and other cards currently in play.  
Biomass Row — Cards used to generate Biomass.  
Tarpits — The discard area for destroyed, defeated, or otherwise discarded cards.  
Exile — Cards removed from normal play.

Cards in the Biomass Row are not considered dinosaurs, Instants, Adaptations, Phenomena, or any other original card type unless an effect specifically says otherwise.

# 5\. SETUP

1\. Each player begins with a 60-card deck and 40 health.  
2\. Randomly determine which player goes first.  
3\. Each player draws 7 cards.  
4\. Before the game begins, each player may take one Mulligan. To Mulligan, shuffle your opening hand into your deck, draw 7 new cards, then place one card from that hand on the bottom of your deck.  
5\. The player who goes first skips their first Draw Phase.

If a player must draw a card from an empty deck, that player loses the game.

# 6\. BIOMASS

Biomass is the main resource used to play cards and pay for abilities.

Once per turn during your Main Phase, you may place one card from your hand face-down into your Biomass Row.

A normal face-down Biomass card can be tapped to produce 1 Biomass. Biomass cards untap during your Untap Phase.

Some cards may produce additional Biomass or have special Biomass rules. Generated Biomass that is not spent disappears at the end of the current turn.

# 7\. TAPPING AND UNTAPPING

To tap a card, turn it sideways. Dinosaurs tap when they attack or block unless an effect says otherwise.

Cards that normally untap do so during the Untap Phase.

# 8\. TURN ORDER

Each turn follows this order:

1\. Untap Phase — Untap your cards that normally untap.  
2\. Upkeep Phase — Resolve effects that happen at the beginning of your Upkeep.  
3\. Draw Phase — Draw one card. The player who goes first skips this phase on their first turn.  
4\. Main Phase — Play cards, use legal abilities, place one card into your Biomass Row if you have not already done so this turn, and migrate dinosaurs.  
5\. Combat Phase — Choose attackers, declare blockers, play legal responses, and resolve combat damage.  
6\. End Turn — Resolve effects that happen at the end of the turn.  
7\. Cleanup — Resolve cleanup effects and reduce your hand to the maximum hand size of 9 if necessary.

# 9\. MIGRATION

To Migrate, pay 1 Biomass and move one of your dinosaurs to an adjacent biome.

Because the board is arranged Frost — Wetlands — Jungle/Plains — Scorched Earth, a dinosaur in Wetlands can migrate to Frost or Jungle/Plains, but cannot move directly to Scorched Earth unless an effect says otherwise.

# 10\. PLAYING DINOSAURS

When you play a dinosaur, place it into a legal biome.

A dinosaur cannot attack during the same turn it enters the board unless it has Haste.

Aquatic dinosaurs have additional placement rules described in the Aquatic Rules section.

# 11\. COMBAT

During your Combat Phase, choose which untapped dinosaurs you control will attack. Tap each attacking dinosaur.

The defending player then chooses eligible untapped dinosaurs to block those attackers. A blocking dinosaur also taps.

If an attacker is not blocked, its combat damage is dealt to the defending player.

If an attacker is blocked, the attacker and blocker deal combat damage to each other simultaneously.

DEF reduces incoming combat damage:

**Damage \= max(0, ATK − DEF)**

Example: A dinosaur with 7 ATK attacks a dinosaur with 3 DEF and 5 HP. The defender takes 4 damage and survives with 1 HP.

Damage to HP is persistent. It does not disappear at the end of the turn unless the dinosaur is healed. A dinosaur cannot be healed above its maximum HP.

If a dinosaur reaches 0 HP or less, it is immediately sent to the Tarpits.

# 12\. MULTIPLE BLOCKERS

Some effects can cause one attacker to be blocked by multiple dinosaurs.

When multiple dinosaurs block one attacker:  
1\. The attacking player chooses the order of the blockers.  
2\. The attacker assigns its ATK among those blockers in that order.  
3\. Each portion of assigned ATK is treated as a separate damage calculation against that blocker’s DEF.  
4\. Each blocker independently deals its ATK back to the attacker.

If the attacker has Stampede, it must assign enough damage to reduce each blocker to 0 HP after accounting for DEF before excess damage can be dealt to the defending player.

# 13\. FLYING

A normal terrestrial dinosaur cannot block a Flying dinosaur.

Flying dinosaurs can block other Flying dinosaurs.

A dinosaur with Reach / Anti-Air can block Flying dinosaurs.

# 14\. AQUATIC RULES

Aquatic dinosaurs can only be played into Wetlands unless an effect specifically says otherwise.

While an Aquatic dinosaur is in Wetlands:  
• Land dinosaurs cannot block it.  
• Flying dinosaurs cannot block it.  
• Aquatic dinosaurs can block other Aquatic dinosaurs.  
• Amphibious ignores the Wetlands Aquatic blocking restriction.

Aquatic dinosaurs may migrate out of Wetlands.

Outside Wetlands, an Aquatic dinosaur is treated as terrestrial for blocking purposes, but it still keeps the Aquatic trait.

# 15\. AMPHIBIOUS

Amphibious is a trait, not a separate movement type.

A dinosaur with Amphibious ignores the Wetlands Aquatic blocking restriction and may attack or block Aquatic dinosaurs normally.

# 16\. POISON AND BLEED

## Poison

Some abilities place Poison Counters on dinosaurs. A dinosaur with 3 or more Poison Counters is immediately sent to the Tarpits. Poison Counters do not damage players.

## Bleed

A dinosaur with Bleed takes 1 damage at the beginning of its controller’s Upkeep.

# 17\. INSTANTS, RESPONSES, AND TIMING

Instants can include combat tricks and environmental interrupts.

When a player plays an Instant or activates an ability, the opponent receives an opportunity to respond. Players continue alternating responses until both players pass. Effects then resolve in reverse order, beginning with the most recently played effect.

The current rules do not use direct counterspells. Redirection and other effects that change the result of an action can still be used.

# 18\. ADAPTATIONS

Adaptations represent mutations and other conditional or permanent changes attached to a dinosaur.

# 19\. PHENOMENA

Phenomena are global environmental effects that can alter the board.

Only one global Phenomenon can be in play at a time. When a new global Phenomenon is played, the previous Phenomenon is sent to the Tarpits.

Phenomena can modify stats, weather, Biomass generation, movement, or special combat rules.

# 20\. TOKENS

A Hatchling token created by Nesting is a Size 1 dinosaur with 1 ATK, 0 DEF, and 1 HP.

Hatchling tokens:  
• Cannot be placed into the Biomass Row.  
• Cannot be resurrected.  
• Leave the game entirely if killed or removed.  
• Cannot be exiled.  
• Do not count for Pack Animal.  
• Do not count for Bone Collector.

# 21\. KEYWORDS

Apex — This dinosaur cannot be blocked by dinosaurs with a lower Size.

Aquatic Ambush — If this dinosaur migrates from Wetlands into another biome, its first attack gains Puncture.

Bone Collector — This dinosaur gets \+1 DEF for every 2 cards currently in your Tarpits, up to \+5 DEF.

Camo — This dinosaur cannot be targeted by enemy Instants or Adaptations until it attacks or blocks for the first time. Once it attacks or blocks, it permanently loses Camo.

Corrosive Spit — When this dinosaur attacks or is attacked, destroy all Adaptations attached to the opposing dinosaur before damage is calculated.

Crush — Damages an enemy dinosaur’s DEF within the current turn when attacking.

Death Throes — When this dinosaur is sent to the Tarpits by an attack, it deals damage equal to its base ATK to the attacker.

Decompose — When this card is sent to the Tarpits, generate 1 Biomass for the current turn.

Devastate — When this dinosaur attacks, you may destroy target Phenomenon.

Double Biomass — If this card is placed into the Biomass Row, place it face-up. It produces 2 Biomass when tapped.

Double Strike — This dinosaur deals its attack damage in two separate hits. Split its ATK as evenly as possible. If the ATK is odd, the first hit rounds up and the second hit rounds down. If the first hit defeats the blocker and this dinosaur also has Stampede, the second hit can continue to the defending player.

Ectotherm / Cold Blooded — This dinosaur cannot attack in cold biomes. While in a hot biome, it gets \+2 ATK.

Endotherm / Insulated — This dinosaur ignores negative weather conditions.

Fearsome — This dinosaur cannot be blocked unless two or more dinosaurs block it. Use the Multiple Blockers rules when this happens.

Feeder — At the beginning of your first Main Phase, if this dinosaur is untapped, gain 1 Biomass.

Frenzied — This dinosaur must attack every turn if able.

Gorge — When this dinosaur sends an enemy dinosaur to the Tarpits, heal this dinosaur for 2 HP.

Grappler — When this dinosaur attacks or blocks, you may tap an enemy dinosaur that is at least 2 Sizes smaller. That dinosaur cannot attack, block, or use active skills for the rest of the turn. Tapping a dinosaur already attacking or blocking does not remove it from combat unless an effect specifically says otherwise.

Haste — This dinosaur can attack during the turn it enters the board.

Herd — This dinosaur gets \+1 DEF for each other dinosaur you control with Herd.

Hunter — When this dinosaur attacks, its controller may choose an eligible opposing dinosaur in the same biome to block it.

Immune — This dinosaur is immune to Poison.

Intimidate — When this dinosaur enters the board, target enemy dinosaur with a lower Size cannot block this turn.

Keen Eyes — This dinosaur can target dinosaurs with Camo.

Nesting — During your Upkeep, create one Hatchling token.

Pack Animal — This dinosaur gets \+1 ATK for each other non-token dinosaur you control with Pack Animal that shares its Species.

Poisonous — This dinosaur gives the listed number of Poison Counters to attacking Omnivore or Carnivore dinosaurs as specified by the card.

Prowler — This card can be played at any time, including during an opponent’s turn.

Puncture — This dinosaur ignores the enemy dinosaur’s DEF when dealing damage.

Reach / Anti-Air — This dinosaur can block Flying dinosaurs.

Regeneration — If this dinosaur’s HP would be reduced to 0, you may immediately pay 2 Biomass. If you do, remove all damage from it, tap it, and keep it on the board. Regeneration can only be used once per turn and does not remove the dinosaur from combat.

Scavenge — Once per turn, you may exile a card from your Tarpits to heal this dinosaur to full HP.

Spiked — When an opposing dinosaur attacks this dinosaur, the attacker takes 2 damage.

Stampede — If this dinosaur deals more combat damage to a blocker than is needed to reduce that blocker to 0 HP, deal the excess damage to the defending player.

Swallow Whole — When this dinosaur enters the board, send target enemy dinosaur with Size 2 or less directly to the Tarpits.

Symbiosis — When this dinosaur enters the board, choose a dinosaur with Size 3 or greater. Heal that dinosaur for 3 HP immediately. During each of your future Upkeep Phases, heal that dinosaur for 3 HP.

Territorial — This dinosaur gets \+2 ATK and \+1 DEF while it is the only dinosaur in its current biome.

Thick Hide — Prevent effects that trigger specifically because this dinosaur was dealt combat damage.

Unearthed — This card can be played directly from the Tarpits. Its Biomass Cost is increased by 2 when played this way.

Venomous — This card places the listed number of Poison Counters on target dinosaurs as specified by the card.

# 22\. SPECIES FAMILIES

Species Families currently have no automatic gameplay effect, but cards may reference them.

Current families:  
Tyrannosaurid  
Spinosaurid  
Ornithomimid  
Therizinosaurid  
Abelisaurid  
Iguanodontid  
Stegosorid  
Ankylosaurid  
Sauropoda  
Ceratopsid  
Dromeasaur  
Pachycephasaurid  
Hadrosaurid  
Pterosaur  
Mosasaur  
Plesiosaur  
Ichtyosaur  
Crocodilian

# 23\. QUICK REFERENCE

Deck Size: 60  
Starting Hand: 7  
Maximum Hand Size: 9  
Starting Health: 40  
Mulligan: One  
Biomass Placement: One card per turn during your Main Phase  
Normal Biomass Production: 1 per tapped Biomass card  
Migration Cost: 1 Biomass  
Poison Threshold: 3 Poison Counters  
Dinosaur Size Range: 1–10

Turn Order:  
**Untap → Upkeep → Draw → Main → Combat → End Turn → Cleanup**

Biome Order:  
**Frost → Wetlands → Jungle/Plains → Scorched Earth**

# 24\. CURRENT CARD POOL

The cards below are the current proposed non-dinosaur card pool. Card costs are shown in parentheses after the card name. These cards may change during balancing and playtesting.

## 24.1 INSTANTS

Thick Skull (1) — Nullify all negative stat changes applied to target dinosaur this turn.

Evasive Maneuver (1) — If target dinosaur is targeted by an Instant or Adaptation, move it to an adjacent biome.

Apex Roar (2) — Target Carnivore may absorb the effect of an enemy Instant instead of the original target.

Crushing Weight (3) — Target dinosaur adds its Size to its ATK for this Combat Phase.

Adrenaline Surge (3) — Untap target dinosaur. It gains Haste and Frenzied until the end of the turn.

Cornered Beast (1) — If target dinosaur has 2 or fewer HP remaining, it gains Puncture and Double Strike until the end of the turn.

Herding Call (2) — Target Herbivore gets \+2 DEF. If you control another dinosaur of the same Species, it gets \+4 DEF instead.

Ambush (1) — Play only if you have a dinosaur in Jungle/Plains or Wetlands. Target enemy dinosaur attacking that biome loses Apex and Camo until the end of the turn.

Shatter Armor (2) — Target dinosaur loses all DEF until the end of the turn.

Flash Flood (4) — Tap all grounded dinosaurs in one targeted Wetlands or adjacent biome.

Desperate Migration (2) — Move up to two of your dinosaurs to adjacent biomes without paying their normal Migration cost.

Emergency Composting (1) — Exile a card from your hand or your Tarpits to immediately generate 2 Biomass for this turn.

Toxic Spores (3) — All dinosaurs that attack this turn receive 1 Poison Counter at the end of the Combat Phase.

Shedding (1) — Target dinosaur removes all Adaptations and Poison Counters attached to it.

Tectonic Shift (3) — Destroy target Phenomenon. If you control a dinosaur with Size 8 or greater, draw a card.

Overpopulation (4) — Destroy all Adaptations on the board. Players take 1 damage for each Adaptation destroyed this way.

Tar Pit Sinkhole (5) — Send target tapped dinosaur directly to the Tarpits.

Starvation (2) — Send target dinosaur to the Tarpits if its Biomass Cost is strictly greater than the number of cards in its controller’s Biomass Row.

Territorial Dispute (3) — Choose two target dinosaurs in the same biome, regardless of who controls them. They deal their ATK to each other simultaneously.

Catastrophic Impact (2) — Send target dinosaur to the Tarpits. Its controller may search their deck for up to two cards, place them face-down into their Biomass Row, then shuffle.

Scent on the Wind (1) — Look at the top 4 cards of your deck. You may reveal a Carnivore from among them and put it into your hand. Send the remaining cards to the Tarpits.

Primal Instinct (3) — If you control a dinosaur, look at the top 3 cards of your deck. Put 1 into your hand, 1 face-down into your Biomass Row, and 1 into the Tarpits.

Marrow Extraction (1) — Exile one card from your Tarpits to heal target dinosaur for 4 HP.

Metabolic Overdrive (3) — Heal target dinosaur to full HP. That dinosaur cannot attack this turn.

Consume the Weak (2) — Send one of your own dinosaurs to the Tarpits to heal another target dinosaur by an amount equal to the sacrificed dinosaur’s maximum HP.

Feeding Frenzy (1) — Target Carnivore gains Gorge until the end of the turn.

## 24.2 ADAPTATIONS

Alpha (3) — Attached dinosaur gets \+2 ATK and gains Apex.

Symbiotic Parasite (2) — At the beginning of your Upkeep, the attached dinosaur takes 1 damage that ignores DEF. You draw a card.

Osteoderm Armor (2) — Attached dinosaur gets \+3 DEF and gains Thick Hide.

Feathered Coat (1) — Attached dinosaur gains Endotherm / Insulated.

Venom Glands (2) — Attached dinosaur gains Venomous.

Rapid Cell Division (2) — At the beginning of your Upkeep, the attached dinosaur heals 2 HP.

## 24.3 PHENOMENA

Only one global Phenomenon can be in play at a time. Playing a new Phenomenon sends the current Phenomenon to the Tarpits.

Ice Age (3) — All non-Endotherm dinosaurs get \-1 ATK. If you control a dinosaur in Frost, one Biomass card you tap produces \+1 additional Biomass for this turn. Aquatic dinosaurs cannot attack or block.

Heatwave (4) — Dinosaurs outside Wetlands have \-1 maximum HP. If this reduces a dinosaur’s maximum HP below its current HP, reduce its current HP to the new maximum. A dinosaur reduced to 0 maximum HP is immediately sent to the Tarpits. Aquatic dinosaurs get \-1 DEF while Heatwave is in play.

Monsoon (3) — Flying dinosaurs cannot attack. Aquatic dinosaurs are treated as though they occupy Wetlands for attacking and blocking purposes, regardless of their current biome.

Lava Eruption (8) — Destroy all dinosaurs in Scorched Earth. All other dinosaurs take 4 damage that ignores DEF.

Overgrowth (4) — If you control a dinosaur in Jungle/Plains, one Biomass card you tap each turn produces \+1 additional Biomass.

Meteor Shower (5) — Send all dinosaurs with Size 8 or greater directly to the Tarpits.

The Great Oasis (3) — During each Upkeep Phase, all dinosaurs currently in Wetlands or Jungle/Plains heal 1 HP.  
