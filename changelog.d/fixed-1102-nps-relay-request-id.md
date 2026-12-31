- NPS relay responses now carry the per-request id back to the caller: every
  response echoes it on an `x-hive-request-id` header, and 500 bodies include
  it as a `requestId` field, so a hive reporting a failed submission can cite
  the id that joins the relay's log lines for that request
  (hivecommons/docs#1102).
