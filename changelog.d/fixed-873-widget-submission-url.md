- The widget submission hand-off no longer names a `widget_submission.yml`
  template that the hive repository does not have, and it now sizes the prefilled
  issue URL by its encoded length so widgets the size of the built-in ones stay
  under GitHub's limit; truncated sources close their code fence before the
  "source too long" note (hivecommons/docs#873).
