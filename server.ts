import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface IpaResult {
  ipa: string;
  posUsed: string;
  note: string;
}

const ipaCache = new Map<string, IpaResult>();

function normalizePosForPrompt(pos: string): string {
  const clean = pos.trim().toLowerCase();
  if (!clean) return 'most common part of speech';
  const map: Record<string, string> = {
    'v': 'verb',
    'v.': 'verb',
    'verb': 'verb',
    'n': 'noun',
    'n.': 'noun',
    'noun': 'noun',
    'adj': 'adjective',
    'adj.': 'adjective',
    'adjective': 'adjective',
    'adv': 'adverb',
    'adv.': 'adverb',
    'adverb': 'adverb',
    'prep': 'preposition',
    'prep.': 'preposition',
    'conj': 'conjunction',
    'conj.': 'conjunction',
    'phr.': 'phrase',
    'phrase': 'phrase',
    'phr. v.': 'phrasal verb',
    'idiom': 'idiom',
    'pron.': 'pronoun',
  };
  return map[clean] || pos.trim();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.post('/api/ipa', async (req, res) => {
    const rawWord = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
    const rawPos = typeof req.body?.pos === 'string' ? req.body.pos.trim() : '';

    if (!rawWord) {
      res.status(400).json({ error: 'Vui lòng nhập từ vựng trước.' });
      return;
    }

    if (rawWord.length > 80 || rawPos.length > 30) {
      res.status(400).json({ error: 'Từ hoặc từ loại quá dài.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY để tự động tra phiên âm IPA.',
      });
      return;
    }

    const cacheKey = `${rawWord.toLowerCase()}||${rawPos.toLowerCase()}`;
    const cached = ipaCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const posLabel = normalizePosForPrompt(rawPos);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        system_instruction: [
          'You are a phonetics specialist providing General American (US) IPA transcriptions strictly following the Cambridge Dictionary US notation style.',
          'Formatting rules (Cambridge Dictionary US):',
          '- Enclose the transcription in forward slashes, e.g. /pəˈspoʊn/ or /ˈrek.ɚd/.',
          '- Use syllable dots (.) between syllables inside a word.',
          '- Use primary stress ˈ and secondary stress ˌ right before the stressed syllable.',
          '- Use American English vowel and consonant symbols matching Cambridge US: ɚ (unstressed -er), ɝː (stressed -er/-ur/-ir), oʊ, eɪ, aɪ, aʊ, ɔɪ, ɑː, ɔː, æ, ɛ or e (Cambridge uses e for dress, e.g. /ˈrek.ɚd/), ɪ, iː, ʊ, uː, ʌ, ə, and flap t as t̬ where Cambridge US writes it (e.g. /ˈwɑː.t̬ɚ/, /ˌkɑːm.pləˈmen.t̬ɚ.i/).',
          '- Pay strict attention to heteronyms / stress shifts based on part of speech (e.g. record noun /ˈrek.ɚd/ vs verb /rɪˈkɔːrd/; present noun/adj /ˈprez.ənt/ vs verb /prɪˈzent/; contract noun /ˈkɑːn.trækt/ vs verb /kənˈtrækt/; project noun /ˈprɑː.dʒekt/ vs verb /prəˈdʒekt/; conduct noun /ˈkɑːn.dʌkt/ vs verb /kənˈdʌkt/).',
          '- For multi-word phrases, give full US IPA separated by spaces.',
          '- Keep "note" very brief (max 14 words) in natural Vietnamese ONLY when there is a helpful pronunciation tip (e.g., stress differs between noun and verb, silent letter, or flap t). Otherwise return an empty string "".',
        ].join('\n'),
        input: `Word or phrase: "${rawWord}"\nPart of speech: "${posLabel}"\nReturn the Cambridge Dictionary US IPA transcription.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              ipa: {
                type: 'string',
                description: 'US IPA transcription enclosed in slashes following Cambridge Dictionary US conventions.',
              },
              note: {
                type: 'string',
                description: 'Optional short pronunciation note in Vietnamese (empty string if none).',
              },
            },
            required: ['ipa', 'note'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Không nhận được kết quả phiên âm. Vui lòng thử lại.' });
        return;
      }

      const parsed = JSON.parse(rawText) as { ipa?: string; note?: string };
      let ipa = (parsed.ipa || '').trim();
      if (ipa && !ipa.startsWith('/')) ipa = `/${ipa}`;
      if (ipa && !ipa.endsWith('/')) ipa = `${ipa}/`;

      if (!ipa) {
        res.status(502).json({ error: 'Không tìm thấy phiên âm phù hợp cho từ này.' });
        return;
      }

      const result: IpaResult = {
        ipa,
        posUsed: rawPos || posLabel,
        note: (parsed.note || '').trim(),
      };

      if (ipaCache.size > 500) {
        const firstKey = ipaCache.keys().next().value;
        if (firstKey) ipaCache.delete(firstKey);
      }
      ipaCache.set(cacheKey, result);
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[/api/ipa] error:', msg);
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
        res.status(403).json({
          error: 'Khóa Gemini API chưa hợp lệ. Vui lòng kiểm tra trong mục Settings > Secrets.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({
          error: 'Đã chạm giới hạn lượt tra cứu tạm thời. Vui lòng thử lại sau ít giây.',
        });
        return;
      }
      res.status(500).json({ error: 'Chưa thể tra phiên âm lúc này. Bạn có thể thử lại hoặc tự nhập.' });
    }
  });

  app.post('/api/mnemonic', async (req, res) => {
    const rawWord = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
    const rawPos = typeof req.body?.pos === 'string' ? req.body.pos.trim() : '';
    const rawMeaning = typeof req.body?.meaning === 'string' ? req.body.meaning.trim() : '';
    const previous = typeof req.body?.previous === 'string' ? req.body.previous.trim() : '';

    if (!rawWord) {
      res.status(400).json({ error: 'Vui lòng nhập từ vựng trước.' });
      return;
    }

    if (rawWord.length > 80 || rawMeaning.length > 200) {
      res.status(400).json({ error: 'Nội dung quá dài.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY để tự động tạo mẹo nhớ gốc từ.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        system_instruction: [
          'Bạn là chuyên gia từ nguyên và gốc từ tiếng Anh (Etymology) cho người Việt luyện thi TOEIC.',
          'Chỉ dùng phương pháp MẸO NHỚ GỐC TỪ (tiền tố / gốc từ Latin-Hy Lạp / hậu tố).',
          'TUYỆT ĐỐI KHÔNG dùng mẹo nhớ theo âm giống tiếng Việt hay chơi chữ đồng âm.',
          'Hãy viết đúng 1 câu ngắn gọn (tối đa 28 từ), tách rõ từng thành phần gốc từ viết hoa + nghĩa ngắn + mũi tên "→" nối sang nghĩa tiếng Việt.',
          'Ví dụ mẫu: POST (sau) + PONE (đặt) → đặt lịch ra phía sau = trì hoãn.',
          'Nếu từ không tách được tiền tố/hậu tố rõ ràng, hãy nêu ngắn gọn gốc từ chính (hoặc họ từ quen thuộc cùng gốc) và nghĩa gốc.',
          'Không dùng lời chào, không dùng ký tự markdown (** hay *).',
        ].join('\n'),
        input: [
          `Từ: "${rawWord}"`,
          rawPos ? `Từ loại: "${rawPos}"` : '',
          rawMeaning ? `Nghĩa tiếng Việt: "${rawMeaning}"` : '',
          previous ? `Hãy trình bày lại một góc nhìn gốc từ/họ từ khác với gợi ý cũ này: "${previous}"` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              method: {
                type: 'string',
                description: 'Always "Gốc từ".',
              },
              mnemonic: {
                type: 'string',
                description: 'One concise Vietnamese word-root mnemonic breaking down prefix/root/suffix (max 28 words, no markdown).',
              },
            },
            required: ['method', 'mnemonic'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Không nhận được mẹo nhớ. Vui lòng thử lại.' });
        return;
      }

      const parsed = JSON.parse(rawText) as { method?: string; mnemonic?: string };
      const mnemonic = (parsed.mnemonic || '').trim();
      if (!mnemonic) {
        res.status(502).json({ error: 'Không tạo được mẹo nhớ phù hợp.' });
        return;
      }

      res.json({
        method: (parsed.method || 'Mẹo nhớ').trim(),
        mnemonic,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[/api/mnemonic] error:', msg);
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
        res.status(403).json({
          error: 'Khóa Gemini API chưa hợp lệ. Vui lòng kiểm tra trong mục Settings > Secrets.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({
          error: 'Đã chạm giới hạn lượt tạo tạm thời. Vui lòng thử lại sau ít giây.',
        });
        return;
      }
      res.status(500).json({ error: 'Chưa thể tạo mẹo nhớ lúc này. Bạn có thể tự nhập theo hướng dẫn.' });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    // HMR is disabled in this environment; serve a lightweight /@vite/client shim
    // so CSS style injection (updateStyle/removeStyle) works with zero failing WebSockets.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    decline: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const parts = url.split('#');
  const base = parts[0];
  const hash = parts.length > 1 ? '#' + parts.slice(1).join('#') : '';
  const qIndex = base.indexOf('?');
  if (qIndex === -1) return base + '?' + queryToInject + hash;
  return base.slice(0, qIndex) + '?' + queryToInject + '&' + base.slice(qIndex + 1) + hash;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Flow & Grow Error Log server running on http://localhost:${PORT}`);
  });
}

startServer();
