import { z } from 'zod';
import { FOOD_GROUPS, type FoodGroup } from '../types';
import { RESPONSE_SCHEMA, SYSTEM_PROMPT, userPrompt } from './aiPrompt';

/**
 * Google Gemini (generateContent REST API), called straight from the phone with the user's own key.
 * The key lives only in this device's localStorage — never in the code, the database or backups.
 */

const KEY_STORAGE = 'fittrack.ai.key';
const MODEL_STORAGE = 'fittrack.ai.model';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export const AI_MODELS = [
  // USD per 1M tokens (standard paid tier), from Google's pricing page, 2026-12.
  // "perPhoto" is a rough cost for one photo (~1.6k input tokens, ~0.5–2k output incl. thinking).
  { id: 'gemini-3.5-flash-lite', label: '3.5 Flash-Lite', hint: '最便宜、最快 · 有免费额度', perPhoto: '约 US$0.002 / 张', inPrice: 0.3, outPrice: 2.5, free: true },
  { id: 'gemini-helium', label: 'Gemini Helium', hint: '新一代，更准 · 有免费额度', perPhoto: '约 US$0.01–0.02 / 张', inPrice: 1.5, outPrice: 7.5, free: true },
  { id: 'gemini-4-neon', label: 'Gemini Neon', hint: '最准（前沿级）· 没有免费额度，要开付费', perPhoto: '约 US$0.02–0.04 / 张', inPrice: 3, outPrice: 15, free: false },
] as const;
export const DEFAULT_MODEL = AI_MODELS[0].id;

export interface AiConfig {
  apiKey: string;
  model: string;
}

export function getAiConfig(): AiConfig {
  try {
    return { apiKey: localStorage.getItem(KEY_STORAGE) ?? '', model: localStorage.getItem(MODEL_STORAGE) || DEFAULT_MODEL };
  } catch {
    return { apiKey: '', model: DEFAULT_MODEL };
  }
}

export function saveAiConfig(c: Partial<AiConfig>) {
  if (c.apiKey !== undefined) localStorage.setItem(KEY_STORAGE, c.apiKey.trim());
  if (c.model !== undefined) localStorage.setItem(MODEL_STORAGE, c.model);
}

export function clearAiKey() {
  localStorage.removeItem(KEY_STORAGE);
}

export type AiErrorKind = 'noKey' | 'key' | 'quota' | 'network' | 'server' | 'parse' | 'cancelled' | 'other';

export class AiError extends Error {
  constructor(
    public kind: AiErrorKind,
    message: string,
  ) {
    super(message);
  }
}

/** Downscale a photo to a JPEG (max side `max` px) to keep upload size and token cost low. */
export async function prepareImage(file: Blob, max = 1024, quality = 0.8): Promise<{ base64: string; dataUrl: string }> {
  let source: ImageBitmap | HTMLImageElement;
  let w: number;
  let h: number;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    source = bmp;
    w = bmp.width;
    h = bmp.height;
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new AiError('other', '无法读取这张照片，请换一张试试。'));
      img.src = url;
    });
    source = img;
    w = img.naturalWidth;
    h = img.naturalHeight;
  }
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(',') + 1) };
}

interface GeminiReply {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; totalTokenCount?: number };
  error?: { code?: number; message?: string; status?: string; details?: { reason?: string }[] };
}

function errorFrom(status: number, body: GeminiReply): AiError {
  const msg = body.error?.message ?? '';
  const reason = body.error?.details?.map((d) => d.reason).join(',') ?? '';
  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(reason + msg)) return new AiError('key', 'API key 无效。请到设置里检查是否复制完整。');
  if (status === 401 || status === 403) return new AiError('key', `Google 拒绝了这个 API key：${msg || status}。新 key 可能要等一分钟才生效；也请确认 key 已限制为只能用 Gemini API。如果选的是 Gemini Neon，需要先在 Google 开启付费。`);
  if (status === 429) return new AiError('quota', '用量超过限制（免费额度用完或太频繁）。请稍等一下再试，或在 Google AI Studio 查看额度。Gemini Neon 没有免费额度，需要在 Google 开启付费才能用。');
  if (status >= 500) return new AiError('server', 'Google 的服务暂时忙，请稍后再试。');
  return new AiError('other', `请求失败（${status}）：${msg || '未知错误'}`);
}

async function callGemini(cfg: AiConfig, body: object, signal?: AbortSignal): Promise<GeminiReply> {
  if (!cfg.apiKey) throw new AiError('noKey', '还没有设置 API key。');
  let res: Response;
  try {
    res = await fetch(`${ENDPOINT}/${encodeURIComponent(cfg.model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.apiKey },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new AiError('cancelled', '已取消');
    throw new AiError('network', '连不上 Google。请检查网络（拍照估算需要联网）。');
  }
  let json: GeminiReply = {};
  try {
    json = (await res.json()) as GeminiReply;
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) throw Object.assign(errorFrom(res.status, json), { status: res.status, raw: json.error?.message ?? '' });
  return json;
}

// ---------- reply validation ----------

const num = z.coerce.number().refine(Number.isFinite);
const itemSchema = z.object({
  name: z.string().min(1).max(60),
  name_en: z.string().max(80).optional().default(''),
  group: z.string().optional().default('其他'),
  grams: num,
  kcal_per_100g: num,
  protein_per_100g: num,
  carbs_per_100g: num,
  fat_per_100g: num,
  confidence: z.enum(['high', 'medium', 'low']).optional().default('medium'),
});
const replySchema = z.object({
  is_food: z.boolean().optional().default(true),
  dish_name: z.string().max(60).optional().default(''),
  items: z.array(itemSchema).max(20).default([]),
  notes: z.string().max(400).optional().default(''),
});

export interface AiItem {
  name: string;
  nameEn: string;
  group: FoodGroup;
  grams: number;
  /** Per 100 g (cooked weight as served). */
  per100: { calories: number; protein: number; carbs: number; fat: number };
  confidence: 'high' | 'medium' | 'low';
  /** True when the app had to fix calories that did not match the macros. */
  adjusted: boolean;
}

export interface AiEstimate {
  isFood: boolean;
  dishName: string;
  items: AiItem[];
  notes: string;
  usage: { input: number; output: number; costUsd: number | null };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Pull the JSON object out of the model text (tolerates ```json fences). */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new AiError('parse', 'AI 回复的格式不对，请再试一次。');
  }
}

/** Validate and clean the reply: clamp ranges, fix groups, make kcal consistent with the macros. */
export function normalizeReply(raw: unknown): Omit<AiEstimate, 'usage'> {
  const parsed = replySchema.safeParse(raw);
  if (!parsed.success) throw new AiError('parse', 'AI 回复的内容不完整，请再试一次。');
  const d = parsed.data;
  const items: AiItem[] = d.items
    .filter((i) => i.grams > 0)
    .map((i) => {
      const protein = r1(clamp(i.protein_per_100g, 0, 100));
      const carbs = r1(clamp(i.carbs_per_100g, 0, 100));
      const fat = r1(clamp(i.fat_per_100g, 0, 100));
      const atwater = 4 * protein + 4 * carbs + 9 * fat;
      let calories = Math.round(clamp(i.kcal_per_100g, 0, 950));
      const adjusted = Math.abs(calories - atwater) > Math.max(15, atwater * 0.2);
      if (adjusted) calories = Math.round(atwater);
      const group = (FOOD_GROUPS as readonly string[]).includes(i.group) ? (i.group as FoodGroup) : '其他';
      return { name: i.name.trim(), nameEn: i.name_en.trim(), group, grams: Math.round(clamp(i.grams, 1, 2000)), per100: { calories, protein, carbs, fat }, confidence: i.confidence, adjusted };
    });
  return { isFood: d.is_food && items.length > 0, dishName: d.dish_name.trim(), items, notes: d.notes.trim() };
}

function costOf(model: string, input: number, output: number): number | null {
  const m = AI_MODELS.find((x) => x.id === model);
  return m ? (input * m.inPrice + output * m.outPrice) / 1_000_000 : null;
}

export function buildRequest(imageBase64: string, mealLabel: string, note: string, withSchema = true) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt(mealLabel, note) }, { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } }] }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 4096, ...(withSchema ? { responseJsonSchema: RESPONSE_SCHEMA } : {}) },
  };
}

/** Send the photo and return a cleaned-up estimate. */
export async function estimateFoodPhoto(imageBase64: string, mealLabel: string, note: string, signal?: AbortSignal): Promise<AiEstimate> {
  const cfg = getAiConfig();
  let reply: GeminiReply;
  try {
    reply = await callGemini(cfg, buildRequest(imageBase64, mealLabel, note), signal);
  } catch (e) {
    // If this API version does not accept the schema field, retry once with JSON mode only (the prompt describes the format).
    if (e instanceof AiError && (e as AiError & { status?: number }).status === 400 && /responseJsonSchema|Unknown name|schema/i.test((e as AiError & { raw?: string }).raw ?? '')) {
      reply = await callGemini(cfg, buildRequest(imageBase64, mealLabel, note, false), signal);
    } else throw e;
  }
  if (reply.promptFeedback?.blockReason) throw new AiError('other', `Google 拒绝处理这张照片（${reply.promptFeedback.blockReason}）。`);
  const text = reply.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new AiError('parse', 'AI 没有回复内容，请再试一次。');
  const out = normalizeReply(extractJson(text));
  const input = reply.usageMetadata?.promptTokenCount ?? 0;
  const output = (reply.usageMetadata?.candidatesTokenCount ?? 0) + (reply.usageMetadata?.thoughtsTokenCount ?? 0);
  return { ...out, usage: { input, output, costUsd: costOf(cfg.model, input, output) } };
}

/** Tiny text-only request to check the key and model work. */
export async function testAiKey(cfg: AiConfig): Promise<void> {
  const reply = await callGemini(cfg, { contents: [{ role: 'user', parts: [{ text: '只回复 OK 两个字母。' }] }], generationConfig: { maxOutputTokens: 20 } });
  if (!reply.candidates?.length) throw new AiError('other', '连接成功，但没有收到回复。');
}
