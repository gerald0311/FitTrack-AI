import type { FoodGroup, Nutrition } from '../types';

/**
 * Built-in list of common Malaysian hawker foods and basics.
 *
 * Sources:
 * - 'hx'   SingHealth HealthXchange dietitian tables ("Best and Worst Singapore Hawker Food" series),
 *          https://www.healthxchange.sg — the same hawker dishes are common in Malaysia.
 * - 'usda' USDA FoodData Central standard reference values.
 * - 'est'  Calories and sugar from HealthXchange; protein/fat estimated to match the calories.
 *          (Whey: typical 30 g scoop; brands differ — edit after adding.)
 * - 'label' Product label (Youmee plain noodles: 362 kcal / 100 g; V-Soy Multigrain No Sugar ≈ 41 kcal / 100 ml).
 * - 'cofid' UK Composition of Foods (raw red rice).
 *
 * Items with `unit` are per 100 g / 100 ml: the form then asks for grams/ml instead of servings.
 *
 * Values are per the listed serving and are approximate: portion size and cooking vary by stall.
 * Users can adjust the numbers after picking an item.
 */

export const FOOD_CATEGORIES = ['健身常用', '饭类', '面类', '煎饼面包', '肉类菜肴', '汤类', '小吃点心', '饮料', '基础食物'] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export interface CatalogFood extends Nutrition {
  name: string;
  serving: string;
  category: FoodCategory;
  source: 'hx' | 'usda' | 'est' | 'label' | 'cofid';
  /** Nutrition is per 100 of this unit. */
  unit?: 'g' | 'ml';
  /** Group in the personal food list (fitness staples only). */
  group?: FoodGroup;
}

// [name, serving, kcal, protein, fat, carbs, category, source]
type Row = [string, string, number, number, number, number, FoodCategory, CatalogFood['source'], ('g' | 'ml')?];

const ROWS: Row[] = [
  // 健身常用 (per 100 g / ml unless a serving is given)
  ['燕麦片（干）Rolled Oats', '100 g', 379, 13.2, 6.5, 67.7, '健身常用', 'usda', 'g'],
  ['乳清蛋白粉（MMX 等）Whey Protein', '1 勺 (30 g)', 120, 24, 1.5, 3, '健身常用', 'est'],
  ['蓝莓 Blueberries', '100 g', 57, 0.7, 0.3, 14.5, '健身常用', 'usda', 'g'],
  ['V-Soy 多谷物豆奶（无糖）Multigrain No Sugar', '100 ml', 41, 2.4, 2.8, 1.7, '健身常用', 'label', 'ml'],
  ['红米（生）Red Rice, raw', '100 g', 356, 7, 2.9, 80, '健身常用', 'cofid', 'g'],
  ['鸡胸肉（生，去皮）Chicken Breast, raw', '100 g', 120, 22.5, 2.6, 0, '健身常用', 'usda', 'g'],
  ['Youmee 无油炸面（原味）Air-Dried Noodles', '1 包 (70 g)', 254, 9.8, 1.4, 53.2, '健身常用', 'label'],
  ['三文鱼（生，养殖）Salmon, raw', '100 g', 208, 20.4, 13.4, 0, '健身常用', 'usda', 'g'],
  ['虾仁（生）Shrimp, raw', '100 g', 85, 20.1, 0.5, 0, '健身常用', 'usda', 'g'],
  ['鱼片（生，白肉鱼）Fish Fillet, raw', '100 g', 96, 20.1, 1.7, 0, '健身常用', 'usda', 'g'],
  ['西兰花 Broccoli', '100 g', 34, 2.8, 0.4, 6.6, '健身常用', 'usda', 'g'],
  ['青菜（小白菜 / 菜心）Leafy Greens', '100 g', 13, 1.5, 0.2, 2.2, '健身常用', 'usda', 'g'],
  // 1 汤匙 ≈ 13.5 g, 1 茶匙 ≈ 4.5 g
  ['橄榄油 Olive Oil', '100 g', 884, 0, 100, 0, '健身常用', 'usda', 'g'],

  // 饭类
  ['椰浆饭 Nasi Lemak', '1 包 (210 g)', 494, 13, 14, 80, '饭类', 'hx'],
  ['马来炒饭 Nasi Goreng', '1 盘 (377 g)', 742, 21, 27, 103, '饭类', 'hx'],
  ['中式炒饭 Fried Rice', '1 盘 (428 g)', 907, 28, 33, 125, '饭类', 'hx'],
  ['烧鸡饭 Chicken Rice (Roasted)', '1 盘 (382 g)', 607, 25, 23, 75, '饭类', 'hx'],
  ['叉烧饭 Char Siew Rice', '1 盘 (327 g)', 605, 24, 16, 91, '饭类', 'hx'],
  ['烧鸭饭 Duck Rice', '1 盘 (410 g)', 673, 24, 20, 99, '饭类', 'hx'],
  ['烧鸭饭（去皮）Duck Rice, skin removed', '1 盘 (350 g)', 530, 24, 11, 99, '饭类', 'hx'],
  ['鸡肉印度香饭 Nasi Briyani Ayam', '1 盘 (488 g)', 877, 39, 35, 102, '饭类', 'hx'],
  ['羊肉焖香饭 Mutton Dum Briyani', '1 盘 (859 g)', 1142, 47, 46, 135, '饭类', 'hx'],
  ['椰浆蔬菜饭糕 Lontong Sayur Lodeh', '1 碗 (775 g)', 798, 46, 40, 64, '饭类', 'hx'],
  ['粽子 Bak Chang', '1 个 (132 g)', 276, 8, 10, 39, '饭类', 'hx'],
  ['皮蛋瘦肉粥 Century Egg Porridge', '1 碗 (512 g)', 224, 11, 5, 34, '饭类', 'hx'],
  ['粿汁 Kway Chap', '1 份 (611 g)', 650, 33, 26, 70, '饭类', 'hx'],

  // 面类
  ['炒粿条 Char Kuey Teow', '1 盘 (384 g)', 744, 23, 38, 76, '面类', 'hx'],
  ['马来炒面 Mee Goreng', '1 盘 (309 g)', 500, 18, 20, 61, '面类', 'hx'],
  ['云吞面（干）Wantan Mee, dry', '1 盘 (330 g)', 411, 19, 12, 55, '面类', 'hx'],
  ['云吞面（汤）Wantan Mee, soup', '1 碗 (545 g)', 290, 19, 5, 41, '面类', 'hx'],
  ['咖喱叻沙 Curry Laksa', '1 碗 (540 g)', 591, 17, 32, 58, '面类', 'hx'],
  ['亚参叻沙 Penang Asam Laksa', '1 碗 (569 g)', 377, 18, 2, 71, '面类', 'hx'],
  ['福建炒虾面 Fried Hokkien Prawn Mee', '1 盘 (442 g)', 522, 18, 19, 69, '面类', 'hx'],
  ['虾面（汤）Prawn Mee', '1 碗 (574 g)', 294, 19, 2, 49, '面类', 'hx'],
  ['卤面 Lor Mee', '1 碗 (540 g)', 383, 15, 11, 55, '面类', 'hx'],
  ['板面 Pan Mee', '1 碗 (528 g)', 475, 22, 22, 48, '面类', 'hx'],
  ['肉碎面（干）Minced Pork Noodle, dry', '1 盘 (311 g)', 511, 20, 23, 57, '面类', 'hx'],
  ['肉碎面（汤）Minced Pork Noodle, soup', '1 碗 (597 g)', 383, 18, 12, 50, '面类', 'hx'],
  ['鱼丸面（干）Fishball Noodle, dry', '1 盘 (327 g)', 370, 19, 8, 55, '面类', 'hx'],
  ['鱼丸面（汤）Fishball Noodle, soup', '1 碗 (798 g)', 551, 30, 10, 88, '面类', 'hx'],
  ['鱼片米粉汤 Fish Slice Bihun Soup', '1 碗 (686 g)', 349, 22, 8, 48, '面类', 'hx'],
  ['马来汤面 Mee Rebus', '1 碗 (571 g)', 571, 23, 17, 82, '面类', 'hx'],
  ['暹罗米粉 Mee Siam', '1 盘 (655 g)', 694, 28, 24, 92, '面类', 'hx'],
  ['梭多面 Mee Soto', '1 碗 (541 g)', 433, 19, 13, 60, '面类', 'hx'],
  ['梭多米粉 Bihun Soto', '1 碗 (902 g)', 359, 20, 17, 31, '面类', 'hx'],

  // 煎饼面包
  ['印度煎饼（原味）Roti Canai Kosong', '1 片 (70 g)', 209, 5, 7, 32, '煎饼面包', 'hx'],
  ['印度薄饼 Chapati', '1 片 (60 g)', 187, 4, 7, 28, '煎饼面包', 'hx'],
  ['印度烤饼 Naan', '1 片 (131 g)', 357, 11, 9, 57, '煎饼面包', 'hx'],
  ['羊肉煎饼 Murtabak Kambing', '1 份 (211 g)', 373, 15, 17, 39, '煎饼面包', 'hx'],
  ['Roti John', '1 份 (253 g)', 721, 25, 35, 77, '煎饼面包', 'hx'],
  ['白面包 White Bread', '1 片 (25 g)', 67, 1.9, 0.8, 12.7, '煎饼面包', 'usda'],

  // 肉类菜肴
  ['马来炸鸡 Ayam Goreng', '1 块 (80 g)', 141, 16, 9, 0, '肉类菜肴', 'hx'],
  ['仁当牛肉 Beef Rendang', '1 份 (93 g)', 208, 24, 12, 1, '肉类菜肴', 'hx'],
  ['椰浆辣椒鸡 Ayam Masak Lemak Cili Padi', '1 份 (293 g)', 342, 21, 28, 2, '肉类菜肴', 'hx'],
  ['羊肉沙爹（不含花生酱）Satay Kambing', '1 串 (11 g)', 31, 3, 1, 2, '肉类菜肴', 'hx'],
  ['印度烤鸡 Chicken Tandoori', '1 份 (112 g)', 156, 19, 8, 2, '肉类菜肴', 'hx'],
  ['马萨拉鸡 Chicken Masala', '1 份 (455 g)', 860, 87, 50, 16, '肉类菜肴', 'hx'],
  ['烤鸡块 Chicken Tikka', '1 份 (71 g)', 173, 24, 8, 1, '肉类菜肴', 'hx'],
  ['烤鱼块 Fish Tikka', '1 份 (99 g)', 128, 23, 4, 1, '肉类菜肴', 'hx'],
  ['咖喱羊肉（含马铃薯）Mutton Curry', '1 份 (191 g)', 284, 34, 12, 9, '肉类菜肴', 'hx'],
  ['咖喱鹰嘴豆 Chickpea Curry', '1 份 (253 g)', 305, 18, 15, 23, '肉类菜肴', 'hx'],
  ['鸡胸肉（熟，去皮）Chicken Breast, cooked', '100 g', 165, 31, 3.6, 0, '肉类菜肴', 'usda', 'g'],

  // 汤类
  ['羊骨汤 Sup Tulang', '1 碗 (934 g)', 211, 20, 9, 13, '汤类', 'hx'],
  ['药材鸡汤 Herbal Chicken Soup', '1 碗 (534 g)', 145, 24, 5, 1, '汤类', 'hx'],

  // 小吃点心
  ['咖喱角 Curry Puff', '1 个 (37 g)', 131, 4, 8, 11, '小吃点心', 'hx'],
  ['炸香蕉 Pisang Goreng', '1 份 (65 g)', 197, 1, 5, 36, '小吃点心', 'hx'],
  ['炒萝卜糕 Fried Carrot Cake', '1 盘 (295 g)', 493, 2, 35, 42, '小吃点心', 'hx'],
  ['虾饺 Har Gao', '1 粒 (18 g)', 27, 1, 1, 4, '小吃点心', 'hx'],
  ['烧卖 Siew Mai', '1 粒 (16 g)', 29, 1, 1, 3, '小吃点心', 'hx'],
  ['炸春卷 Spring Roll', '1 条 (22 g)', 70, 1, 4, 7, '小吃点心', 'hx'],
  ['印度罗惹 Indian Rojak', '1 份 (116 g)', 299, 11, 17, 25, '小吃点心', 'hx'],
  ['蔬菜三角饺 Samosa', '1 个 (68 g)', 206, 4, 11, 22, '小吃点心', 'hx'],

  // 饮料
  ['茶（无奶无糖）Teh O Kosong', '1 杯', 0, 0, 0, 0, '饮料', 'hx'],
  ['淡奶茶（无糖）Teh C Kosong', '1 杯', 30, 1.5, 1.5, 2, '饮料', 'est'],
  ['淡奶茶（加糖）Teh C', '1 杯', 90, 1.5, 1.5, 18, '饮料', 'est'],
  ['奶茶 / 拉茶 Teh / Teh Tarik', '1 杯', 124, 2, 2, 25, '饮料', 'est'],
  ['咖啡（加糖）Kopi', '1 杯', 66, 1, 2, 11, '饮料', 'est'],
  ['全脂牛奶 Full Cream Milk', '1 杯 (250 ml)', 152, 8, 8, 12, '饮料', 'usda'],

  // 基础食物
  ['白饭 White Rice', '1 碗 (158 g)', 205, 4.3, 0.4, 44.5, '基础食物', 'usda'],
  ['水煮蛋 Boiled Egg', '1 个 (50 g)', 78, 6.3, 5.3, 0.6, '基础食物', 'usda'],
  ['燕麦片（干）Oats', '40 g', 152, 5.3, 2.8, 27, '基础食物', 'usda'],
  ['香蕉 Banana', '1 根 (118 g)', 105, 1.3, 0.4, 27, '基础食物', 'usda'],
  ['苹果 Apple', '1 个 (182 g)', 95, 0.5, 0.3, 25, '基础食物', 'usda'],
];

export const FOOD_CATALOG: CatalogFood[] = ROWS.map(([name, serving, calories, protein, fat, carbs, category, source, unit]) => ({
  name,
  serving,
  calories,
  protein,
  fat,
  carbs,
  category,
  source,
  ...(unit ? { unit } : {}),
}));

const GROUPS: Record<string, FoodGroup> = {
  '燕麦片（干）Rolled Oats': '主食',
  '乳清蛋白粉（MMX 等）Whey Protein': '蛋白质',
  '蓝莓 Blueberries': '水果',
  'V-Soy 多谷物豆奶（无糖）Multigrain No Sugar': '饮品',
  '红米（生）Red Rice, raw': '主食',
  '鸡胸肉（生，去皮）Chicken Breast, raw': '蛋白质',
  'Youmee 无油炸面（原味）Air-Dried Noodles': '主食',
  '三文鱼（生，养殖）Salmon, raw': '蛋白质',
  '虾仁（生）Shrimp, raw': '蛋白质',
  '鱼片（生，白肉鱼）Fish Fillet, raw': '蛋白质',
  '西兰花 Broccoli': '蔬菜',
  '青菜（小白菜 / 菜心）Leafy Greens': '蔬菜',
  '橄榄油 Olive Oil': '油酱',
  '白饭 White Rice': '主食',
  '水煮蛋 Boiled Egg': '蛋白质',
  '鸡胸肉（熟，去皮）Chicken Breast, cooked': '蛋白质',
  '香蕉 Banana': '水果',
  '苹果 Apple': '水果',
  '全脂牛奶 Full Cream Milk': '饮品',
};
for (const f of FOOD_CATALOG) if (GROUPS[f.name]) f.group = GROUPS[f.name];

export const findCatalogFood = (name: string) => FOOD_CATALOG.find((f) => f.name === name);
