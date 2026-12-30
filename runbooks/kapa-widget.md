# Kapa "Ask AI" widget

Use this when the Kapa.ai **Ask AI** widget is unexpectedly missing from the
docs pages, when it must be disabled (a Kapa outage, or a CSP incident that
names one of the Kapa hosts), or when it needs to be set up on a new Netlify
site.

The widget is a build-time feature toggle with no runtime switch. It is off by
default: `src/components/KapaWidget.tsx` (mounted once in
`src/app/docs/layout.tsx`) renders nothing unless
`NEXT_PUBLIC_KAPA_WEBSITE_ID` is set at build time, so a build without it
ships no third-party script. The value is the public Website Widget
integration ID shown in the Kapa app under Integrations > Actions > Copy
integration ID. It is an identifier, not a secret: Kapa restricts use of it
to the domains enabled on the integration.

When the variable is set, a build does two things:

1. Every docs page loads the widget script
   `https://widget.kapa.ai/kapa-widget.bundle.js` (`KAPA_WIDGET_SCRIPT_SRC`
   in `src/lib/kapa.ts`). The script tag is injected after hydration, so it
   is not in the `curl`-ed page HTML; look for the widget button in a
   browser instead.
2. The Content-Security-Policy (built in `src/lib/csp.ts`, emitted by
   `src/proxy.ts`) is widened with the sources in `KAPA_CSP_SOURCES`
   (`src/lib/kapa.ts`), and only then:

   - `script-src`: `https://widget.kapa.ai`,
     `https://www.google.com/recaptcha/`, `https://www.gstatic.com`,
     `https://recaptcha.google.com`
   - `connect-src`: `https://proxy.kapa.ai`,
     `https://kapa-widget-proxy-la7dkmplpq-uc.a.run.app`,
     `https://storage.googleapis.com/kapa-file-uploads/`
   - `frame-src`: `https://www.google.com/recaptcha/`,
     `https://recaptcha.google.com`

Unsetting the variable removes the widget and returns the CSP to the policy
without those hosts, byte for byte. Either change takes effect only on the
next deploy: the variable is read at build time.

## 1. Enable or re-enable the widget

1. Copy the integration ID from the Kapa app (Integrations > Actions > Copy
   integration ID).
2. Set `NEXT_PUBLIC_KAPA_WEBSITE_ID` to it in the environment variables of
   the Netlify site `hivecommons-docs`.
3. Deploy production: push to `main`, or run the **Deploy production**
   workflow (`.github/workflows/deploy-production.yml`, also available as
   `workflow_dispatch`). A changed environment variable applies only to
   builds started after the change.
4. Verify with the CSP header the proxy emits (the widget script itself is
   injected client-side, so the header is the server-side signal):

   ```sh
   curl -sSI https://docs.hivecommons.dev/docs/hive/overview/introduction |
     grep -i content-security-policy
   ```

   The header must contain `https://widget.kapa.ai` in `script-src`. Then
   open a docs page in a browser and confirm the Ask AI button appears.

## 2. Disable the widget (Kapa outage or CSP incident)

1. Remove `NEXT_PUBLIC_KAPA_WEBSITE_ID` (or set it empty) in the Netlify
   site environment.
2. Deploy production as in step 3 above. The next build ships no Kapa script
   and the CSP loses the Kapa hosts; nothing else changes.
3. Verify as in step 4 above, inverted: no `kapa` host anywhere in the
   `Content-Security-Policy` header, and no Ask AI button in the browser.
4. If the trigger was a CSP incident, confirm the console violations stop.
   A Kapa-side change of required hosts is a code change, not a Netlify
   setting: update `KAPA_CSP_SOURCES` in `src/lib/kapa.ts` in a DCO-signed
   PR (`git commit -s`), keeping the source comment's link to Kapa's CSP
   documentation.

Do not roll back the docs site to disable the widget: the toggle is an
environment variable, and an older deploy was built with the same setting
(site rollback is [site-rollback.md](site-rollback.md), for broken pages).

## 3. Widget present but not answering

If the button renders but answers fail, the script and its proxy are
Kapa-side: check the Kapa dashboard for status and for the integration's
allowed domains (the integration ID only works on the domains Kapa has
enabled). The docs deploy supplies the script tag and the CSP allowances;
neither is affected by docs content changes.

## 4. Close out

Confirm the widget's presence or absence on one docs page matches the
intent, and that the CSP header matches (Kapa hosts present only when the
widget is on). If the incident reached readers for more than a few minutes,
write a postmortem with [postmortem-template.md](postmortem-template.md).
