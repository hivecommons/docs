- The /skins Studio and submit flow no longer reject `spec.charts` or
  `spec.layouts.*.*.widgets` in a skin (hivecommons/docs#850). The skin schema
  pin moved from v6.143.0 to v6.164.5, and a new test fails when the schema
  uses a keyword the browser validator does not implement.
