export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const refCode = (body.ref_code || '').trim().toUpperCase();
    if (!refCode) return Response.json({ counted: false });

    const user = await env.DB.prepare('SELECT ref_code FROM love_users WHERE ref_code = ?').bind(refCode).first();
    if (!user) return Response.json({ counted: false });

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

    const recent = await env.DB.prepare(
      `SELECT id FROM love_clicks WHERE ref_code = ? AND ip = ? AND created_at >= datetime('now', '-1 hour')`
    ).bind(refCode, ip).first();

    if (recent) return Response.json({ counted: false, reason: 'already_counted_this_hour' });

    await env.DB.prepare('INSERT INTO love_clicks (ref_code, ip) VALUES (?, ?)').bind(refCode, ip).run();
    await env.DB.prepare('UPDATE love_users SET total_points = total_points + 1 WHERE ref_code = ?').bind(refCode).run();

    return Response.json({ counted: true });
  } catch (err) {
    return Response.json({ counted: false });
  }
}
