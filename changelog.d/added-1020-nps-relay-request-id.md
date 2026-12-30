- The NPS relay's request log line and internal-error line now share a short
  `requestId`, and the internal-error line is single-line JSON with route,
  method and status, so a 500 can be joined to its request
  (hivecommons/docs#1020).
