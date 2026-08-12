# Features (keywords and traits) live in one self-service catalog, not schema columns

The rules distinguish "keywords" (named abilities like Stampede, Venomous 3) from "traits" (referenced properties like Carnivore, Flying, Endotherm). Several terms straddle the line: Endotherm/Ectotherm appear in both the keyword and trait lists, and Amphibious was demoted from skill to trait between rulebook drafts. The designer required that adding a new keyword must never require a code change.

We model every keyword and trait as an entry in a single feature catalog table (name, optional canonical text, kind, optional exclusivity group, aliases, value support), which cards reference. We rejected the conventional alternative of fixed typed columns for traits plus a separate keyword table, because it would require a schema change to add a trait, force duplicate canonical text for Endotherm/Ectotherm, and split one predicate mechanism into two for the future rules engine.

The price: trait exclusivity (e.g. one diet) is enforced by catalog group + app validation rather than by the database schema, and trait filters go through a join rather than an indexed enum column — acceptable at this scale.