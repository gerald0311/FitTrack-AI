import { Bike, Dumbbell, Footprints, Activity, Waves, Zap, CircleDot } from 'lucide-react';
import type { WorkoutType } from '../../types';

export function WorkoutIcon({ type, size = 18 }: { type: WorkoutType; size?: number }) {
  switch (type) {
    case 'strength':
      return <Dumbbell size={size} />;
    case 'basketball':
      return <CircleDot size={size} />;
    case 'swimming':
      return <Waves size={size} />;
    case 'running':
      return <Zap size={size} />;
    case 'walking':
      return <Footprints size={size} />;
    case 'cycling':
      return <Bike size={size} />;
    default:
      return <Activity size={size} />;
  }
}
