/** Calendar date in Malaysia time, formatted YYYY-MM-DD. */
export type ISODate = string;
/** Local time, formatted HH:mm. */
export type TimeHM = string;

export type Sex = 'male' | 'female';
export type Goal = 'lose' | 'maintain' | 'gain';
/** Daily-life activity, NOT counting planned workouts (those are added separately). */
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type Intensity = 'light' | 'moderate' | 'vigorous';

export interface PlanItem {
  id: string;
  type: WorkoutType;
  title: string;
  durationMin: number;
  intensity: Intensity;
}
/** Seven days, Monday first. */
export type WeeklyPlan = PlanItem[][];

export interface UserSettings {
  id: 'default';
  targetWeight: number | null;
  heightCm: number | null;
  age: number | null;
  calorieTarget: number | null;
  proteinTarget: number | null;
  carbTarget: number | null;
  fatTarget: number | null;
  weightUnit: 'kg';
  sex: Sex | null;
  goal: Goal | null;
  activityLevel: ActivityLevel | null;
  /** Planned change in kg per week (positive number; direction comes from goal). */
  weeklyPaceKg: number | null;
  waterTargetMl: number | null;
  weeklyPlan: WeeklyPlan | null;
  updatedAt: number;
}

export interface WaterRecord {
  id?: number;
  date: ISODate;
  time: TimeHM;
  ml: number;
  createdAt: number;
}

export interface WeightRecord {
  id?: number;
  date: ISODate;
  time: TimeHM;
  weight: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type Meal = (typeof MEALS)[number];

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodRecord extends Nutrition {
  id?: number;
  date: ISODate;
  meal: Meal;
  name: string;
  serving: string;
  savedFoodId?: number;
  createdAt: number;
  updatedAt: number;
}

/** Groups for the personal food list, so a meal can be built from 主食 + 蛋白质 + 蔬菜 … */
export const FOOD_GROUPS = ['主食', '蛋白质', '蔬菜', '水果', '饮品', '油酱', '其他'] as const;
export type FoodGroup = (typeof FOOD_GROUPS)[number];

export interface SavedFood extends Nutrition {
  id?: number;
  name: string;
  serving: string;
  /** When set, nutrition is per 100 g / ml (e.g. foods saved from an AI photo estimate). */
  unit?: 'g' | 'ml';
  group?: FoodGroup;
  source?: 'manual' | 'ai';
  createdAt: number;
  updatedAt: number;
}

export const WORKOUT_TYPES = ['strength', 'basketball', 'swimming', 'running', 'walking', 'cycling', 'other'] as const;
export type WorkoutType = (typeof WORKOUT_TYPES)[number];

export interface WorkoutRecord {
  id?: number;
  date: ISODate;
  type: WorkoutType;
  /** Free-text title, e.g. "Push day" or the activity name when type is "other". */
  title: string;
  durationMin: number;
  /** null when the user did not enter a value — never estimated automatically. */
  caloriesBurned: number | null;
  /** Used for calorie-burn estimates. Optional for records made before v0.4. */
  intensity?: Intensity;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutExercise {
  id?: number;
  workoutId: number;
  order: number;
  name: string;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  notes: string;
}

/** One food inside a meal combo. Nutrition is per serving, or per 100 g/ml when `unit` is set. */
export interface ComboItem extends Nutrition {
  name: string;
  serving: string;
  unit?: 'g' | 'ml';
  /** Default amount: grams/ml when `unit` is set, otherwise servings. */
  amount: number;
}

export interface MealCombo {
  id?: number;
  name: string;
  meal: Meal | null;
  items: ComboItem[];
  createdAt: number;
  updatedAt: number;
}

export interface BackupFile {
  app: 'FitTrack AI';
  schemaVersion: 1 | 2;
  exportedAt: string;
  data: {
    settings: UserSettings[];
    weights: WeightRecord[];
    foods: FoodRecord[];
    savedFoods: SavedFood[];
    workouts: WorkoutRecord[];
    exercises: WorkoutExercise[];
    water: WaterRecord[];
    mealCombos: MealCombo[];
  };
}
