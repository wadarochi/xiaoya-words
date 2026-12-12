import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string };
  const rawMessage = errObj?.message || String(error);

  if (rawMessage === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      message: '未检测到 Gemini API Key，请在 Settings > Secrets 中配置后再试。',
    };
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || errObj?.status === 403) {
    return {
      status: 403,
      message: 'Gemini API 鉴权失败，请检查 Settings > Secrets 中的 API Key 配置。',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    return {
      status: 429,
      message: '当前 AI 请求额度暂时耗尽，请稍后重试。',
    };
  }
  return {
    status: 500,
    message: `AI 解析服务暂时不可用：${rawMessage.slice(0, 140)}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/word-assist', async (req, res) => {
    const word = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
    const meaning = typeof req.body?.meaning === 'string' ? req.body.meaning.trim() : '';
    const context = typeof req.body?.context === 'string' ? req.body.context.trim() : '';

    if (!word || word.length > 80) {
      res.status(400).json({ error: '请提供有效的英文单词（长度 1-80 字符）。' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = [
        `请为正在通过键盘背单词的中国学习者深度解析英文单词 "${word}"。`,
        meaning ? `已知中文释义：${meaning}` : '',
        context ? `所在词书/场景：${context}` : '',
        '要求：内容精炼实用、自然地道，适合在练习页面右侧快速扫读记忆。',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            '你是一位严谨且擅长启发记忆的英语词汇导师。请始终使用简体中文解释，例句使用地道自然的现代英语，严格按照 JSON Schema 输出，不要多余寒暄。',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mnemonic: {
                type: Type.STRING,
                description: '简明、好记的联想助记或场景画面记忆法（50-90字）。',
              },
              rootAnalysis: {
                type: Type.STRING,
                description: '词根词缀或构词拆分说明（若为原生基础词则说明其核心意象，40-80字）。',
              },
              usageTip: {
                type: Type.STRING,
                description: '常见搭配或易错用法提醒（40-80字）。',
              },
              examples: {
                type: Type.ARRAY,
                description: '2 到 3 个不同语境的高频实用例句。',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    en: { type: Type.STRING, description: '英文例句' },
                    zh: { type: Type.STRING, description: '自然中文翻译' },
                    scene: { type: Type.STRING, description: '简短场景标签，如 日常交流、职场邮件、学术写作' },
                  },
                  required: ['en', 'zh', 'scene'],
                },
              },
              synonyms: {
                type: Type.ARRAY,
                description: '2 到 3 个近义词及细微差别辨析。',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING, description: '近义词' },
                    nuance: { type: Type.STRING, description: '与目标词的语境或语气区别（20-45字）' },
                  },
                  required: ['word', 'nuance'],
                },
              },
            },
            required: ['mnemonic', 'rootAnalysis', 'usageTip', 'examples', 'synonyms'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI 返回内容为空，请重试。' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/article-grammar', async (req, res) => {
    const sentence = typeof req.body?.sentence === 'string' ? req.body.sentence.trim() : '';
    const articleTitle = typeof req.body?.articleTitle === 'string' ? req.body.articleTitle.trim() : '';

    if (!sentence || sentence.length > 600) {
      res.status(400).json({ error: '请提供有效的英文句子（长度 1-600 字符）。' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = [
        articleTitle ? `文章标题：${articleTitle}` : '',
        `需要精讲的英文句子：${sentence}`,
        '请进行清晰的主干结构拆解、核心语法点讲解以及关键词汇短语提炼。',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            '你是一位英语阅读与语法精讲导师。请用简体中文清晰拆解英语句子结构，重点突出、简练直白，严格按 JSON Schema 输出。',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translation: {
                type: Type.STRING,
                description: '自然准确的中文意译。',
              },
              structure: {
                type: Type.STRING,
                description: '句子主干与成分切分说明（主语 / 谓语 / 宾语 / 从句修饰关系）。',
              },
              grammarPoints: {
                type: Type.ARRAY,
                description: '1 到 3 个关键语法或表达亮点。',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: '语法点名称' },
                    explanation: { type: Type.STRING, description: '简明解释与在句中的作用' },
                  },
                  required: ['title', 'explanation'],
                },
              },
              keyVocabulary: {
                type: Type.ARRAY,
                description: '2 到 4 个值得记忆的关键词汇或固定搭配。',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING, description: '英文词或短语' },
                    meaning: { type: Type.STRING, description: '在本句中的准确含义' },
                  },
                  required: ['term', 'meaning'],
                },
              },
            },
            required: ['translation', 'structure', 'grammarPoints', 'keyVocabulary'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI 返回内容为空，请重试。' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TypeWords Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
