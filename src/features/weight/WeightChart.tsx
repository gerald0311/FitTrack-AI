import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ISODate } from '../../types';
import { formatShortDate } from '../../utils/date';
import { fmtNum } from '../../utils/format';

interface Props {
  data: { date: ISODate; weight: number; avg?: number }[];
  target?: number | null;
  height?: number;
  compact?: boolean;
}

export function WeightChart({ data, target, height = 220, compact }: Props) {
  const values = data.map((d) => d.weight);
  if (target) values.push(target);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.15, 0.5);
  const domain: [number, number] = [Math.floor((min - pad) * 2) / 2, Math.ceil((max + pad) * 2) / 2];

  return (
    <div style={{ height }} className="-mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: compact ? 4 : 12, bottom: 0, left: compact ? 4 : -12 }}>
          <defs>
            <linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#a78bfa" stopOpacity={0.35} />
              <stop offset="1" stopColor="#a78bfa" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDate}
            tick={{ fill: '#8b90a0', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
            hide={compact}
          />
          <YAxis hide={compact} domain={domain} tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} width={44} tickFormatter={(v: number) => fmtNum(v, 1)} />
          {target ? <ReferenceLine y={target} stroke="#c6f432" strokeDasharray="4 4" strokeOpacity={0.7} label={{ value: `目标 ${target}`, fill: '#c6f432', fontSize: 10, position: 'insideTopRight' }} /> : null}
          <Tooltip
            cursor={{ stroke: 'rgba(255,255,255,0.15)' }}
            contentStyle={{ background: '#1b1e26', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 12 }}
            labelStyle={{ color: '#8b90a0' }}
            labelFormatter={(l) => formatShortDate(String(l))}
            formatter={(v, name) => [`${fmtNum(Number(v), name === 'avg' ? 2 : 1)} kg`, name === 'avg' ? '7日平均' : '体重']}
          />
          <Area type="monotone" dataKey="weight" stroke="#a78bfa" strokeWidth={2.5} fill="url(#wfill)" dot={data.length <= 31 ? { r: 3, fill: '#a78bfa', strokeWidth: 0 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
          {data.some((d) => d.avg !== undefined) && <Line type="monotone" dataKey="avg" stroke="#c6f432" strokeWidth={2} dot={false} isAnimationActive={false} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
