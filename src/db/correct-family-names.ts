import { fixFamilyNames } from "./fix-family-names";

fixFamilyNames().then((count) => {
  console.log(`Corrected ${count} species family names.`);
  process.exit(0);
}).catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
