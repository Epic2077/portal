export type WorkingDaysType = {
  workingDays: {
    isoDate: string;
    weekdayName: string;
    dayOfMonth: number;
    dish: string | null;
    reservedCount: number;
    cost: number;
  }[];
};
