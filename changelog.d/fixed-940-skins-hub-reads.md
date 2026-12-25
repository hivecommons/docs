- The skins storefront now adapts the hub's real API shapes on the detail,
  review and creator reads (hivecommons/docs#940): skin detail pages build
  from the hub's version entries (previously any published skin would have
  thrown rendering the remix tree), reviews render anonymously as the hub
  serves them (stars and text, no login), and creator profiles are derived
  from the catalogue listing instead of a hub route that does not exist, so
  `/skins/u/<login>` pages render instead of showing "unavailable".
