import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Optional server-side structured LLM sentiment classification endpoint
app.post('/api/analyze-review', async (req, res) => {
  try {
    const reviewText = String(req.body?.text ?? '').trim();
    if (!reviewText) {
      return res.status(400).json({ error: 'Review text is required.' });
    }
    if (reviewText.length > 4000) {
      return res.status(400).json({ error: 'Review text exceeds 4,000 character limit.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable LLM-assisted sentiment analysis.',
      });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Analyze this patient healthcare service-experience review (operational service quality only; do NOT infer any medical diagnosis):\n\n"""${reviewText}"""`,
      system_instruction:
        'You are a healthcare operations text analytics classifier. Return structured JSON strictly matching the schema. Do not make medical diagnoses or clinical claims. Pick only topics from: Doctor Behaviour, Nursing Services, Waiting Time, Hospital Cleanliness, Billing and Costs, Appointment Management, Staff Responsiveness, Treatment Experience, Infrastructure.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sentimentLabel: { type: 'string', enum: ['Positive', 'Neutral', 'Negative'] },
            sentimentScore: {
              type: 'number',
              description: 'Continuous polarity score between -1.00 and 1.00',
            },
            topics: {
              type: 'array',
              items: { type: 'string' },
              description: 'Applicable operational healthcare service topics',
            },
            rationale: {
              type: 'string',
              description: 'Concise 1-sentence justification referencing service cues only',
            },
          },
          required: ['sentimentLabel', 'sentimentScore', 'topics', 'rationale'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    // LLM outputs are uncalibrated — never invent probability confidence scores
    return res.json({
      sentimentLabel: parsed.sentimentLabel,
      sentimentScore: Math.max(-1, Math.min(1, Number(parsed.sentimentScore ?? 0))),
      confidenceScore: null,
      topics: Array.isArray(parsed.topics) ? parsed.topics : ['Treatment Experience'],
      rationale: String(parsed.rationale ?? ''),
      model: 'Gemini LLM (Structured JSON)',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('[analyze-review] error:', message);
    return res.status(502).json({ error: `LLM sentiment request failed: ${message}` });
  }
});

// Optional server-side executive narrative generator from aggregated metrics
app.post('/api/generate-report', async (req, res) => {
  try {
    const summaryPayload = req.body?.analytics;
    if (!summaryPayload || typeof summaryPayload !== 'object') {
      return res.status(400).json({ error: 'Aggregated analytics object is required.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI-polished executive narratives.',
      });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Write a concise, objective healthcare operations executive brief (250–350 words, plain Markdown) based ONLY on these aggregated service-experience metrics:\n\n${JSON.stringify(summaryPayload, null, 2)}`,
      system_instruction:
        'You are a senior healthcare operations data analyst. Write clearly for hospital administrators. Never invent numbers absent from the JSON payload. Emphasize that this analyzes patient service experience, not medical diagnoses. Include: 1) Overall takeaway, 2) Key strengths, 3) Priority bottlenecks, 4) Next-quarter operational actions.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    return res.json({
      narrative: interaction.output_text?.trim() || '',
      generatedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('[generate-report] error:', message);
    return res.status(502).json({ error: `Report generation failed: ${message}` });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CarePulse Analytics running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
