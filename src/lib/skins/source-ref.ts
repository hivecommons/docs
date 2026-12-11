// The hive ref the skin schema is synced from (hivecommons/docs#836).
//
// The skin package (src/pkg/dashboard/skin) is v6-only, so the default v5
// branch of the docs sync would 404. scripts/sync-skin-schema.ts copies
// skin.schema.json from this pin; bump it in the same PR that needs a newer
// schema, like every other sync pin in this repo.

export const HIVE_SKIN_PINNED_REF = "v6.142.2";
