
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name, country, message, created_at
       FROM tributes
       WHERE status = 'published'
       ORDER BY created_at DESC
       LIMIT 100`
    ).all();

    return Response.json(results);
  } catch {
    return Response.json(
      { error: "Could not load tributes." },
      { status: 500 }
    );
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const name = String(data.name || "").trim().slice(0, 60);
    const country = String(data.country || "").trim().slice(0, 60);
    const message = String(data.message || "").trim().slice(0, 1000);
    const token = String(data.turnstileToken || "").trim();

    if (!message || !token) {
      return Response.json(
        { error: "Please write a tribute and complete security verification." },
        { status: 400 }
      );
    }

    if (!env.TURNSTILE_SECRET || !env.DB) {
      return Response.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    const verification = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: env.TURNSTILE_SECRET,
          response: token
        })
      }
    );

    const result = await verification.json();

    if (!result.success) {
      return Response.json(
        { error: "Security verification failed. Please try again." },
        { status: 403 }
      );
    }

    await env.DB.prepare(
      `INSERT INTO tributes (name, country, message, status)
       VALUES (?, ?, ?, 'pending')`
    ).bind(name || "Anonymous", country, message).run();

    return Response.json({
      success: true,
      message: "Your tribute has been received for review. ❤️"
    });

  } catch {
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
