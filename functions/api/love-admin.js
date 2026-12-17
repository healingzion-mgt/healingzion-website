const ADMIN_KEY = 'ZionAdmin2026';

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (url.searchParams.get('key') !== ADMIN_KEY) {
    return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const { results: users } = await env.DB.prepare(
      'SELECT id, name, whatsapp, email, has_business, business_name, ref_code, total_points, referred_by, created_at FROM love_users ORDER BY total_points DESC'
    ).all();
    const { results: proofs } = await env.DB.prepare(
      `SELECT id, ref_code, type, screenshot_url, status, created_at FROM love_proofs WHERE status = 'pending' ORDER BY created_at ASC`
    ).all();
    const { results: hires } = await env.DB.prepare(
      `SELECT id, ref_code, customer_name, service_booked, status, created_at FROM love_hires WHERE status = 'pending' ORDER BY created_at ASC`
    ).all();
    const { results: prizes } = await env.DB.prepare(
      `SELECT id, ref_code, prize_name, status, created_at FROM love_prizes WHERE status = 'pending' ORDER BY created_at ASC`
    ).all();
    return Response.json({ success: true, users, proofs, hires, prizes });
  } catch (err) {
    return Response.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    if (body.key !== ADMIN_KEY) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    if (body.action === 'approve_proof') {
      await env.DB.prepare(`UPDATE love_proofs SET status = 'approved' WHERE id = ?`).bind(body.id).run();
      const proof = await env.DB.prepare('SELECT ref_code FROM love_proofs WHERE id = ?').bind(body.id).first();
      if (proof) await env.DB.prepare('UPDATE love_users SET total_points = total_points + 5 WHERE ref_code = ?').bind(proof.ref_code).run();
    } else if (body.action === 'reject_proof') {
      await env.DB.prepare(`UPDATE love_proofs SET status = 'rejected' WHERE id = ?`).bind(body.id).run();
    } else if (body.action === 'confirm_hire') {
      await env.DB.prepare(`UPDATE love_hires SET status = 'confirmed', points_awarded = 50 WHERE id = ?`).bind(body.id).run();
      const hire = await env.DB.prepare('SELECT ref_code FROM love_hires WHERE id = ?').bind(body.id).first();
      if (hire) await env.DB.prepare('UPDATE love_users SET total_points = total_points + 50 WHERE ref_code = ?').bind(hire.ref_code).run();
    } else if (body.action === 'mark_prize_sent') {
      await env.DB.prepare(`UPDATE love_prizes SET status = 'sent' WHERE id = ?`).bind(body.id).run();
    } else if (body.action === 'add_prize') {
      await env.DB.prepare('INSERT INTO love_prizes (ref_code, prize_name) VALUES (?, ?)').bind(body.ref_code, body.prize_name).run();
    } else {
      return Response.json({ success: false, error: 'Unknown action' }, { status: 400 });
    }

    return Response.json({ success: true });
  } catch (err) {
    return Response.json({ success: false, error: 'Server error' }, { status: 500 });
  }
        }
