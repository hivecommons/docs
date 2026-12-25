// The hive ref the skin schema is synced from (hivecommons/docs#836).
//
// The skin package (src/pkg/dashboard/skin) is v6-only. scripts/sync-skin-schema.ts
// copies skin.schema.json from this pin so the copy tracks a reviewed schema
// version rather than the tip of the docs sync branch; bump it in the same PR
// that needs a newer schema, like every other sync pin in this repo.
export const HIVE_SKIN_PINNED_REF = "v6.165.0";

// The hive ref the Übersicht widget sources are synced from
// (hivecommons/docs#844). hive-status.widget.jsx first shipped in v6.157.0
// (hivecommons/hive#23140); earlier tags have no dashboard/ubersicht widgets.
export const HIVE_WIDGET_PINNED_REF = "v6.165.0";

// The hive ref the Linux widget sources (dashboard/linux/gnome and
// dashboard/linux/plasma) are linked from on /skins/widgets. Those trees are
// newer than HIVE_WIDGET_PINNED_REF: the KDE Plasma and GNOME widgets first
// shipped in v6.195.0 (hivecommons/hive#23723), so a link at the Übersicht pin
// would 404. Linux widgets install from the hive's dashboard export, not from
// a synced download, so nothing is copied into this repo at this pin; bump it
// the same way as the other sync pins when the storefront needs a newer tree.
export const HIVE_LINUX_WIDGET_PINNED_REF = "v6.203.2";

// The hive ref the skin marketplace API goldens are synced from
// (hivecommons/docs#954). A full commit SHA (the merge of hivecommons/hive#27003)
// because no v6 release tag contains src/pkg/hub/testdata/skinmarket/ yet
// (v6.418.0 does not); move it to the first v6 tag that does.
export const HIVE_SKINMARKET_PINNED_REF =
  "4c2d9aeb7ddde2f82cf9978f7c83f49f1e99d7c8";
