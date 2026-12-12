
export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": "https://remember-punch.pages.dev",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    const reply = (data, status = 200) =>
      Response.json(data, { status, headers });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/tributes" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT id, name, country, message, created_at FROM tributes WHERE status = 'published' ORDER BY id DESC LIMIT 100"
      ).all();

      return reply(results);
    }

    if (url.pathname === "/api/tributes" && request.method === "POST") {
      try {
        const body = await request.json();

        const token = String(body.turnstileToken || "");
        if (!token) {
          return reply({ error: "Please complete the security check." }, 400);
        }

        const verification = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
              secret: env.TURNSTILE_SECRET_KEY,
              response: token
            })
          }
        );

        const result = await verification.json();

if (!result.success) {
  console.error(
    "Turnstile verification failed:",
    result["error-codes"] || ["unknown"]
  );

  return reply({
    error: "Security verification failed. Please try again."
  }, 403);
}

        const name = String(body.name || "Anonymous").trim().slice(0, 60);
        const country = String(body.country || "").trim().slice(0, 60);
        const message = String(body.message || "").trim().slice(0, 1000);

        if (message.length < 3) {
          return reply({ error: "Please write a longer message." }, 400);
        }

        if (/https?:\/\/|www\./i.test(message)) {
          return reply({ error: "Links are not allowed." }, 400);
        }

        await env.DB.prepare(
          "INSERT INTO tributes (name, country, message) VALUES (?, ?, ?)"
        ).bind(name, country, message).run();

        return reply({ success: true });
      } catch {
        return reply({ error: "Unable to submit your tribute. Please try again." }, 400);
      }
    }

    return reply({ error: "Not found" }, 404);
  }
};
