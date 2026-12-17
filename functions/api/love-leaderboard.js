export async function onRequestGet(context) {
  const { env } = context;
  try {
    const { results } = await env.DB.prepare(
      'SELECT name, total_points FROM love_users ORDER BY total_points DESC LIMIT 10'
    ).all();
    return Response.json({ success: true, leaderboard: results });
  } catch (err) {
    return Response.json({ success: false, leaderboard: [] });
  }
}
