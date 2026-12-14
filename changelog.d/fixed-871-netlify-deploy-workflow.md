- Production deploys now run from GitHub Actions instead of Netlify's Git
  integration (hivecommons/docs#871). The workflow builds with
  `@netlify/plugin-nextjs`, removes the generated Netlify Blobs payload before
  deploying, and deploys the prebuilt `.netlify/static` output with
  `--no-build`; the Netlify Blobs store for this site currently answers 403 on
  upload, which is a platform-side fault. A post-deploy smoke check fails the
  job if the site root or its `/_next/static/*.css` assets are not served.
