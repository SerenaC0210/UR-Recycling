import { buildSystemPrompt } from '../data/chatContext';

export type ChatTurn = {
  role: 'user' | 'assistant';
  text: string;
};

const apiKey = process.env.EXPO_PUBLIC_OPENAI_API_KEY ?? '';
const baseURL =
  process.env.EXPO_PUBLIC_OPENAI_BASE_URL ?? 'https://api.openai.com/v1';
const model = process.env.EXPO_PUBLIC_OPENAI_MODEL ?? 'gpt-4o-mini';

type OpenAIChatResponse = {
  choices?: Array<{
    message?: { content?: string | null };
  }>;
  error?: { message?: string };
};

export async function askRecyclingChat(history: ChatTurn[]): Promise<string> {
  if (!apiKey) {
    throw new Error('Missing EXPO_PUBLIC_OPENAI_API_KEY in .env');
  }

  const res = await fetch(`${baseURL.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: buildSystemPrompt() },
        ...history.map((turn) => ({
          role: turn.role,
          content: turn.text,
        })),
      ],
    }),
  });

  const payload = (await res.json()) as OpenAIChatResponse;
  if (!res.ok) {
    throw new Error(payload.error?.message ?? `OpenAI error ${res.status}`);
  }

  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('Empty response from OpenAI');
  }
  return text;
}
