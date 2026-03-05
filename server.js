import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

// Ensure outbound calls to GigaChat don't go through a stale local proxy.
delete process.env.HTTPS_PROXY;
delete process.env.https_proxy;
delete process.env.HTTP_PROXY;
delete process.env.http_proxy;
process.env.NO_PROXY = 'ngw.devices.sberbank.ru,gigachat.devices.sberbank.ru';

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

function runPythonGigaChat(payload) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, 'gigachat_client.py');
    const child = spawn('python3', [scriptPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code !== 0) {
        return reject(
          new Error(
            `python_exit_${code}: ${stderr.trim() || 'no stderr output'}`
          )
        );
      }
      try {
        const parsed = JSON.parse(stdout);
        if (parsed.error) {
          return reject(
            new Error(parsed.details || parsed.error || 'python_error')
          );
        }
        return resolve(parsed.reply);
      } catch (err) {
        return reject(
          new Error(`bad_json: ${err.message}; stdout=${stdout.trim()}`)
        );
      }
    });

    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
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

    const systemPrompt = 'Ты психолог, отвечай нормально';
    const reply = await runPythonGigaChat({
      system_prompt: systemPrompt,
      messages,
    });
    return res.json({ reply });
  } catch (err) {
    console.error('Chat API error:', err);
    return res.status(502).json({
      error: 'chat_failed',
      details: err?.message || String(err),
    });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
});
