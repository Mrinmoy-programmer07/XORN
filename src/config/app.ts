import packageMetadata from "../../package.json";

export const appConfig = {
  name: "XORN",
  version: packageMetadata.version,
  tagline: "Know what you sign, before you sign.",
  demoVideoUrl: "https://www.youtube.com/watch?v=nJDMGG4dFvU",
} as const;
