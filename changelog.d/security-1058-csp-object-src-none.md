- The `/docs` Content-Security-Policy now sets `object-src 'none'` explicitly
  instead of inheriting `default-src 'self'`, and the baseline tests pin it
  (hivecommons/docs#1058).
