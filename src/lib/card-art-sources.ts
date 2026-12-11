import "server-only";

const IDENTIFIED_SOURCES = [
  {
    imageUrl: "https://cdn.futura-sciences.com/sources/tyrannosaurus-warpaintcobra-AdobeStock.jpg",
    title: "Tyrannosaurus illustration",
    sourceUrl: "https://www.futura-sciences.com/en/a-new-study-reveals-why-t-rex-was-such-a-formidable-apex-predator_24495/",
    creator: "Warpaintcobra / Adobe Stock",
  },
  {
    imageUrl: "https://images.fineartamerica.com/images/artworkimages/mediumlarge/2/gallimimus-dinosaur-roger-harrisscience-photo-library.jpg",
    title: "Gallimimus Dinosaur",
    sourceUrl: "https://fineartamerica.com/featured/gallimimus-dinosaur-roger-harrisscience-photo-library.html",
    creator: "Science Photo Library",
  },
];

export function identifiedArtSource(imageUrl: string | null) {
  if (!imageUrl) return null;
  let original = imageUrl;
  try {
    const url = new URL(imageUrl);
    if (url.hostname === "external-content.duckduckgo.com" && url.pathname === "/iu/") {
      original = url.searchParams.get("u") ?? imageUrl;
    }
  } catch {
    return null;
  }
  return IDENTIFIED_SOURCES.find((source) => source.imageUrl === original) ?? null;
}
