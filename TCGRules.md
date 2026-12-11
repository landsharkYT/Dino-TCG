# DinoTCG rules

## Contents

1. [Setup and winning](#1-setup-and-winning)
2. [Cards and zones](#2-cards-and-zones)
3. [Biomes](#3-biomes)
4. [Biomass](#4-biomass)
5. [Turn sequence](#5-turn-sequence)
6. [Playing cards and resolving effects](#6-playing-cards-and-resolving-effects)
7. [Migration](#7-migration)
8. [Combat](#8-combat)
9. [HP, DEF and Poison](#9-hp-def-and-poison)
10. [Traits and keywords](#10-traits-and-keywords)
11. [Tribes](#11-tribes)
12. [Card design](#12-card-design)

## 1. Setup and winning

DinoTCG is a two-player card game. Each player starts with 40 health and no Biomass.

Build a deck of exactly 60 cards. Include up to four copies of each dinosaur card and one copy of each other card.

Randomly choose the first player. Each player draws seven cards. Once before play begins, each player may shuffle their opening hand into their deck, draw seven cards, then put one card from their hand on the bottom of their deck.

You lose if your health reaches 0 or less, or if you must draw from an empty deck. If both players lose simultaneously, the game is a draw.

## 2. Cards and zones

### 2.1 Card types

| Type | Function |
| --- | --- |
| Dinosaur | Enters a biome and can attack, block and use abilities. |
| Instant | Can be played during a response window on either player's turn. |
| Adaptation | Attaches to a dinosaur and changes its stats or abilities. |
| Phenomenon | Applies a global effect while in play. |

A dinosaur has a Biomass cost, HP, ATK, DEF, Size and Species. Its Tribe identifies its gameplay group.

### 2.2 Zones

Cards occupy a deck, hand, play area, Biomass Row, Tarpits or exile. The Tarpits hold discarded, destroyed and sacrificed cards. Cards enter the Tarpits face-up.

To sacrifice a dinosaur, send one you control to its owner's Tarpits. Hatchlings follow the exception in section 10.2.

### 2.3 Tapping

Turn a card sideways to tap it. Return it upright to untap it. A tapped card cannot pay another tap cost.

Dinosaurs enter play tapped unless an effect says otherwise. A dinosaur cannot attack during the turn it enters unless it has Haste. If it becomes untapped, it may use tap abilities that turn according to their normal timing.

### 2.4 Adaptations and Phenomena

Unless stated otherwise, an Adaptation targets a dinosaur you control and enters attached to it. A dinosaur may have any number of Adaptations. Their stat bonuses stack.

On an Adaptation, "you" and "your" refer to its controller. Repeated keywords follow section 10.1.

Only one Phenomenon may be in play. Playing a new Phenomenon sends the existing one to its owner's Tarpits.

### 2.5 Leaving and returning to play

When a dinosaur leaves play, clear its HP damage, armor damage, counters and temporary effects. Send its attached Adaptations to their owners' Tarpits.

A dinosaur returning to play is a new dinosaur. Previous once-per-turn ability uses reset. Unearthed's cost increase stays with the physical card throughout the game.

## 3. Biomes

The battlefield has four shared biomes in this order:

| Biome | Temperature | Neighbors |
| --- | --- | --- |
| Tundra | Cold | Wetlands |
| Wetlands | Neither hot nor cold | Tundra, Jungle/Plains |
| Jungle/Plains | Neither hot nor cold | Wetlands, Scorched Earth |
| Scorched Earth | Hot | Jungle/Plains |

Each biome can hold any number of dinosaurs from both players. Dinosaurs occupy their controller's side of that biome.

When playing a dinosaur, choose its biome. Aquatic dinosaurs must enter Wetlands unless an effect permits another biome. Other dinosaurs may enter any biome, including Wetlands.

Wetlands represent rivers, marshes, estuaries and coastal waters. Aquatic dinosaurs may migrate out of Wetlands.

Unless stated otherwise, dinosaur abilities affect and target only dinosaurs in their source's biome. Counting abilities use their stated range. Instants, Adaptations and Phenomena use their own targeting restrictions.

If an ability's source leaves play before it resolves, use the source's last biome and relevant characteristics to check its effect and targets.

## 4. Biomass

### 4.1 Composting

Once during your Main Phase, while no effects are pending, you may place a card from your hand face-down in your Biomass Row. This is your normal Biomass placement for the turn.

Cards added to the Biomass Row by effects do not use that placement. Cards enter the row untapped unless stated otherwise.

Cards in the Biomass Row have no ordinary card type or abilities unless an effect says otherwise. Double Biomass is an exception.

### 4.2 Paying costs

Each face-down Biomass card produces 1 Biomass when tapped. Whenever you pay a Biomass cost, you may tap untapped cards in your Biomass Row to generate Biomass. This generation is immediate and cannot be responded to.

Spend Biomass to pay card and ability costs. Unspent Biomass disappears at the end of the current turn.

## 5. Turn sequence

Each turn has one Main Phase and one Combat Phase.

| Phase | Procedure |
| --- | --- |
| Untap | Untap all tapped cards you control unless an effect prevents it. |
| Upkeep | Resolve abilities that trigger at the beginning of your Upkeep. |
| Draw | Draw one card. The first player skips the Draw Phase of their first turn. |
| Main | Play cards, use permitted abilities, compost and migrate. |
| Combat | Declare attackers and blockers, then deal combat damage. |
| End | Resolve end-of-turn triggers. |
| Cleanup | Discard to nine cards, then end effects that last until end of turn. |

HP damage and armor damage persist through Cleanup. There is no Main Phase after Combat. Combat occurs even if no dinosaurs attack.

## 6. Playing cards and resolving effects

### 6.1 Timing

Unless stated otherwise, play dinosaurs, Adaptations and Phenomena during your Main Phase while no effects are pending.

Play Instants during response windows on either player's turn. A dinosaur's activated abilities normally require its controller's Main Phase and no pending effects. Haste or Prowler permits its controller to activate those abilities whenever they could play an Instant. Other restrictions still apply.

Card text overrides a general rule when it explicitly provides an exception. Permission to perform one action does not bypass unrelated restrictions. Haste, for example, does not override a cold-biome attack restriction.

### 6.2 Targets, choices and responses

Announce targets and modes when playing a card or activating an ability. Announce a triggered ability's targets and modes when it becomes pending. Make other choices during resolution unless stated otherwise.

When a player plays an Instant or activates an ability, the opponent may respond. Players alternate responses until both pass. Resolve the most recently added effect first. After each effect resolves, players may respond again. An effect already resolving cannot be interrupted.

Recheck targets when an effect resolves. If all targets are illegal, the effect does nothing and its card goes to the Tarpits. If some targets remain legal, resolve as much as possible for those targets. Paid costs are not refunded unless an effect says otherwise.

### 6.3 Triggered abilities

Add triggered abilities to the pending effects before players receive a response window. For simultaneous triggers, the active player adds their abilities in an order they choose, then the defending player does the same. Resolve them in reverse order.

A triggered ability remains pending if its source leaves play, including when damage kills its source.

Resolve attack-declaration triggers before declaring blockers. Resolve block-declaration triggers before combat damage. Double Strike has a separate between-hit procedure in section 8.4.

## 7. Migration

During your Main Phase, while no effects are pending, you may pay 1 Biomass to migrate a dinosaur you control to an adjacent biome. Each dinosaur may migrate normally once during your turn. Migration does not tap it.

Movement granted by an ability or effect does not use the normal migration limit. Follow that effect's destinations, timing and costs.

If an attacker or blocker changes biomes, remove it from combat. It deals and receives no further combat damage that combat. Its former attacker remains blocked if it was a blocker. Stampede can still allow damage to the defending player.

## 8. Combat

### 8.1 Combat sequence

Attacking is optional unless an effect requires it. Dinosaurs attack the opposing player. The defender chooses which dinosaurs block them.

1. Declare all attackers and tap them. Each must be untapped and legally able to attack. Make Hunter choices in an order chosen by the attacking player.
2. Add attack-declaration triggers to the pending effects. Players may respond. Resolve pending effects before continuing.
3. Declare all blockers and tap them. Each must be untapped, occupy its attacker's biome and satisfy blocking restrictions. Each blocker may block only one attacker. Each attacker has at most one blocker unless Fearsome permits more.
4. Add block-declaration triggers to the pending effects. Players may respond. Resolve pending effects before continuing.
5. Deal combat damage simultaneously between attackers and their blockers. Unblocked attackers deal their ATK to the defending player.

A dinosaur may block across biomes only if an effect explicitly permits it. Such a block does not move the blocker.

Once blocked, an attacker remains blocked even if its blockers leave play or combat. Without Stampede, it deals no damage to the defending player.

### 8.2 Blocking restrictions

Flying attackers can be blocked by Flying dinosaurs or dinosaurs with Reach. Reach does not permit blocking across biomes.

In Wetlands, Aquatic dinosaurs can block and be blocked by other Aquatic dinosaurs. Aquatic and non-Aquatic dinosaurs cannot block each other unless Amphibious overrides that restriction. Outside Wetlands, the Aquatic blocking restriction does not apply.

The table shows ordinary blocking in Wetlands. Apply any additional traits and restrictions to both dinosaurs.

| Attacker | Grounded non-Aquatic blocker | Flying non-Aquatic blocker | Aquatic blocker | Grounded non-Aquatic blocker with Reach |
| --- | --- | --- | --- | --- |
| Grounded non-Aquatic | Yes | Yes | No | Yes |
| Flying non-Aquatic | No | Yes | No | Yes |
| Aquatic, without Flying | No | No | Yes | No |

Amphibious removes Aquatic restrictions when determining whether its dinosaur can block or be blocked. It does not remove Flying, Apex, Fearsome or other restrictions. Reach removes the Flying restriction only.

### 8.3 Damage and multiple blockers

Against a dinosaur, combat damage equals the assigned ATK minus its current DEF, to a minimum of 0. Puncture ignores DEF.

When multiple dinosaurs block an attacker, the attacking player orders them. Assign enough ATK to defeat each blocker after DEF before assigning ATK to the next. Calculate damage separately for each blocker. Each blocker deals its own combat damage to the attacker simultaneously.

Stampede permits remaining ATK to damage the defending player after enough is assigned to defeat every blocker. If a blocked Stampede attacker has no blockers remaining when combat damage is dealt, it deals its full ATK to the defending player.

### 8.4 Double Strike

For ordinary Double Strike, assign ATK among blockers first. Calculate damage against each blocker's DEF once, then split each result into two hits. Round the first hit up and the second down. Lock these assignments before the first hit.

A dinosaur without Double Strike deals its normal combat damage simultaneously with the first hit. If both combatants have Double Strike, resolve their first hits simultaneously, followed by surviving dinosaurs' second hits. Each deals only its two calculated hits.

After the first hit, process deaths and resolve abilities triggered by that hit or its resulting events, including further triggered abilities. Players cannot respond during this interval. Surviving dinosaurs then deal their second hits. Each hit that reduces HP counts separately for damage-triggered abilities.

Double Strike does not grant a second hit after its dinosaur leaves play.

### 8.5 Double Strike with Stampede

For a dinosaur with both keywords, replace the ordinary Double Strike calculation. Split its ATK into two hits, rounding the first up and the second down.

Calculate each hit separately against current DEF and remaining HP. Keep the original blocker order, but assign each hit's ATK among the blockers still in combat. Assign enough to defeat each blocker before assigning any to the defending player. If none remain, the hit's full ATK goes to that player.

The second hit may have new assignments. Use the between-hit procedure in section 8.4.

### 8.6 Combat damage from effects

An effect may deal combat damage without declaring attackers or blockers. Such damage applies DEF, Puncture and damage-triggered abilities. It does not invoke Double Strike, Stampede or attack/block declaration triggers unless the effect explicitly says so.

## 9. HP, DEF and Poison

### 9.1 HP

Damage reduces current HP and persists until healed. Healing cannot raise current HP above maximum HP. A dinosaur at 0 HP or less goes to the Tarpits immediately, unless Regeneration saves it.

An effect granting +X HP increases both current and maximum HP by X. When it ends, reduce maximum HP by X. Reduce current HP only if it exceeds the new maximum. A dinosaur whose maximum HP is 0 or less goes to the Tarpits.

### 9.2 DEF and armor damage

Maximum DEF is printed DEF plus current bonuses and penalties, to a minimum of 0. Current DEF is maximum DEF minus accumulated armor damage, to a minimum of 0.

DEF reduces combat damage only unless an effect says otherwise. Ordinary HP damage does not consume DEF. Armor damage reduces current DEF without reducing maximum DEF.

Repair removes armor damage. It does not restore HP, remove DEF penalties or increase maximum DEF.

ATK cannot be lower than 0. Printed Size ranges from 1 to 10. Effects may raise Size above 10, but Size cannot be lower than 1.

### 9.3 Poison and Bleeding

A dinosaur with three or more Poison Counters goes to the Tarpits immediately. Immune prevents receiving Poison Counters.

A Bleeding dinosaur loses 1 HP during its controller's Upkeep, ignoring DEF. Bleeding does not stack. It lasts until removed by an effect or until the dinosaur leaves play.

## 10. Traits and keywords

### 10.1 General rules

Diet traits are Carnivore, Herbivore and Omnivore.

Repeated identical keywords do not stack. If a dinosaur receives multiple values of a numeric keyword, use the highest value. Explicit stat bonuses stack.

| Trait or keyword | Rule |
| --- | --- |
| Amphibious | Ignore Aquatic restrictions when determining whether this dinosaur can block or be blocked. Other blocking restrictions still apply. |
| Apex | Dinosaurs with lower Size cannot block this dinosaur. |
| Aquatic | Enter Wetlands unless an effect permits otherwise. Follow the Aquatic blocking restrictions in section 8.2. |
| Aquatic Ambush | After migrating from Wetlands to another biome, this dinosaur has Puncture for its next attack's combat. The benefit lasts until used. |
| Bleed | Whenever this dinosaur deals combat damage that reduces a blocking dinosaur's HP, that blocker becomes Bleeding. |
| Bone Collector | Gain +1 DEF for every two cards in your Tarpits, up to +3 DEF. |
| Camo | Enemy Instants and Adaptations cannot target this dinosaur until it first attacks or blocks. It then loses Camo for the rest of its time in play. |
| Corrosive Spit | Whenever this dinosaur blocks or becomes blocked by a dinosaur, destroy all Adaptations attached to that opposing dinosaur before combat damage. |
| Crush X | After blockers are declared, each dinosaur blocking this dinosaur suffers X armor damage, capped at its current DEF. The damage persists until repaired. Maximum DEF is unchanged. |
| Death Throes | When combat damage sends this dinosaur to the Tarpits, choose one opposing dinosaur whose combat damage contributed to its death. Deal damage equal to the dead dinosaur's printed ATK to the chosen dinosaur, ignoring DEF. |
| Decompose | When this card goes to the Tarpits, gain 1 Biomass for the current turn. |
| Devastate | When this dinosaur attacks, you may destroy target Phenomenon. |
| Double Biomass | Place this card face-up in your Biomass Row. It produces 2 Biomass when tapped. After its placement turn ends, you may play it from the row by paying its Biomass cost whenever you could normally play it. It must be untapped and cannot generate Biomass toward that payment. Follow normal dinosaur entry rules. |
| Double Strike | Deal combat damage in two hits using section 8.4. Use section 8.5 when combined with Stampede. |
| Ectotherm / Cold Blooded | This dinosaur cannot attack in a cold biome. In a hot biome, it gains +2 ATK. |
| Endotherm / Warm Blooded / Insulated | Ignore Tundra's cold attack restriction and the negative effects of Ice Age and Monsoon. Other effects apply normally. |
| Fearsome | This dinosaur can be blocked only by two or more dinosaurs, unless an effect permits a lone blocker. Order blockers and assign damage using section 8.3. |
| Feeder | At the beginning of your Main Phase, gain 1 Biomass if this dinosaur is untapped. |
| Flying | This dinosaur can be blocked only by Flying dinosaurs or dinosaurs with Reach, subject to other blocking restrictions. |
| Frenzied | This dinosaur must attack each turn if able. |
| Gorge | Whenever this dinosaur's combat damage sends an enemy dinosaur to the Tarpits, heal this dinosaur for 2 HP. |
| Grappler | When this dinosaur attacks or blocks, you may tap an enemy dinosaur in its biome that is at least two Sizes smaller. That enemy cannot attack, block or use activated abilities this turn. It may already be tapped. Tapping a declared attacker or blocker does not remove it from combat. |
| Haste | This dinosaur enters play untapped and may attack during its entry turn. |
| Herd | Gain +1 DEF for each other dinosaur you control with Herd in this biome. |
| Hunter | When declaring this attacker, you may choose an enemy dinosaur that could legally block it. During blocker declaration, that dinosaur must block it if still eligible. All restrictions apply. For Fearsome, enough additional legal blockers must be assigned or the forced block does not occur. Resolve Hunter choices in the attacking player's chosen order; a dinosaur chosen by one Hunter cannot be chosen by another that combat. |
| Immune | This dinosaur cannot receive Poison Counters. |
| Intimidate | When this dinosaur enters play, target an enemy dinosaur with lower Size in its biome. That dinosaur cannot block until the end of your next turn. |
| Keen Eyes | You may target enemy dinosaurs in this dinosaur's biome with Instants and Adaptations despite Camo. Other targeting restrictions still apply. |
| Nesting | At the beginning of your Upkeep, create a Hatchling in this dinosaur's biome. It inherits this dinosaur's diet. |
| Pack Animal | Gain +1 ATK for each other non-token dinosaur you control in this biome that has Pack Animal and shares this dinosaur's Species. |
| Poisonous X | Whenever combat damage from a Carnivore or Omnivore reduces this dinosaur's HP, place X Poison Counters on the dinosaur that dealt that damage. |
| Prowler | You may play this dinosaur whenever you could play an Instant. It enters tapped unless another effect says otherwise. |
| Puncture | Ignore the opposing dinosaur's DEF when calculating damage. |
| Reach / Anti-Air | This dinosaur can block Flying dinosaurs. Aquatic and biome restrictions still apply. |
| Regeneration | If this dinosaur would go to the Tarpits for having 0 HP or less, and its maximum HP is greater than 0, you may pay 2 Biomass. If you do, restore it to maximum HP and tap it instead. Use once per turn. It stays in combat. Armor damage, Poison Counters and Bleeding remain. |
| Repair X | Remove up to X armor damage from target dinosaur. Do not restore HP, remove DEF penalties or increase maximum DEF. |
| Runner | Once per turn, this dinosaur may tap to migrate for 0 Biomass. |
| Scavenge | Once during your Main Phase, you may exile a card from your Tarpits to restore this dinosaur to maximum HP. |
| Spiked | When declared as a blocker, deal 2 damage to the attacker this dinosaur blocks, ignoring DEF. Resolve before combat damage. |
| Stampede | Assign enough ATK to defeat all blockers after DEF, then deal the excess to the defending player. If blocked with no blockers remaining, deal full ATK to that player. See sections 8.3 and 8.5. |
| Swallow Whole | When this dinosaur enters play, send target enemy dinosaur in its biome with Size 2 or less to the Tarpits. |
| Symbiosis | On entry, choose another dinosaur you control in this biome with Size 3 or greater as host and heal it for 3 HP. During your Upkeep, heal it for 3 HP if both remain in play in the same biome. If the host leaves play, immediately choose another eligible host, if any, without the initial heal. A hostless dinosaur may choose a host only on reentry or when an effect permits it. Separation pauses healing and does not grant a new choice. |
| Territorial | Gain +2 ATK and +1 DEF while this is the only dinosaur you control in its biome. |
| Thick Hide | Combat damage reducing this dinosaur's HP does not trigger abilities. This does not suppress abilities triggered by this dinosaur reducing another dinosaur's HP. |
| Unearthed | You may play this card from your Tarpits for its printed Biomass cost plus 2 for each Unearthed play, including the current one: +2 for the first, +4 for the second, and so on. Track Unearthed plays on the physical card throughout the game. Returns through other effects do not increase this surcharge. |
| Venomous X | Whenever this dinosaur's combat damage reduces another dinosaur's HP, place X Poison Counters on that dinosaur. |

### 10.2 Hatchlings

A Hatchling has 1 HP, 1 ATK, 0 DEF and Size 1. It enters its parent's biome, inherits only its parent's diet and follows normal dinosaur entry rules.

Hatchlings cannot enter the Biomass Row, be resurrected or be exiled. They cannot be used to attempt an exile payment. They neither provide nor receive Pack Animal bonuses and do not count for Bone Collector.

If a Hatchling would leave play, it ceases to exist instead. It never enters the Tarpits and does not trigger abilities requiring that event.

A Hatchling may be sacrificed. If an effect uses its maximum HP, use the value immediately before it disappeared.

## 11. Tribes

Species belong to gameplay Tribes.

| Tribe | Tribe | Tribe |
| --- | --- | --- |
| Tyrannosaurs | Allosaurs | Spinosaurs |
| Horned Hunters | Crested Hunters | Raptors |
| Oviraptors | Compsognathids | Therizinosaurs |
| Ostrich Dinosaurs | Duckbills | Iguanodonts |
| Horned Dinosaurs | Armored Dinosaurs | Domeheads |
| Longnecks | Pterosaurs | Crocodile Kin |
| Amphibians | Turtles | Lizards |
| Snakes | Sea Reptiles | Mammals |
| Fish | Cephalopods | Dimetrodonts |
| Birds | Arthropods | |

## 12. Card design

Give Flying dinosaurs lower stats on average. Give Carnivores high ATK and low DEF on average.

Direct counterspells are excluded. Redirection is allowed.

### Size formula

`S = 1.5 × log10(L × M)`

`S` is Size. `L` is length in meters. `M` is mass in kilograms.
