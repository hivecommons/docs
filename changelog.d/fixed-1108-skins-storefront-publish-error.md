- The skins storefront runbook's browser-failure section now also lists the
  submit flow's own publish error ("The hub did not answer. Try again."),
  which appears when the session re-check at publish time gets no answer —
  including an expired hub session, where the runbook's sign-in-again remedy
  now reaches the reader instead of a retry loop — and its claims test pins
  the string so it cannot drift silently (hivecommons/docs#1108).
