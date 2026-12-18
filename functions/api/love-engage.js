function normalizeIp(request) {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const refCode = (body.ref_code || '').trim().toUpperCase();
    const email = (body.email || '').trim();

    if (!refCode || !email || !email.includes('@')) {
      return Response.json({ success: false, error: 'Valid email required' }, { status: 400 });
    }

    const user = await env.DB.prepare('SELECT ref_code FROM love_users WHERE ref_code = ?').bind(refCode).first();
    if (!user) return Response.json({ success: false, error: 'Invalid referral code' }, { status: 404 });

    const ip = normalizeIp(request);

    const recent = await env.DB.prepare(
      `SELECT id FROM love_clicks WHERE ref_code = ? AND ip = ? AND created_at >= datetime('now', '-1 hour')`
    ).bind(refCode, ip).first();

    if (recent) {
      return Response.json({ success: true, counted: false, reason: 'already_counted_this_hour' });
    }

    await env.DB.prepare('INSERT INTO love_subscribers (email, ref_code) VALUES (?, ?)').bind(email, refCode).run();
    await env.DB.prepare('INSERT INTO love_clicks (ref_code, ip) VALUES (?, ?)').bind(refCode, ip).run();
    await env.DB.prepare('UPDATE love_users SET total_points = total_points + 1 WHERE ref_code = ?').bind(refCode).run();

    return Response.json({ success: true, counted: true });
  } catch (err) {
    return Response.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
