
export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const name = String(data.name || "Anonymous").trim().slice(0, 80);
    const country = String(data.country || "").trim().slice(0, 80);
    const message = String(data.message || "").trim().slice(0, 2000);
    const token = data["cf-turnstile-response"];

    if (!message || !token) {
      return Response.json(
        { error: "Please complete your tribute and security check." },
        { status: 400 }
      );
    }

    if (!env.TURNSTILE_SECRET) {
      return Response.json(
        { error: "Security verification is not configured." },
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

    if (!env.DB) {
      return Response.json(
        { error: "Tribute storage is not configured yet." },
        { status: 500 }
      );
    }

    await env.DB.prepare(
      `INSERT INTO tributes (name, country, message, approved)
       VALUES (?, ?, ?, 0)`
    ).bind(name, country, message).run();

    return Response.json({
      success: true,
      message: "Your tribute has been received for review. ❤️"
    });

  } catch (error) {
    return Response.json(
      { error: "Something went wrong. Please try again later." },
      { status: 500 }
    );
  }
}
