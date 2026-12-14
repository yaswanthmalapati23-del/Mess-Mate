'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Flame, Zap, Heart, Moon, Target, CheckCircle2, Award,
  ChevronLeft, ChevronRight, Droplet, Footprints, Moon as MoonIcon,
} from 'lucide-react';
import { UserProfile, StudentAccount, DailyMenuDay, DailyTrackingSummary } from '@/lib/types';
import { getStoredLogs, getTodayDateStr } from '@/lib/storage';
import { cn, Card, CardContent, Badge } from '@/components/ui/BaseComponents';

interface ProgressTabProps {
  profile: UserProfile;
  student: StudentAccount | null;
  streakCount: number;
  todaySummary: DailyTrackingSummary;
  monthlyMenu: DailyMenuDay[];
  selectedDayNumber: number;
  onSelectDay: (day: number) => void;
}

const HABITS = [
  { id: 'water', label: 'Water (3L)', icon: Droplet, color: 'text-blue-500', bg: 'bg-blue-100 dark:bg-blue-900/30' },
  { id: 'walk', label: 'Walk (8k steps)', icon: Footprints, color: 'text-green-500', bg: 'bg-green-100 dark:bg-green-900/30' },
  { id: 'sleep', label: 'Sleep (7h)', icon: MoonIcon, color: 'text-purple-500', bg: 'bg-purple-100 dark:bg-purple-900/30' },
  { id: 'protein', label: 'Protein Goal', icon: Zap, color: 'text-[var(--color-primary)]', bg: 'bg-[var(--color-primary-light)]' },
];

function formatLocalDateStr(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export const ProgressTab: React.FC<ProgressTabProps> = ({
  profile,
  streakCount,
  todaySummary,
  monthlyMenu,
  selectedDayNumber,
  onSelectDay,
}) => {
  const [currentWeek, setCurrentWeek] = useState(0);
  const [habitLog, setHabitLog] = useState<Record<string, Record<string, boolean>>>({});
  const [allLogs, setAllLogs] = useState<ReturnType<typeof getStoredLogs>>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('mess_mate_habits');
        if (stored) setHabitLog(JSON.parse(stored));
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    setAllLogs(getStoredLogs());
  }, [todaySummary]);

  const weeklyStats = useMemo(() => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoStr = formatLocalDateStr(weekAgo);

    let weekCalories = 0;
    let weekProtein = 0;
    const daysWithLogs = new Set<string>();

    allLogs.forEach((log) => {
      if (log.dateStr >= weekAgoStr) {
        weekCalories += log.calories;
        weekProtein += log.protein;
        daysWithLogs.add(log.dateStr);
      }
    });

    return {
      calories: Math.round(weekCalories),
      protein: Math.round(weekProtein * 10) / 10,
      daysLogged: daysWithLogs.size,
    };
  }, [allLogs]);

  const weeks = useMemo(() => {
    const result: DailyMenuDay[][] = [];
    for (let i = 0; i < monthlyMenu.length; i += 7) {
      result.push(monthlyMenu.slice(i, i + 7));
    }
    return result;
  }, [monthlyMenu]);

  const safeWeekIdx = Math.min(currentWeek, Math.max(0, weeks.length - 1));
  const currentWeekDays = weeks[safeWeekIdx] || [];

  const toggleHabit = (habitId: string, date: string) => {
    setHabitLog((prev) => {
      const next = { ...prev };
      next[date] = { ...(prev[date] || {}), [habitId]: !prev[date]?.[habitId] };
      try {
        localStorage.setItem('mess_mate_habits', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const getHabitStreak = (habitId: string) => {
    let streak = 0;
    const today = getTodayDateStr();
    const checkDate = new Date();

    if (!habitLog[today]?.[habitId]) {
      checkDate.setDate(checkDate.getDate() - 1);
    }

    for (let i = 0; i < 30; i++) {
      const ds = formatLocalDateStr(checkDate);
      if (habitLog[ds]?.[habitId]) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  };

  const today = getTodayDateStr();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
  const todayDayNumber = Math.min(30, Math.max(1, now.getDate()));

  const macroRings = [
    {
      label: 'Calories',
      unit: 'kcal',
      value: Math.round(todaySummary.caloriesConsumed),
      target: profile.targetCalories,
      color: '#C2410C',
      bg: '#FDF0EB',
      icon: Flame,
    },
    {
      label: 'Protein',
      unit: 'g',
      value: Math.round(todaySummary.proteinConsumed),
      target: profile.targetProteinG,
      color: '#1B5E4A',
      bg: '#D6E6DC',
      icon: Zap,
    },
    {
      label: 'Carbs',
      unit: 'g',
      value: Math.round(todaySummary.carbsConsumed),
      target: profile.targetCarbsG,
      color: '#2563EB',
      bg: '#DBEAFE',
      icon: Heart,
    },
    {
      label: 'Fat',
      unit: 'g',
      value: Math.round(todaySummary.fatConsumed),
      target: profile.targetFatG,
      color: '#7C3AED',
      bg: '#EDE9FE',
      icon: Moon,
    },
  ];

  const radius = 40;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="space-y-4 animate-fade-in pb-24 px-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Progress</h1>
          <p className="text-xs font-semibold text-[var(--color-text-muted)] mt-0.5">Your nutrition journey</p>
        </div>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] text-xs font-bold">
          <Flame className="w-3.5 h-3.5" />
          <span>{streakCount} day streak</span>
        </div>
      </div>

      {/* Streak Card */}
      <Card>
        <CardContent className="pt-4 pb-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-light)] flex items-center justify-center shrink-0">
                <Flame className="w-6 h-6 text-[var(--color-primary)]" />
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                  Current Streak
                </p>
                <p className="text-3xl font-extrabold text-[var(--color-text)]">
                  {pluralize(streakCount, 'day')}
                </p>
              </div>
            </div>
            <Badge variant="success" className="px-3 py-1.5 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              {pluralize(todaySummary.loggedCount, 'meal')} today
            </Badge>
          </div>

          {/* Weekly Stats */}
          <div className="grid grid-cols-3 gap-2 mt-5 pt-5 border-t border-[var(--color-border-light)]">
            <div className="text-center">
              <p className="text-xl font-extrabold text-[var(--color-text)]">{weeklyStats.daysLogged}/7</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">Days Logged</p>
            </div>
            <div className="text-center border-x border-[var(--color-border-light)]">
              <p className="text-xl font-extrabold text-[var(--color-primary)]">
                {weeklyStats.calories.toLocaleString()}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)]">Week Calories</p>
            </div>
            <div className="text-center">
              <p className="text-xl font-extrabold text-[var(--color-text)]">{weeklyStats.protein}g</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">Week Protein</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Macro Rings */}
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-3">
            Today&apos;s Macros
          </p>
          <div className="grid grid-cols-2 gap-3">
            {macroRings.map((macro, i) => {
              const ratio = Math.min(1, macro.value / Math.max(1, macro.target));
              return (
                <motion.div
                  key={macro.label}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05, duration: 0.25 }}
                  className="p-3 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border-light)] flex items-center gap-3"
                >
                  <div className="relative w-14 h-14 shrink-0">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                      <circle cx="50" cy="50" r={radius} stroke={macro.bg} strokeWidth="9" fill="none" />
                      <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        stroke={macro.color}
                        strokeWidth="9"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - ratio)}
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <macro.icon className="w-4 h-4" style={{ color: macro.color }} />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[var(--color-text-muted)] uppercase">{macro.label}</p>
                    <p className="text-base font-extrabold text-[var(--color-text)] leading-tight whitespace-nowrap">
                      {macro.value}
                      <span className="text-[11px] font-semibold text-[var(--color-text-muted)] ml-0.5">
                        {macro.unit}
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] whitespace-nowrap">
                      / {macro.target} {macro.unit}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Habit Tracker */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Daily Habits</p>
            <Badge variant="default" className="text-[10px]">
              {HABITS.filter((h) => habitLog[today]?.[h.id]).length}/{HABITS.length} today
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {HABITS.map((habit) => {
              const isDone = Boolean(habitLog[today]?.[habit.id]);
              const streak = getHabitStreak(habit.id);
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => toggleHabit(habit.id, today)}
                  className={cn(
                    'p-3.5 rounded-xl border-2 transition-all text-left active:scale-[0.98] cursor-pointer',
                    isDone
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                      : 'border-[var(--color-border-light)] bg-[var(--color-bg)] hover:border-[var(--color-primary)]/50'
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', habit.bg)}>
                      <habit.icon className={cn('w-4 h-4', habit.color)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-[var(--color-text)]">{habit.label}</p>
                      <p className="text-xs text-[var(--color-text-muted)] mt-0.5 inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[#1B5E4A] shrink-0" />
                        <span>{streak}d</span>
                      </p>
                    </div>
                    <div
                      className={cn(
                        'w-5 h-5 rounded-full flex items-center justify-center transition-all shrink-0',
                        isDone
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'border-2 border-[var(--color-border)] bg-[var(--color-bg-elevated)]'
                      )}
                    >
                      {isDone && <CheckCircle2 className="w-3 h-3" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Weekly Overview */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Cycle Days</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous week"
                disabled={safeWeekIdx === 0}
                onClick={() => setCurrentWeek((w) => Math.max(0, w - 1))}
                className="p-1.5 rounded-lg bg-[var(--color-border-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 py-1 text-xs font-bold text-[var(--color-text-muted)] bg-[var(--color-bg)] rounded-full">
                {currentWeekDays.length < 7 && currentWeekDays.length > 0
                  ? `Days ${currentWeekDays[0].dayNumber}–${currentWeekDays[currentWeekDays.length - 1].dayNumber}`
                  : `Week ${safeWeekIdx + 1}`}
              </span>
              <button
                type="button"
                aria-label="Next week"
                disabled={safeWeekIdx >= weeks.length - 1}
                onClick={() => setCurrentWeek((w) => Math.min(weeks.length - 1, w + 1))}
                className="p-1.5 rounded-lg bg-[var(--color-border-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {currentWeekDays.map((day) => {
              const isSelected = day.dayNumber === selectedDayNumber;
              const isToday = day.dayNumber === todayDayNumber;
              const targetDateStr = `${currentYear}-${currentMonth}-${String(day.dayNumber).padStart(2, '0')}`;
              const dayLogs = allLogs.filter((l) => l.dateStr === targetDateStr);
              const loggedSlots = ['breakfast', 'lunch', 'snacks', 'dinner'].filter((slot) =>
                dayLogs.some((l) => l.mealSlot === slot)
              );

              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => onSelectDay(day.dayNumber)}
                  aria-label={`View Day ${day.dayNumber} (${day.dayOfWeek})`}
                  className={cn(
                    'rounded-xl flex flex-col items-center justify-center py-2 px-1 transition-all relative cursor-pointer min-h-[68px]',
                    isSelected && 'bg-[var(--color-primary)] text-white shadow-[var(--shadow-sm)] z-10',
                    isToday &&
                      !isSelected &&
                      'bg-[var(--color-primary-light)] border-2 border-[var(--color-primary)]',
                    !isSelected &&
                      !isToday &&
                      'bg-[var(--color-bg)] border border-[var(--color-border-light)] hover:border-[var(--color-primary)]/40'
                  )}
                >
                  <span
                    className={cn(
                      'text-[9px] font-bold uppercase',
                      isSelected ? 'text-white/80' : 'text-[var(--color-text-muted)]'
                    )}
                  >
                    {day.dayOfWeek.slice(0, 3)}
                  </span>
                  <span
                    className={cn(
                      'text-base font-extrabold leading-tight mt-0.5',
                      isSelected
                        ? 'text-white'
                        : isToday
                        ? 'text-[var(--color-primary)]'
                        : 'text-[var(--color-text)]'
                    )}
                  >
                    {day.dayNumber}
                  </span>
                  {loggedSlots.length > 0 && (
                    <div className="flex gap-0.5 justify-center mt-1">
                      {loggedSlots.map((slot) => (
                        <div
                          key={slot}
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            isSelected ? 'bg-white' : 'bg-[var(--color-primary)]'
                          )}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Achievements */}
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-3">
            Achievements
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'First Log', earned: todaySummary.loggedCount > 0 || allLogs.length > 0, icon: Award },
              { label: '3-Day Streak', earned: streakCount >= 3, icon: Flame },
              { label: 'Week Warrior', earned: streakCount >= 7, icon: Target },
              { label: 'Protein Pro', earned: todaySummary.isProteinGoalMet, icon: Zap },
              { label: 'Consistent', earned: weeklyStats.daysLogged >= 5, icon: CheckCircle2 },
            ].map((achievement) => (
              <Badge
                key={achievement.label}
                variant={achievement.earned ? 'success' : 'default'}
                className="flex items-center gap-1.5 px-3 py-1.5"
              >
                <achievement.icon
                  className={cn(
                    'w-3.5 h-3.5',
                    achievement.earned ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
                  )}
                />
                <span className="text-xs font-medium">{achievement.label}</span>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
