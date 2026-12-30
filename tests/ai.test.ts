import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RESPONSE_SCHEMA, SYSTEM_PROMPT, userPrompt } from '../src/services/aiPrompt';
import { AiError, buildRequest, estimateFoodPhoto, extractJson, normalizeReply, saveAiConfig } from '../src/services/aiService';

// Minimal localStorage for Node.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const reply = {
  is_food: true,
  dish_name: '红米鸡胸便当',
  items: [
    { name: '红米饭（熟）', name_en: 'Red rice, cooked', group: '主食', grams: 180, kcal_per_100g: 111, protein_per_100g: 2.6, carbs_per_100g: 23, fat_per_100g: 0.9, confidence: 'high' },
    { name: '香煎鸡胸肉', name_en: 'Pan-fried chicken breast', group: '蛋白质', grams: 150, kcal_per_100g: 165, protein_per_100g: 31, carbs_per_100g: 0, fat_per_100g: 3.6, confidence: 'medium' },
    { name: '清炒西兰花', name_en: 'Stir-fried broccoli', group: '蔬菜', grams: 100, kcal_per_100g: 400, protein_per_100g: 2.8, carbs_per_100g: 6.6, fat_per_100g: 0.4, confidence: 'high' },
    { name: '烹调用油', name_en: 'Cooking oil', group: '调料', grams: 5000, kcal_per_100g: 884, protein_per_100g: 0, carbs_per_100g: 0, fat_per_100g: 100, confidence: 'low' },
  ],
  notes: '以便当盒宽度估算份量。',
};

describe('prompt', () => {
  it('asks for separate components in the app’s groups, per-100 g values and JSON', () => {
    expect(SYSTEM_PROMPT).toContain('主食、蛋白质、蔬菜、水果、饮品、油酱、其他');
    expect(SYSTEM_PROMPT).toContain('每 100 克');
    expect(userPrompt('午餐', ' 鸡胸 150g ')).toBe('这是我的午餐。用户补充：鸡胸 150g\n请按规则估算，输出 JSON。');
    expect(RESPONSE_SCHEMA.required).toEqual(['is_food', 'dish_name', 'items', 'notes']);
  });
  it('builds a generateContent request with the image and the schema', () => {
    const r = buildRequest('BASE64', '早餐', '');
    expect(r.systemInstruction.parts[0].text).toBe(SYSTEM_PROMPT);
    expect(r.contents[0].parts[1]).toEqual({ inlineData: { mimeType: 'image/jpeg', data: 'BASE64' } });
    expect(r.generationConfig).toMatchObject({ responseMimeType: 'application/json', responseJsonSchema: RESPONSE_SCHEMA });
    expect('responseJsonSchema' in buildRequest('x', '早餐', '', false).generationConfig).toBe(false);
  });
});

describe('reply cleaning', () => {
  it('reads JSON even inside ``` fences', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('好的：{"a":2} 完成')).toEqual({ a: 2 });
    expect(() => extractJson('不是 JSON')).toThrow(AiError);
  });
  it('clamps grams, fixes unknown groups and inconsistent calories', () => {
    const out = normalizeReply(reply);
    expect(out.isFood).toBe(true);
    expect(out.items).toHaveLength(4);
    expect(out.items[0]).toMatchObject({ name: '红米饭（熟）', group: '主食', grams: 180, adjusted: false });
    // 400 kcal/100 g broccoli vs 4×2.8 + 4×6.6 + 9×0.4 = 41 → fixed
    expect(out.items[2].per100.calories).toBe(41);
    expect(out.items[2].adjusted).toBe(true);
    // unknown group → 其他, 5000 g → 2000 g
    expect(out.items[3]).toMatchObject({ group: '其他', grams: 2000 });
  });
  it('treats an empty item list as not food', () => {
    expect(normalizeReply({ is_food: false, dish_name: '', items: [], notes: '这是一只猫' }).isFood).toBe(false);
  });
  it('rejects garbage', () => {
    expect(() => normalizeReply({ items: 'nope' })).toThrow(AiError);
  });
});

describe('estimateFoodPhoto (fetch mocked)', () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const geminiText = (obj: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }], usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 400 } });

  it('needs a key', async () => {
    await expect(estimateFoodPhoto('x', '午餐', '')).rejects.toMatchObject({ kind: 'noKey' });
  });

  it('sends the key in the header and returns cleaned items with cost', async () => {
    saveAiConfig({ apiKey: 'test-key', model: 'gemini-3.5-flash-lite' });
    const fetchMock = vi.fn(async () => ok(geminiText(reply)));
    vi.stubGlobal('fetch', fetchMock);
    const est = await estimateFoodPhoto('IMG', '午餐', '');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    expect(est.items.map((i) => i.group)).toEqual(['主食', '蛋白质', '蔬菜', '其他']);
    expect(est.usage.costUsd).toBeCloseTo((1500 * 0.3 + 400 * 2.5) / 1e6, 8);
  });

  it('retries without the schema if the API rejects that field', async () => {
    saveAiConfig({ apiKey: 'k' });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 400, message: 'Invalid JSON payload received. Unknown name "responseJsonSchema"' } }), { status: 400 }))
      .mockResolvedValueOnce(ok(geminiText(reply)));
    vi.stubGlobal('fetch', fetchMock);
    const est = await estimateFoodPhoto('IMG', '午餐', '');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string).generationConfig.responseJsonSchema).toBeUndefined();
    expect(est.items).toHaveLength(4);
  });

  it('maps Google errors to clear messages', async () => {
    saveAiConfig({ apiKey: 'bad' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] } }), { status: 400 })));
    await expect(estimateFoodPhoto('IMG', '午餐', '')).rejects.toMatchObject({ kind: 'key' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })));
    await expect(estimateFoodPhoto('IMG', '午餐', '')).rejects.toMatchObject({ kind: 'quota' });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(estimateFoodPhoto('IMG', '午餐', '')).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('model choices', () => {
  it('offers Flash-Lite (default), Helium and Neon with their prices', async () => {
    const { AI_MODELS, DEFAULT_MODEL } = await import('../src/services/aiService');
    expect(DEFAULT_MODEL).toBe('gemini-3.5-flash-lite');
    expect(AI_MODELS.map((m) => m.id)).toEqual(['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-neon']);
    expect(AI_MODELS.find((m) => m.id === 'gemini-4-neon')).toMatchObject({ inPrice: 3, outPrice: 15, free: false });
  });
  it('calls the chosen model', async () => {
    saveAiConfig({ apiKey: 'k', model: 'gemini-4-neon' });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 1000 } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const est = await estimateFoodPhoto('IMG', '午餐', '');
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toContain('/models/gemini-4-neon:generateContent');
    expect(est.usage.costUsd).toBeCloseTo((1000 * 3 + 1000 * 15) / 1e6, 8);
  });
});
