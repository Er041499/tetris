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
  if (req.method === 'GET') return res.status(200).send('neon-menu-1');
  if (req.method !== 'POST') return res.status(405).end();
  const started = Date.now();
  try {
    const u = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!Number.isSafeInteger(u?.update_id)) return res.status(400).send('Invalid update');
    // Telegram executes this method from the webhook response.
    // No Google Sheets request, no outbound bot request for the start menu.
    const m = u.message;
    if (m?.chat?.type === 'private' && Number.isSafeInteger(m.chat.id) &&
        /^\/(?:start|help|menu)(?:@\w+)?(?:\s|$)/i.test(m.text || '')) {
      console.log('private menu');
      return res.status(200).json({
        method: 'sendMessage',
        chat_id: m.chat.id,
        text: '🎮 NEON TETRIS\nВыбери действие:',
        reply_markup: {inline_keyboard: [
          [{text:'▶️ Играть',web_app:{url:'https://er041499.github.io/tetris/Tetris-Skins-FX/'}}],
          [{text:'🏆 Лидерборд',callback_data:'top'},{text:'📊 Мой результат',callback_data:'me'}]
        ]}
      });
    }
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
    if (!response.ok || !result.ok) {
      const reason = String(result.error || 'no_code').replace(/[^a-z_0-9]/gi,'').slice(0,40);
      console.warn('Apps Script status', response.status, reason);
      throw new Error();
    }
    return res.status(200).send('ok');
  } catch (_) {
    console.error('Apps Script delivery failed');
    return res.status(502).send('Delivery failed');
  } finally {
    console.log('Webhook duration ms', Date.now() - started);
  }
};
