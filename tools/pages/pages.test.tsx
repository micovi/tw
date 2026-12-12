import { test, expect } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Catalogue } from "./catalogue";
import { verify, versionsFor, type Release } from "./releases";

function release(tag_name: string, extra?: Partial<Release>): Release {
  return { tag_name, draft: false, prerelease: false, assets: [], ...extra };
}

test("stable links use the highest published version of each script separately", () => {
  const versions = versionsFor("example", [
    release("example-v1.10.0"), release("example-v1.9.9"), release("other-v4.0.0"),
    release("example-v2.0.0", { draft: true }), release("example-v5.0.0", { prerelease: true }),
    release("example-v1.11.0-alpha"), release("example-v../../index.html"),
  ]);
  expect(versions.map(r => r.version)).toEqual(["1.10.0", "1.9.9"]);
  expect(() => versionsFor("../example", [])).toThrow();
});

test("incomplete or modified downloads block deployment", () => {
  const bytes = Buffer.from("abc");
  const hash = "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  expect(verify(bytes, hash)).toBe(hash.slice(7));
  expect(() => verify(bytes, null)).toThrow();
  expect(() => verify(Buffer.from("abcd"), hash)).toThrow();
});

test("both languages include the demo, a direct link and pinned versions", () => {
  for (const lang of ["en", "ro"] as const) {
    const prefix = lang === "en" ? "./" : "../";
    const html = renderToStaticMarkup(<Catalogue lang={lang} entries={[{
      slug: "example", name: "Example", version: "2.0.0", versions: ["2.0.0", "1.0.0"],
      demo: true, description: { en: "English intro", ro: "Descriere" },
    }]} />);
    expect(html).toContain(lang === "en" ? "English intro" : "Descriere");
    expect(html).not.toContain("<title></title>");
    expect(html).toContain(prefix + "example-demo.html");
    expect(html).toContain("https://micovi.github.io/tw/example.js");
    expect(html).toContain(prefix + "releases/example/1.0.0/example.js");
  }
});
