import { Window } from "happy-dom";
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
      demo: true, demos: ["2.0.0"], description: { en: "English intro", ro: "Descriere" },
    }]} />);
    expect(html).toContain(lang === "en" ? "English intro" : "Descriere");
    expect(html).not.toContain("<title></title>");
    expect(html).toContain(prefix + "example-demo.html");
    expect(html).toContain("https://micovi.github.io/tw/example.js");
    expect(html).toContain(prefix + "releases/example/1.0.0/example.js");
  }
});

test("choosing an older release updates copy, download and digest and hides a missing demo", async () => {
  const base = "https://micovi.github.io/tw/";
  const w = new Window({ url: base + "ro/", settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true } });
  try {
    const html = renderToStaticMarkup(<Catalogue lang="ro" entries={[{
      slug: "example", name: "Example", version: "2.0.0", versions: ["2.0.0", "1.0.0"],
      demo: true, demos: ["2.0.0"], description: { en: "English intro", ro: "Descriere" },
    }]} />);
    const doc = w.document as unknown as Document;
    doc.documentElement.lang = "ro";
    doc.body.innerHTML = html.split("<body>")[1].split("</body>")[0];
    let copied = "";
    Object.defineProperty(w.navigator, "clipboard", { value: { writeText: async (text: string) => { copied = text; } } });
    w.eval(await Bun.file(import.meta.dir + "/site.js").text());
    const select = doc.querySelector("select")!;
    const choose = (index: number) => {
      select.value = select.options[index].value;
      select.dispatchEvent(new w.Event("change") as unknown as Event);
      doc.querySelector("button")!.click();
    };
    choose(2);
    const pinned = base + "releases/example/1.0.0/example.js";
    expect(copied).toBe(pinned);
    expect(doc.querySelector<HTMLAnchorElement>("[data-download]")?.href).toBe(pinned);
    expect(doc.querySelector<HTMLAnchorElement>("[data-hash]")?.href).toBe(pinned + ".sha256");
    expect(doc.querySelector<HTMLAnchorElement>("a[data-demo]")?.hidden).toBe(true);
    choose(0);
    expect(copied).toBe(base + "example.js");
    expect(doc.querySelector<HTMLAnchorElement>("a[data-demo]")?.hidden).toBe(false);
  } finally { await w.happyDOM.close(); }
});
