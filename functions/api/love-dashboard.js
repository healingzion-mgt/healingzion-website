export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    const url = new URL(request.url);
    const code = (url.searchParams.get('code') || '').trim().toUpperCase();
    if (!code) return Response.json({ success: false, error: 'Missing code' }, { status: 400 });

    const user = await env.DB.prepare(
      'SELECT name, ref_code, total_points FROM love_users WHERE ref_code = ?'
    ).bind(code).first();

    if (!user) return Response.json({ success: false, error: 'Code not found' }, { status: 404 });

    const clicks = await env.DB.prepare(
      'SELECT COUNT(*) as c FROM love_clicks WHERE ref_code = ?'
    ).bind(code).first();

    const referrals = await env.DB.prepare(
      'SELECT COUNT(*) as c FROM love_users WHERE referred_by = ?'
    ).bind(code).first();

    const hires = await env.DB.prepare(
      `SELECT COUNT(*) as c FROM love_hires WHERE ref_code = ? AND status = 'confirmed'`
    ).bind(code).first();

    const followApproved = await env.DB.prepare(
      `SELECT COUNT(*) as c FROM love_proofs WHERE ref_code = ? AND type = 'follow' AND status = 'approved'`
    ).bind(code).first();

    return Response.json({
      success: true,
      name: user.name,
      ref_code: user.ref_code,
      total_points: user.total_points,
      clicks: clicks.c,
      referrals: referrals.c,
      hires: hires.c,
      follow_approved: followApproved.c > 0
    });
  } catch (err) {
    return Response.json({ success: false, error: 'Server error' }, { status: 500 });
  }
      }
