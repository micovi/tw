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

for (const lang of ["en", "ro"] as const) {
  test(lang + " copies the exact jQuery command or URL for the selected release", async () => {
    const base = "https://micovi.github.io/tw/";
    const w = new Window({ url: base + (lang === "ro" ? "ro/" : ""), settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true } });
    try {
      const html = renderToStaticMarkup(<Catalogue lang={lang} entries={[{
        slug: "example", name: "Example", version: "2.0.0", versions: ["2.0.0", "1.0.0"],
        demo: true, demos: ["2.0.0"], description: { en: "English intro", ro: "Descriere" },
      }]} />);
      const doc = w.document as unknown as Document;
      doc.documentElement.lang = lang;
      doc.body.innerHTML = html.split("<body>")[1].split("</body>")[0];
      expect(doc.querySelector("code")?.textContent).toBe('$.getScript("' + base + 'example.js");');
      expect(doc.querySelector("a[download][href$='.js']")).toBeNull();
      let copied = "";
      const clipboard = { writeText: async (text: string) => { copied = text; } };
      Object.defineProperty(w.navigator, "clipboard", { value: clipboard });
      w.eval(await Bun.file(import.meta.dir + "/site.js").text());
      const select = doc.querySelector("select")!;
      const command = doc.querySelector<HTMLButtonElement>("[data-copy=command]")!;
      const link = doc.querySelector<HTMLButtonElement>("[data-copy=url]")!;
      for (const index of [0, 2, 1, 0]) {
        select.value = select.options[index].value;
        select.dispatchEvent(new w.Event("change") as unknown as Event);
        const version = index === 2 ? "1.0.0" : "2.0.0";
        const url = base + (index ? "releases/example/" + version + "/" : "") + "example.js";
        command.click();
        expect(copied).toBe('$.getScript("' + url + '");');
        link.click();
        expect(copied).toBe(url);
        expect(doc.querySelector<HTMLAnchorElement>("[data-direct]")?.href).toBe(url);
        expect(doc.querySelector<HTMLAnchorElement>("[data-hash]")?.href).toBe(url + ".sha256");
        expect(doc.querySelector("[data-release]")?.textContent).toBe("v" + version);
        expect(doc.querySelector<HTMLAnchorElement>("a[data-demo]")?.hidden).toBe(index === 2);
        await Bun.sleep(0);
      }
      clipboard.writeText = async () => { throw Error("Permission denied"); };
      for (const button of [command, link]) {
        button.click();
        await Bun.sleep(0);
        expect(w.getSelection()?.toString()).toBe(button === command ? '$.getScript("' + base + 'example.js");' : base + "example.js");
      }
    } finally { await w.happyDOM.close(); }
  });
}
