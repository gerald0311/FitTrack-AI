/** Common gym exercises, grouped by body part (Chinese name + English name for searching). */
export const EXERCISE_GROUPS = [
  {
    group: '胸',
    items: ['杠铃卧推 Bench Press', '上斜卧推 Incline Bench Press', '哑铃卧推 Dumbbell Bench Press', '上斜哑铃卧推 Incline Dumbbell Press', '哑铃飞鸟 Dumbbell Fly', '绳索夹胸 Cable Crossover', '器械夹胸 Pec Deck', '俯卧撑 Push-up'],
  },
  {
    group: '背',
    items: ['引体向上 Pull-up', '高位下拉 Lat Pulldown', '杠铃划船 Barbell Row', '单臂哑铃划船 Dumbbell Row', '坐姿划船 Seated Cable Row', 'T杠划船 T-Bar Row', '硬拉 Deadlift', '直臂下压 Straight-arm Pulldown'],
  },
  {
    group: '腿臀',
    items: ['杠铃深蹲 Back Squat', '前蹲 Front Squat', '高脚杯深蹲 Goblet Squat', '腿举 Leg Press', '箭步蹲 Lunge', '保加利亚分腿蹲 Bulgarian Split Squat', '罗马尼亚硬拉 Romanian Deadlift', '腿屈伸 Leg Extension', '腿弯举 Leg Curl', '臀推 Hip Thrust', '提踵 Calf Raise'],
  },
  {
    group: '肩',
    items: ['杠铃推举 Overhead Press', '哑铃推举 Dumbbell Shoulder Press', '侧平举 Lateral Raise', '前平举 Front Raise', '反向飞鸟 Rear Delt Fly', '面拉 Face Pull', '耸肩 Shrug'],
  },
  {
    group: '手臂',
    items: ['杠铃弯举 Barbell Curl', '哑铃弯举 Dumbbell Curl', '锤式弯举 Hammer Curl', '牧师凳弯举 Preacher Curl', '绳索下压 Triceps Pushdown', '颈后臂屈伸 Overhead Triceps Extension', '窄距卧推 Close-grip Bench Press', '双杠臂屈伸 Dips'],
  },
  {
    group: '核心',
    items: ['平板支撑 Plank', '卷腹 Crunch', '悬垂举腿 Hanging Leg Raise', '俄罗斯转体 Russian Twist', '健腹轮 Ab Wheel', '死虫 Dead Bug'],
  },
  {
    group: '有氧',
    items: ['跑步机 Treadmill', '椭圆机 Elliptical', '划船机 Rowing Machine', '动感单车 Spin Bike', '爬楼机 Stair Climber', '跳绳 Jump Rope'],
  },
] as const;

/** Quick picks for the activity name when the workout type is "其他". Includes sports popular in Malaysia. */
export const OTHER_ACTIVITIES = ['羽毛球', '足球', '室内足球 Futsal', '藤球 Sepak Takraw', '乒乓球', '网球', '排球', '匹克球 Pickleball', '瑜伽', '普拉提', '徒步 / 爬山', '跳绳', '拳击 / 泰拳', '尊巴 Zumba', 'HIIT', '跳舞'] as const;

/** Suggested titles per workout type (optional, tap to fill). */
export const TITLE_SUGGESTIONS: Record<string, readonly string[]> = {
  strength: ['胸 + 三头', '背 + 二头', '腿日', '肩 + 手臂', '全身训练', '推 Push', '拉 Pull'],
  running: ['慢跑', '间歇跑', '长距离跑', '跑步机'],
  walking: ['快走', '散步', '跑步机快走'],
  cycling: ['公路骑行', '动感单车', '通勤骑车'],
  swimming: ['自由泳', '蛙泳', '混合泳'],
  basketball: ['半场斗牛', '全场比赛', '投篮练习'],
};
