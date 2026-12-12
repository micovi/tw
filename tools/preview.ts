const page = Bun.file("dist/village-simulator-demo.html");
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 49653,
  fetch(req) {
    if (new URL(req.url).pathname !== "/") return new Response("Not found", { status: 404 });
    return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  },
});
console.log("Village Simulator · " + server.url.href);
