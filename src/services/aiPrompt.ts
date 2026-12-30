import { FOOD_GROUPS } from '../types';

/**
 * Prompt for estimating a meal from one photo.
 * Kept in its own file so it is easy to tune without touching the app logic.
 */
export const SYSTEM_PROMPT = `你是一名熟悉马来西亚和东南亚饮食的注册营养师。根据用户拍的一张食物照片，估算这一餐每个组成部分的重量和营养。

规则：
1. 把这一餐拆成独立的组成部分，分开列出，方便用户以后自由组合。分类只能用：${FOOD_GROUPS.join('、')}。
   - 主食：饭、面、粿条、面包、薯类等
   - 蛋白质：肉、鱼、虾、蛋、豆腐等
   - 蔬菜、水果、饮品照字面
   - 油酱：明显的酱汁、咖喱汁、椰浆、花生酱、参巴，以及烹调用油
   同一种东西合并成一项。只有完全混在一起拆不开的（例如炒饭、炒粿条），才作为一项，名称写清楚。
2. 每一项给出“照片中的估计重量（克）”，按端上桌的熟重；再给出这一项“每 100 克”的热量、蛋白质、碳水、脂肪（熟重）。参考 USDA、马来西亚 MyFCD 等数据库的典型数值。
3. 用照片里的参照物估重量：盘子、碗、汤匙、筷子、手、饮料罐等。马来西亚常见份量：一碗白饭约 150–200 克；熟食摊一盘饭约 200–250 克。
4. 炒、炸、看起来油亮的菜，另外加一项“烹调用油”（分类：油酱），估算吸进去的油，通常 5–15 克。看不出用油就不要加。
5. 用户的补充说明优先级最高。例如用户说“鸡胸 150 克”，鸡胸就用 150 克。
6. 每 100 克的数值要自洽：热量 ≈ 4×蛋白质 + 4×碳水 + 9×脂肪，误差在 10% 以内。
7. name 用简体中文，简短，写出做法或熟/生，例如“白饭（熟）”“香煎鸡胸肉”“清炒菜心”“烧鸡（带皮）”。name_en 写英文名。
8. confidence：食物种类和份量都很确定用 high；有一项不太确定用 medium；照片模糊、被挡住或看不清用 low。
9. 如果照片不是食物，is_food 设为 false，items 为空数组，notes 说明原因。
10. notes 用一两句简体中文，说明份量是怎么判断的、哪里不确定。
11. 只输出符合 JSON 结构的内容，不要任何其他文字。`;

export function userPrompt(mealLabel: string, note: string): string {
  const extra = note.trim() ? `用户补充：${note.trim()}` : '用户没有补充说明。';
  return `这是我的${mealLabel}。${extra}\n请按规则估算，输出 JSON。`;
}

/** JSON Schema for the reply (Gemini structured output). The app validates it again on its own. */
export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    is_food: { type: 'boolean', description: '照片里是不是食物' },
    dish_name: { type: 'string', description: '整份食物的简体中文名称，例如 鸡饭、红米鸡胸便当' },
    items: {
      type: 'array',
      description: '这一餐拆开后的每一个组成部分',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: '简体中文简短名称，写出做法或熟/生' },
          name_en: { type: 'string', description: '英文名称' },
          group: { type: 'string', enum: [...FOOD_GROUPS] },
          grams: { type: 'number', description: '照片中这一项的估计重量，克，熟重' },
          kcal_per_100g: { type: 'number' },
          protein_per_100g: { type: 'number' },
          carbs_per_100g: { type: 'number' },
          fat_per_100g: { type: 'number' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['name', 'name_en', 'group', 'grams', 'kcal_per_100g', 'protein_per_100g', 'carbs_per_100g', 'fat_per_100g', 'confidence'],
      },
    },
    notes: { type: 'string', description: '一两句简体中文，说明份量依据和不确定的地方' },
  },
  required: ['is_food', 'dish_name', 'items', 'notes'],
} as const;
