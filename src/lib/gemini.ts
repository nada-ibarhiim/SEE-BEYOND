import { GoogleGenAI } from '@google/genai';

function requireGeminiKey(): string {
  const key = process.env['GEMINI_API_KEY'];
  if (!key || !key.trim()) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    );
  }
  return key.trim();
}

let _aiClient: GoogleGenAI | null = null;
let _ttsAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = requireGeminiKey();
  if (!_aiClient) {
    _aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return _aiClient;
}

function getTtsAiClient(): GoogleGenAI {
  const apiKey = requireGeminiKey();
  if (!_ttsAiClient) {
    _ttsAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return _ttsAiClient;
}

export async function extractTextWithGemini(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
}): Promise<string> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64Data,
          },
        },
        {
          text: `Perform accurate OCR and extract all readable text from "${params.fileName}". Preserve headings, bullet points, dosages/dates, and paragraph order cleanly so it can be read aloud naturally by a screen reader. Do not add commentary or markdown code fences—return only the extracted text.`,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are an accessibility OCR engine for blind and low-vision users. Output clean, verbatim, well-structured text ready for speech synthesis.',
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('No readable text could be extracted from this file.');
  }
  return text;
}

export async function analyzeImageWithGemini(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
  question?: string;
}): Promise<string> {
  const ai = getAiClient();
  const prompt = params.question?.trim()
    ? `Answer this user question about the image clearly and concisely for a blind or low-vision user: "${params.question.trim()}". Describe spatial layout, visible text, colors, or safety-relevant details if helpful.`
    : `Provide a clear, vivid, structured visual description of "${params.fileName}" for a blind or low-vision user. Cover: 1) Main subject and scene setting, 2) Key objects and spatial layout (foreground, background, left/right), 3) Colors, lighting, and any visible text or labels.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64Data,
          },
        },
        {
          text: prompt,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are SEE BEYOND AI Vision, an assistive visual interpreter for blind and visually impaired users. Be accurate, descriptive, calm, and avoid speculating about anything not visible in the image.',
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('AI Vision could not generate a description for this image.');
  }
  return text;
}

export async function generateSpeechWithGemini(params: {
  text: string;
  voiceName?: string;
}): Promise<{ base64Audio: string; mimeType: string }> {
  const ttsAi = getTtsAiClient();
  const cleanText = params.text.trim().slice(0, 3500);
  if (!cleanText) {
    throw new Error('Text is required for speech generation.');
  }

  const femaleVoices = ['Kore', 'Zephyr'];
  const selectedVoice = femaleVoices.includes(params.voiceName || '')
    ? params.voiceName!
    : 'Kore';
  const isArabic = /[\u0600-\u06FF]/.test(cleanText);

  const interaction = await ttsAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: cleanText,
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Warm, clear, friendly female accessibility narrator',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: isArabic ? 'ar-EG' : 'en-US',
          voice: selectedVoice,
        },
      ],
    },
    store: false,
  });

  const base64Audio = interaction.output_audio?.data;

  if (!base64Audio) {
    throw new Error('Speech synthesis did not return audio data.');
  }

  return {
    base64Audio,
    mimeType: 'audio/wav',
  };
}
