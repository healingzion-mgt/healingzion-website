function normalizePhone(raw) {
  let digits = (raw || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '234' + digits.slice(1);
  if (digits.startsWith('234') === false && digits.length === 10) digits = '234' + digits;
  return digits;
}

async function generateRefCode(env, name) {
  const base = (name || 'USER').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 6) || 'USER';
  for (let i = 0; i < 10; i++) {
    const code = base + Math.floor(100 + Math.random() * 900);
    const existing = await env.DB.prepare('SELECT id FROM love_users WHERE ref_code = ?').bind(code).first();
    if (!existing) return code;
  }
  return base + Date.now().toString().slice(-4);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const name = (body.name || '').trim();
    const whatsapp = normalizePhone(body.whatsapp);
    const email = (body.email || '').trim();
    const hasBusiness = body.has_business ? 1 : 0;
    const businessName = (body.business_name || '').trim();
    const businessDesc = (body.business_desc || '').trim();
    const refFrom = (body.ref || '').trim().toUpperCase();

    if (!name || whatsapp.length < 10) {
      return Response.json({ success: false, error: 'Name and a valid WhatsApp number are required.' }, { status: 400 });
    }

    const existing = await env.DB.prepare('SELECT ref_code FROM love_users WHERE whatsapp = ?').bind(whatsapp).first();
    if (existing) {
      return Response.json({
        success: true,
        ref_code: existing.ref_code,
        personal_link: `https://healingzion.net/?ref=${existing.ref_code}`,
        already_joined: true
      });
    }

    const refCode = await generateRefCode(env, name);
    let referredBy = null;
    if (refFrom) {
      const referrer = await env.DB.prepare('SELECT ref_code FROM love_users WHERE ref_code = ?').bind(refFrom).first();
      if (referrer) referredBy = referrer.ref_code;
    }

    await env.DB.prepare(
      `INSERT INTO love_users (name, whatsapp, email, has_business, business_name, business_desc, ref_code, referred_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(name, whatsapp, email, hasBusiness, businessName, businessDesc, refCode, referredBy).run();

    if (referredBy) {
      await env.DB.prepare('UPDATE love_users SET total_points = total_points + 10 WHERE ref_code = ?').bind(referredBy).run();
    }

    return Response.json({
      success: true,
      ref_code: refCode,
      personal_link: `https://healingzion.net/?ref=${refCode}`
    });
  } catch (err) {
    return Response.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
