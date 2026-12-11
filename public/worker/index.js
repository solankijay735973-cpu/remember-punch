export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": "https://remember-punch.pages.dev",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/tributes" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT id, name, country, message, created_at FROM tributes WHERE status = 'published' ORDER BY id DESC LIMIT 100"
      ).all();

      return Response.json(results, { headers });
    }

    if (url.pathname === "/api/tributes" && request.method === "POST") {
      const body = await request.json();

      const name = String(body.name || "Anonymous").trim().slice(0, 60);
      const country = String(body.country || "").trim().slice(0, 60);
      const message = String(body.message || "").trim().slice(0, 1000);

      if (!message || message.length < 3) {
        return Response.json({ error: "Please write a message." }, { status: 400, headers });
      }

      if (/https?:\/\/|www\./i.test(message)) {
        return Response.json({ error: "Links are not allowed." }, { status: 400, headers });
      }

      await env.DB.prepare(
        "INSERT INTO tributes (name, country, message) VALUES (?, ?, ?)"
      ).bind(name, country, message).run();

      return Response.json({ success: true }, { headers });
    }

    return Response.json({ error: "Not found" }, { status: 404, headers });
  }
};
