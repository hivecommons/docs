- `/skins/widgets`: every widget card now carries a download for each of the
  three desktop hosts. Übersicht keeps the synced `.widget.jsx` file; the GNOME
  and KDE Plasma links open that widget's own
  `GET /api/widget/export?target=gnome|kde&widget=<name>` command, because a
  Linux package carries a per-hive read-only key and so cannot be a fixed file.
