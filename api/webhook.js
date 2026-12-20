const APPS_URL = 'https://script.google.com/macros/s/AKfycbzppH9GrMwhwVgBG_ERQmmR79-mQADVjsRW0pwkoB-kaiP-qnWIWJUCbm1vM-OY2WnKZA/exec';
async function acknowledge(token, id) {
  try {
    const r = await fetch('https://api.telegram.org/bot' + token + '/answerCallbackQuery', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({callback_query_id: id}), signal: AbortSignal.timeout(3000)
    });
    if (!r.ok) console.warn('Callback status', r.status);
  } catch (_) { console.warn('Callback request failed'); }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const started = Date.now();
  try {
    const u = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!Number.isSafeInteger(u?.update_id)) return res.status(400).send('Invalid update');
    const token = process.env.BOT_TOKEN?.trim();
    const id = u.callback_query?.id;
    const ackAtEdge = Boolean(token && id);
    const [response] = await Promise.all([
      fetch(process.env.APPS_URL || APPS_URL, {
        method: 'POST', headers: {'Content-Type':'text/plain'},
        body: JSON.stringify({...u, ackAtEdge}), redirect: 'follow'
      }),
      ackAtEdge ? acknowledge(token, id) : null
    ]);
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error();
    return res.status(200).send('ok');
  } catch (_) {
    console.error('Apps Script delivery failed');
    return res.status(502).send('Delivery failed');
  } finally {
    console.log('Webhook duration ms', Date.now() - started);
  }
};
