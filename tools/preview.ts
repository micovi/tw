const pages = new Map([
  ["/", "village-simulator"], ["/village-simulator", "village-simulator"], ["/scavenge-optimizer", "scavenge-optimizer"],
]);
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 49653,
  fetch(req) {
    const slug = pages.get(new URL(req.url).pathname);
    if (!slug) return new Response("Not found", { status: 404 });
    return new Response(Bun.file("dist/" + slug + "-demo.html"), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  },
});
for (const slug of new Set(pages.values())) console.log(server.url.href + slug);
