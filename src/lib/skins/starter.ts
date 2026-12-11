// The starter skin the web Studio opens with (hivecommons/docs#839): a
// minimal, valid Skin document an author can edit in the browser. The same
// shape as hive's skin-starter template; every field the schema knows about
// is optional except the ones filled in here.

/** A fresh, schema-valid starter skin for a GitHub login. */
export function starterSkin(login: string): Record<string, unknown> {
  return {
    apiVersion: "skins.hivecommons.dev/v1",
    kind: "Skin",
    metadata: {
      id: `${login}/my-first-skin`,
      name: "My first skin",
      version: "1.0.0",
      description: "A skin I made in the web Studio.",
      author: login,
      license: "CC-BY-4.0",
      tags: ["custom"],
      surfaces: ["spoke"],
    },
    spec: {
      theme: {
        dark: true,
        tokens: {
          "--surface-0": "#0b0a07",
          "--brand": "#f4c75f",
        },
      },
      feel: { density: "cozy", corners: "soft" },
    },
  };
}
