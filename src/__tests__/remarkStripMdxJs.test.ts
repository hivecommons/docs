import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
  vi,
} from "vitest";
import { compileMdx } from "nextra/compile";
import { evaluate } from "nextra/evaluate";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  remarkStripMdxJs,
  stripMdxJs,
  MDX_JS_NODE_TYPES,
} from "@/lib/remarkStripMdxJs";
import { MDX_SAFE_TEXT_TAGS } from "@/lib/mdxSafeTags";
import { sanitizeHtmlForMdx } from "@/lib/sanitizeHtml";

// Same shim as docs-page-render.test.ts: under vitest NODE_ENV is "test", so
// nextra's evaluate() injects the dev JSX runtime while compileMdx emits
// production _jsx() calls. Re-implement the runtime injection with the
// production runtime; compile and evaluation of the content stay real.
vi.mock("nextra/evaluate", async () => {
  const runtime = await import("react/jsx-runtime");
  return {
    evaluate(
      rawJs: string,
      components = {},
      scope: Record<string, unknown> = {}
    ) {
      const keys = Object.keys(scope);
      const values = Object.values(scope);
      const hydrateFn = Reflect.construct(Function, ["$", ...keys, rawJs]);
      return hydrateFn(
        { ...runtime, useMDXComponents: () => components },
        ...values
      );
    },
  };
});

type Probe = typeof globalThis & { __mdxProbe?: string[] };
const g = globalThis as Probe;

async function compileAndRender(
  markdown: string,
  remarkPlugins: unknown[]
): Promise<string> {
  const compiled = await compileMdx(markdown, {
    mdxOptions: { remarkPlugins: remarkPlugins as never, rehypePlugins: [] },
  });
  const evaluated = evaluate(compiled, {});
  return renderToStaticMarkup(createElement(evaluated.default));
}

const record = (tag: string) =>
  `(globalThis.__mdxProbe ??= []).push(${JSON.stringify(tag)})`;

const ESM = `# Title\n\nexport const leak = (() => { ${record("esm")}; return 1 })()\n\nBody text.\n`;
const FLOW_EXPRESSION = `# Title\n\n{(() => { ${record("flow")}; return 'x' })()}\n\nBody text.\n`;
const TEXT_EXPRESSION = `# Title\n\nBefore {(() => { ${record("text")}; return 'x' })()} after.\n`;
const ATTRIBUTE_EXPRESSION = `# Title\n\n<div title={(() => { ${record("attr")}; return 'x' })()}>inner</div>\n`;
const SPREAD_ATTRIBUTE = `# Title\n\n<div {...(() => { ${record("spread")}; return { id: 'x' } })()}>inner</div>\n`;

describe("remarkStripMdxJs", () => {
  // The first compileMdx call loads the MDX toolchain; keep that cost out of
  // the per-test timeout. Alone this takes ~8s, but with every test file in
  // its own worker on a saturated host it has exceeded 30s, so give the
  // warm-up generous headroom — it guards against a hang, not a slow box.
  beforeAll(async () => {
    await compileMdx("# warm up", {
      mdxOptions: { remarkPlugins: [], rehypePlugins: [] },
    });
  }, 120_000);

  beforeEach(() => {
    delete g.__mdxProbe;
  });
  afterEach(() => {
    delete g.__mdxProbe;
  });

  it("without the plugin, content JavaScript executes (the hazard being closed)", async () => {
    await compileAndRender(ESM, []);
    expect(g.__mdxProbe).toEqual(["esm"]);
  });

  it.each([
    ["top-level ESM", ESM],
    ["flow expression", FLOW_EXPRESSION],
    ["text expression", TEXT_EXPRESSION],
    ["JSX attribute expression", ATTRIBUTE_EXPRESSION],
    ["JSX spread attribute", SPREAD_ATTRIBUTE],
  ])("neutralizes %s", async (_label, markdown) => {
    const html = await compileAndRender(markdown, [remarkStripMdxJs]);
    expect(g.__mdxProbe).toBeUndefined();
    expect(html).toContain("Title");
  });

  it("keeps literal JSX attributes and surrounding content", async () => {
    const html = await compileAndRender(
      ATTRIBUTE_EXPRESSION.replace(/title=\{[\s\S]*?\}>/, 'title="plain">'),
      [remarkStripMdxJs]
    );
    expect(html).toContain('title="plain"');
    expect(html).toContain("inner");
  });

  it("preserves nextra's generated metadata and toc exports", async () => {
    const compiled = await compileMdx(
      `# Heading One\n\n## Heading Two\n\n${ESM}`,
      {
        mdxOptions: {
          remarkPlugins: [remarkStripMdxJs] as never,
          rehypePlugins: [],
        },
      }
    );
    const evaluated = evaluate(compiled, {});
    expect(evaluated.toc.map(entry => entry.value)).toContain("Heading Two");
    expect(evaluated.metadata).toBeDefined();
    expect(g.__mdxProbe).toBeUndefined();
  });

  it("leaves code fences containing import/export lines as code", async () => {
    const md =
      '# Title\n\n```ts\nimport { x } from "y"\nexport const z = 1\n```\n';
    const html = await compileAndRender(md, [remarkStripMdxJs]);
    expect(html).toContain("import");
    expect(html).toContain("export");
  });

  // The sanitizer locates code with a plain-markdown grammar while the
  // compiler parses with the MDX one; a backtick inside a JSX attribute
  // value can pair with one on a later line for the sanitizer only, hiding
  // the lines between from the angle-escaping pass. Enforcing the tag
  // allowlist on the compiler's own tree closes that gap regardless of how
  // the backticks pair (hivecommons/docs#975 review).
  describe("element allowlist", () => {
    it("renders a non-allowlisted element as text, not a live element", async () => {
      const html = await compileAndRender(
        'a <form action="https://evil.example/x"><input name="password" /></form> b',
        [remarkStripMdxJs]
      );
      expect(html).not.toMatch(/<(form|input)[\s>]/i);
      expect(html).toContain("&lt;form");
      expect(html).toContain("password");
    });

    it("renders a non-allowlisted flow element as text", async () => {
      const html = await compileAndRender(
        'para\n\n<object data="https://evil.example/x">y</object>\n\nafter',
        [remarkStripMdxJs]
      );
      expect(html).not.toMatch(/<object[\s>]/i);
      expect(html).toContain("&lt;object");
    });

    it("still renders a non-allowlisted element hidden behind a mis-paired code mask", async () => {
      const html = await compileAndRender(
        '<span title=">`">a</span>\n<form action="https://evil.example/x"><input name="password" /></form>\n<span title=">`">b</span>',
        [remarkStripMdxJs]
      );
      expect(html).not.toMatch(/<(form|input)[\s>]/i);
      expect(html).toContain("&lt;form");
    });

    it("keeps allowlisted elements live", async () => {
      const html = await compileAndRender(
        '<div className="x"><span>hi</span></div>',
        [remarkStripMdxJs]
      );
      expect(html).toContain("<div");
      expect(html).toContain("<span");
    });

    // MDX compiles a capitalized element name to a bare component
    // reference, which is undefined at render and throws a ReferenceError
    // outside the page's compile try/catch — so `<Div>` must not count as
    // an allowlisted `<div>`. The sanitizer's prose pass matches these
    // case-insensitively and leaves the tag live, making this check the
    // one that decides (hivecommons/docs#975 review).
    it("renders a capitalized allowlisted name as text, not a live component reference", async () => {
      const html = await compileAndRender(
        'a <Div className="x">hi</Div> b\n\n<Code>flow</Code>\n\nafter',
        [remarkStripMdxJs]
      );
      expect(html).not.toMatch(/<(Div|Code)[\s>]/);
      expect(html).toContain("&lt;Div");
      expect(html).toContain("&lt;Code");
      expect(html).toContain("hi");
    });

    // The page pipeline runs the sanitizer before the compiler, and the
    // sanitizer's prose pass matches tag names case-insensitively — it
    // leaves `<Div>` live exactly as it leaves `<div>`. This test pins the
    // hand-off: what the sanitizer lets through, this plugin must catch.
    it("renders a capitalized allowlisted name as text through the sanitizer hand-off too", async () => {
      const sanitized = sanitizeHtmlForMdx('a <Div className="x">hi</Div> b');
      expect(sanitized).toContain("<Div"); // the sanitizer keeps it live
      const html = await compileAndRender(sanitized, [remarkStripMdxJs]);
      expect(html).not.toMatch(/<Div[\s>]/);
      expect(html).toContain("&lt;Div");
      expect(html).toContain("hi");
    });

    it("keeps fragments", async () => {
      const html = await compileAndRender("<>text</>", [remarkStripMdxJs]);
      expect(html).toContain("text");
    });
  });

  it("stripMdxJs replaces a disallowed element with its source as text", () => {
    const textElement = '<form action="https://evil.example">hi</form>';
    const flowElement = '<object data="https://evil.example/x">y</object>';
    const value = `x ${textElement} y\n\n${flowElement}`;
    const file = { value };
    const flowStart = value.indexOf(flowElement);
    const tree = {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            { type: "text", value: "x " },
            {
              type: "mdxJsxTextElement",
              name: "form",
              position: {
                start: { offset: 2 },
                end: { offset: 2 + textElement.length },
              },
              children: [{ type: "text", value: "hi" }],
            },
            { type: "text", value: " y" },
          ],
        },
        {
          type: "mdxJsxFlowElement",
          name: "object",
          position: {
            start: { offset: flowStart },
            end: { offset: flowStart + flowElement.length },
          },
          children: [],
        },
      ],
    };
    const out = stripMdxJs(tree, file);
    const [paragraph, replacement] = out.children;
    expect(paragraph.children[1]).toEqual({
      type: "text",
      value: textElement,
    });
    // A flow element becomes a paragraph of text, not a bare text node.
    expect(replacement.type).toBe("paragraph");
    expect(replacement.children[0].value).toBe(flowElement);
  });

  it("stripMdxJs drops a disallowed element when no source is available", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "mdxJsxTextElement",
          name: "form",
          children: [{ type: "text", value: "hi" }],
        },
      ],
    };
    const out = stripMdxJs(tree);
    expect(out.children).toEqual([{ type: "text", value: "" }]);
  });

  it("stripMdxJs keeps every allowlisted tag name live", () => {
    const tree = {
      type: "root",
      children: [...MDX_SAFE_TEXT_TAGS].map(name => ({
        type: "mdxJsxTextElement",
        name,
        children: [],
      })),
    };
    const out = stripMdxJs(tree);
    expect(out.children.map(child => child.name)).toEqual([
      ...MDX_SAFE_TEXT_TAGS,
    ]);
  });

  // The allowlist comparison is case-sensitive: a capitalized variant of an
  // allowlisted name is a component reference to MDX, not a host element,
  // so it must be textified like any other disallowed element.
  it("stripMdxJs textifies capitalized variants of allowlisted names", () => {
    const capitalized = (name: string) => name[0].toUpperCase() + name.slice(1);
    const tree = {
      type: "root",
      children: [...MDX_SAFE_TEXT_TAGS].map(name => ({
        type: "mdxJsxTextElement",
        name: capitalized(name), // <Div>, <Code>, <Span>, …
        children: [],
      })),
    };
    const out = stripMdxJs(tree);
    expect(out.children.map(child => child.type)).toEqual(
      [...MDX_SAFE_TEXT_TAGS].map(() => "text")
    );
    expect(out.children.some(child => "name" in child)).toBe(false);
  });

  it("stripMdxJs removes JS nodes recursively and tolerates nodes without children", () => {
    const tree = {
      type: "root",
      children: [
        { type: "mdxjsEsm" },
        {
          type: "paragraph",
          children: [{ type: "text" }, { type: "mdxTextExpression" }],
        },
        {
          type: "mdxJsxFlowElement",
          attributes: [
            { type: "mdxJsxAttribute", value: "literal" },
            { type: "mdxJsxAttribute", value: null },
            {
              type: "mdxJsxAttribute",
              value: { type: "mdxJsxAttributeValueExpression" },
            },
            { type: "mdxJsxExpressionAttribute" },
          ],
          children: [{ type: "mdxFlowExpression" }],
        },
      ],
    };
    const out = stripMdxJs(tree);
    expect(out.children.map(c => c.type)).toEqual([
      "paragraph",
      "mdxJsxFlowElement",
    ]);
    expect(out.children[0].children?.map(c => c.type)).toEqual(["text"]);
    expect(out.children[1].attributes?.map(a => a.type)).toEqual([
      "mdxJsxAttribute",
      "mdxJsxAttribute",
    ]);
    expect(out.children[1].children).toEqual([]);
    for (const type of MDX_JS_NODE_TYPES)
      expect(JSON.stringify(out)).not.toContain(type);
  });
});
