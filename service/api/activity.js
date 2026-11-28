// GET /api/activity?username=Syed-Asadullah-Nasir -> live activity card (SVG).
import { renderActivity, renderActivityFallback } from '../lib/activity.js';
import { fetchProfile } from '../lib/github.js';
import { rejectMethod, resolveUser, sendSvg, sendText } from '../lib/http.js';

// Last good result. Lives only as long as this serverless instance stays warm.
let lastGood = null;

export default async function handler(req, res) {
  if (rejectMethod(req, res)) return;
  const login = resolveUser(req);
  if (!login) return sendText(res, 404, 'Unknown username');
  try {
    const data = await fetchProfile(login, process.env.GITHUB_TOKEN);
    lastGood = data;
    sendSvg(req, res, renderActivity(data));
  } catch (err) {
    console.error(`[activity] ${err.message}`);
    sendSvg(req, res, lastGood ? renderActivity(lastGood, { stale: true }) : renderActivityFallback());
  }
}
