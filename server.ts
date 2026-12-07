import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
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

function handleGeminiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Erreur inconnue';
  console.error('Gemini API error:', message);
  if (message === 'MISSING_API_KEY') {
    return res.status(503).json({
      error: "La clé API Google AI Studio (GEMINI_API_KEY) n'est pas encore configurée dans les secrets.",
      code: 'MISSING_API_KEY',
    });
  }
  const statusMatch = message.match(/\b(400|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  return res.status(status).json({
    error: "Impossible de joindre Google AI Studio pour le moment. Réessaie dans quelques instants ou utilise les séries intégrées hors-ligne.",
    details: message,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    const key = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      hasApiKey: Boolean(key && key !== 'MY_GEMINI_API_KEY'),
    });
  });

  // Generate an interactive homework quiz series (mix of QCM, Coche, Ecrire, Voix)
  app.post('/api/questions/generate', async (req, res) => {
    try {
      const { grade, subject, topic, count = 5, preferredTypes } = req.body as {
        grade: string;
        subject: string;
        topic?: string;
        count?: number;
        preferredTypes?: string[];
      };

      if (!grade || !subject) {
        return res.status(400).json({ error: 'Niveau et matière requis.' });
      }

      const safeCount = Math.min(Math.max(Number(count) || 5, 3), 8);
      const allowedTypes =
        Array.isArray(preferredTypes) && preferredTypes.length > 0
          ? preferredTypes.join(', ')
          : 'qcm, coche, ecrire, voix';

      const ai = getGeminiClient();

      const prompt = `Tu es un professeur bienveillant de l'Éducation Nationale française.
Crée exactement ${safeCount} questions pédagogiques, ludiques et adaptées au programme officiel français pour un élève en classe de ${grade}, dans la matière "${subject}"${topic ? ` sur le thème précis : "${topic}"` : ''}.

Répartis les questions parmi ces types : ${allowedTypes}.
Règles strictes par type :
- "qcm" : choix unique. Fournis exactement 4 options dans "options", et indique l'index (0 à 3) de la bonne réponse dans "correctIndex".
- "coche" : cases à cocher (plusieurs bonnes réponses possibles). Fournis 4 options dans "options", et indique les index (ex: [0, 2]) des bonnes réponses dans "correctIndices" (au moins 2 bonnes réponses).
- "ecrire" : l'élève doit taper une réponse courte (un mot, un nombre, une date, une courte expression). Mets "options": [] et fournis 1 à 3 variantes acceptées dans "acceptedAnswers" (ex: ["42", "quarante-deux"]).
- "voix" : l'élève répond à haute voix (calcul mental, définition simple, phrase à conjuguer, traduction courte en anglais). Mets "options": [] et fournis 1 à 4 formulations valides dans "acceptedAnswers".

Sois clair, sans piège inutile, encourageant dans "hint" (un indice utile sans donner la réponse) et pédagogique dans "explanation" (1 à 2 phrases simples).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  description: 'Un parmi: qcm, coche, ecrire, voix',
                },
                prompt: {
                  type: Type.STRING,
                  description: 'Énoncé clair de la question pour l’élève',
                },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '4 choix pour qcm ou coche, tableau vide pour ecrire ou voix',
                },
                correctIndex: {
                  type: Type.INTEGER,
                  description: 'Index 0..3 pour qcm, sinon 0',
                },
                correctIndices: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                  description: 'Liste des index corrects pour coche, sinon tableau vide',
                },
                acceptedAnswers: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Réponses acceptées pour ecrire ou voix',
                },
                hint: {
                  type: Type.STRING,
                  description: 'Petit indice bienveillant sans révéler la réponse',
                },
                explanation: {
                  type: Type.STRING,
                  description: 'Explication pédagogique courte après la réponse',
                },
              },
              required: [
                'type',
                'prompt',
                'options',
                'correctIndex',
                'correctIndices',
                'acceptedAnswers',
                'hint',
                'explanation',
              ],
            },
          },
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText) as Array<Record<string, unknown>>;

      const questions = parsed.map((q, idx) => ({
        id: `ai-${Date.now()}-${idx}`,
        grade,
        subject,
        topic: topic || subject,
        type: ['qcm', 'coche', 'ecrire', 'voix'].includes(String(q.type)) ? String(q.type) : 'qcm',
        prompt: String(q.prompt || ''),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
        correctIndices: Array.isArray(q.correctIndices) ? q.correctIndices.map(Number) : [],
        acceptedAnswers: Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.map(String) : [],
        hint: String(q.hint || ''),
        explanation: String(q.explanation || ''),
        isAiGenerated: true,
      }));

      res.json({ questions });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // Smart evaluation of written or spoken answers
  app.post('/api/questions/evaluate', async (req, res) => {
    try {
      const { grade, subject, questionPrompt, expectedAnswers, userAnswer, mode } = req.body as {
        grade: string;
        subject: string;
        questionPrompt: string;
        expectedAnswers: string[];
        userAnswer: string;
        mode: 'ecrire' | 'voix';
      };

      if (!questionPrompt || !userAnswer) {
        return res.status(400).json({ error: 'Question et réponse requises.' });
      }

      const ai = getGeminiClient();

      const prompt = `Tu corriges la réponse d'un élève de ${grade} en ${subject}.
Mode de réponse : ${mode === 'voix' ? 'dictée vocale (tolère les homophones de transcription vocale ou petits mots autour comme "c\'est" ou "la réponse est")' : 'réponse écrite'}.
Question : "${questionPrompt}"
Réponses attendues : ${JSON.stringify(expectedAnswers)}
Réponse de l'élève : "${userAnswer}"

Évalue si l'élève a compris et donné la bonne réponse sur le fond.
Réponds en JSON avec :
- "isCorrect" : boolean (true si juste ou équivalent valide, false sinon)
- "feedback" : 1 à 2 phrases encourageantes en français adaptées à un élève de ${grade}, expliquant pourquoi c'est juste ou comment corriger.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isCorrect: { type: Type.BOOLEAN },
              feedback: { type: Type.STRING },
            },
            required: ['isCorrect', 'feedback'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        isCorrect?: boolean;
        feedback?: string;
      };

      res.json({
        isCorrect: Boolean(parsed.isCorrect),
        feedback: parsed.feedback || 'Merci pour ta réponse !',
      });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // Audio transcription fallback for older Android devices (Huawei ALE-L21)
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType, subject } = req.body as {
        audioBase64: string;
        mimeType?: string;
        subject?: string;
      };

      if (!audioBase64) {
        return res.status(400).json({ error: 'Audio manquant.' });
      }

      const ai = getGeminiClient();
      const langHint =
        subject === 'Anglais'
          ? 'Transcris exactement ce que dit l’élève (en anglais ou français selon ce qu’il prononce), uniquement le texte parlé sans commentaire.'
          : 'Transcris exactement en français ce que dit l’élève (y compris les nombres en chiffres si c’est un calcul), uniquement le texte parlé sans commentaire.';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'audio/webm',
                data: audioBase64,
              },
            },
            { text: langHint },
          ],
        },
      });

      res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // Guided homework helper ("Coup de pouce devoirs")
  app.post('/api/homework/help', async (req, res) => {
    try {
      const { grade, subject, problemText, mode } = req.body as {
        grade: string;
        subject: string;
        problemText: string;
        mode: 'hint' | 'explain';
      };

      if (!problemText || !grade) {
        return res.status(400).json({ error: 'Énoncé et niveau requis.' });
      }

      const ai = getGeminiClient();

      const instruction =
        mode === 'hint'
          ? `Tu aides un élève de ${grade} en ${subject} sans faire le devoir à sa place. Donne-lui la méthode étape par étape et un premier indice concret pour qu'il trouve lui-même la solution.`
          : `Tu es un professeur particulier patient pour un élève de ${grade} en ${subject}. Explique clairement la notion derrière ce devoir, montre un mini-exemple similaire résolu, puis guide l'élève vers la réponse de son exercice.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Voici le devoir de l'élève :\n"${problemText}"`,
        config: {
          systemInstruction: `${instruction} Utilise des phrases courtes, claires, faciles à lire sur un petit écran de téléphone. Pas de jargon compliqué.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: (response.text ?? '').trim() });
    } catch (err) {
      handleGeminiError(res, err);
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
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cahier Malin server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
