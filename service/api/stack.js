// GET /api/stack -> tech stack panel (SVG), built from stack.json at deploy time.
import stack from '../lib/stack.generated.js';
import { rejectMethod, sendSvg } from '../lib/http.js';
import { renderStack } from '../lib/stack.js';

const svg = renderStack(stack); // the data only changes on deploy, so render once per instance

export default function handler(req, res) {
  if (rejectMethod(req, res)) return;
  sendSvg(req, res, svg, { maxAge: 3600, sMaxAge: 3600 });
}
