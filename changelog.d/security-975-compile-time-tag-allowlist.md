- Enforced the safe-tag allowlist on the compiled page itself: an element
  like `<form>` or `<object>` that reaches the MDX compiler as a live
  element — possible when the sanitizer's code-span pairing disagrees with
  the compiler's, e.g. a backtick inside a JSX attribute value — now renders
  as escaped text there too, matching what the sanitizer already does in
  prose (hivecommons/docs#975 review). The check is case-sensitive, so a
  capitalized variant of an allowlisted name (`<Div>`, `<Code>`), which the
  sanitizer leaves live and MDX would compile to an undefined component
  reference that errors the page, renders as escaped text as well. Also
  stopped a mid-line triple-backtick pair from hiding a pathologically
  nested list from the nesting guard, which errored the page instead of
  falling back to raw text.
