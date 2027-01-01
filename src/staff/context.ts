import { createContext, useContext } from 'react';
import type { StaffOverview } from '../lib/types';

export type StaffContextValue = {
  user: { id: number; username: string };
  overview: StaffOverview;
  refreshOverview: () => Promise<StaffOverview | null>;
  toast: (message: string) => void;
};

export const StaffContext = createContext<StaffContextValue | null>(null);

export function useStaff(): StaffContextValue {
  const value = useContext(StaffContext);
  if (!value) throw new Error('Staff context is missing.');
  return value;
}
