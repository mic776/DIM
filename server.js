import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '2mb' }));

const publicDir = path.join(__dirname, 'public');
app.use('/media', express.static(path.join(publicDir, 'media')));
app.use(express.static(publicDir));

const BAD_WORDS = [
  /\bхуй\b/i,
  /\bпизд/i,
  /\bбля\b/i,
  /\bеб[а-я]*\b/i,
  /\bсука\b/i,
  /\bмудак\b/i,
  /\bмат\b/i,
  /\bидиот\b/i,
  /\bшлюх\b/i,
  /\bfuck\b/i,
  /\bshit\b/i,
  /\bbitch\b/i,
  /\bass\b/i,
  /\bidiot\b/i,
];

function containsBadWords(text = '') {
  return BAD_WORDS.some((re) => re.test(text));
}

function listMedia(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => !f.startsWith('.'))
    .filter((f) => /\.(mp3|wav|ogg|mp4|webm|jpg|jpeg|png|gif)$/i.test(f))
    .map((f) => f);
}

app.get('/api/media', (req, res) => {
  const type = req.query.type;
  const map = {
    music: 'music',
    videos: 'videos',
    photos: 'photos',
  };
  if (!map[type]) {
    return res.status(400).json({ error: 'unknown type' });
  }
  const dir = path.join(publicDir, 'media', map[type]);
  const files = listMedia(dir);
  return res.json({ files: files.map((f) => `/media/${map[type]}/${f}`) });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body || {};
    const last = Array.isArray(messages) ? messages[messages.length - 1] : null;
    if (!last || typeof last.content !== 'string') {
      return res.status(400).json({ error: 'invalid messages' });
    }

    if (containsBadWords(last.content)) {
      return res.json({
        reply:
          'Похоже, в сообщении есть грубые слова. Я хочу помочь, но давай сформулируем иначе и без мата.',
      });
    }

    const gigaAuthUrl =
      process.env.GIGACHAT_AUTH_URL ||
      'https://ngw.devices.sberbank.ru:9443/api/v2/oauth';
    const gigaApiUrl =
      process.env.GIGACHAT_API_URL ||
      'https://gigachat.devices.sberbank.ru/api/v1/chat/completions';
    const authKey = process.env.GIGACHAT_AUTH_KEY;
    const clientId = process.env.GIGACHAT_CLIENT_ID;
    const clientSecret = process.env.GIGACHAT_CLIENT_SECRET;
    const scope = process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS';

    if (!authKey && (!clientId || !clientSecret)) {
      return res.json({
        reply:
          'Сервис психолога временно недоступен. Администратор не настроил ключи доступа. Попробуй позже.',
      });
    }

    const rqUid = crypto.randomUUID();
    const authHeader = authKey
      ? `Bearer ${authKey}`
      : 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const authResp = await fetch(gigaAuthUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        RqUID: rqUid,
        Authorization: authHeader,
      },
      body: new URLSearchParams({
        scope,
      }),
    });

    if (!authResp.ok) {
      const text = await authResp.text();
      return res.status(502).json({ error: 'auth_failed', details: text });
    }

    const authData = await authResp.json();
    const token = authData.access_token;

    const systemPrompt =
      'Ты — бережный и внимательный психолог для школьников. Давай мягкие, практичные советы, поддерживай, задавай уточняющие вопросы. Не поощряй вред и опасные действия. Если вопрос неподобающий, попроси переформулировать.';

    const payload = {
      model: process.env.GIGACHAT_MODEL || 'GigaChat',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: 700,
    };

    const chatResp = await fetch(gigaApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!chatResp.ok) {
      const text = await chatResp.text();
      return res.status(502).json({ error: 'chat_failed', details: text });
    }

    const chatData = await chatResp.json();
    const reply =
      chatData.choices?.[0]?.message?.content ||
      'Мне важно тебя поддержать. Скажи чуть подробнее, что случилось?';

    return res.json({ reply });
  } catch (err) {
    return res.status(500).json({ error: 'server_error' });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
