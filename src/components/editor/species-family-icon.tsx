import { withBasePath } from "@/lib/base-path";
import { speciesFamilyIcon } from "@/lib/species-families";

export function SpeciesFamilyIcon({ name, decorative = false }: {
  name: string | null;
  decorative?: boolean;
}) {
  const path = speciesFamilyIcon(name);
  const icon = path ? withBasePath(path) : null;
  if (!icon || !name) return null;
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative ? true : undefined}
      title={decorative ? undefined : name}
      className="inline-block h-6 w-14 shrink-0 bg-current align-middle"
      style={{
        maskImage: `url("${icon}")`,
        maskSize: "contain",
        maskPosition: "center",
        maskRepeat: "no-repeat",
      }}
    />
  );
}
