// The hive ref the skin schema is synced from (hivecommons/docs#836).
//
// The skin package (src/pkg/dashboard/skin) is v6-only, so the default v5
// branch of the docs sync would 404. scripts/sync-skin-schema.ts copies
// skin.schema.json from this pin; bump it in the same PR that needs a newer
// schema, like every other sync pin in this repo.
export const HIVE_SKIN_PINNED_REF =
  "3c5485cc4400f9485cd1cff27db623134df4a795";

// The hive ref the Übersicht widget sources are synced from
// (hivecommons/docs#844). hive-status.widget.jsx first shipped in v6.157.0
// (hivecommons/hive#23140); earlier tags have no dashboard/ubersicht widgets.
export const HIVE_WIDGET_PINNED_REF =
  "3c5485cc4400f9485cd1cff27db623134df4a795";