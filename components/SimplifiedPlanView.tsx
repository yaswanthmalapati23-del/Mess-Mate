'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock, Check, CheckCheck, Utensils, ChevronDown, Leaf, Sparkles,
} from 'lucide-react';
import { DailyMenuDay, MealItemRecommendation, MealSlot, UserProfile } from '@/lib/types';
import { DISH_LOOKUP } from '@/lib/data/messDishes';
import { calculateFullMealPlan } from '@/lib/nutrition/fitScore';
import { getMealSlotTargets } from '@/lib/nutrition/calculator';
import { saveStoredLog, getTodayDateStr, getStoredLogs, deleteStoredLog } from '@/lib/storage';
import { fireConfetti } from '@/lib/ui/confetti';
import { cn, Card, Button, Badge } from '@/components/ui/BaseComponents';

const MEAL_SLOTS: { id: MealSlot; label: string; icon: string; timing: string }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: '☕', timing: '7:30 – 9:30 AM' },
  { id: 'lunch', label: 'Lunch', icon: '🍛', timing: '12:30 – 2:30 PM' },
  { id: 'snacks', label: 'Snacks', icon: '🫖', timing: '5:00 – 6:30 PM' },
  { id: 'dinner', label: 'Dinner', icon: '🍲', timing: '7:30 – 9:30 PM' },
];

function getInitialSlotByTime(): MealSlot {
  const minutes = new Date().getHours() * 60 + new Date().getMinutes();
  if (minutes <= 570) return 'breakfast';
  if (minutes <= 870) return 'lunch';
  if (minutes <= 1110) return 'snacks';
  if (minutes <= 1290) return 'dinner';
  return 'breakfast';
}

interface SimplifiedPlanViewProps {
  currentDayMenu: DailyMenuDay;
  profile: UserProfile;
  onMealLogged: () => void;
  onOpenProfile?: () => void;
  initialSlot?: MealSlot;
  planRequestId?: number;
}

export const SimplifiedPlanView: React.FC<SimplifiedPlanViewProps> = ({
  currentDayMenu,
  profile,
  onMealLogged,
  initialSlot,
  planRequestId = 0,
}) => {
  const [activeSlot, setActiveSlot] = useState<MealSlot>(() => initialSlot || getInitialSlotByTime());

  useEffect(() => {
    if (planRequestId > 0 && initialSlot) {
      setActiveSlot(initialSlot);
    }
  }, [initialSlot, planRequestId]);
  const [loggedItemsMap, setLoggedItemsMap] = useState<Record<string, boolean>>({});
  const [expandedSlot, setExpandedSlot] = useState<MealSlot>(() => getInitialSlotByTime());

  const todayStr = getTodayDateStr();

  const refreshLoggedMap = useCallback(() => {
    const logs = getStoredLogs().filter((l) => l.dateStr === todayStr);
    const map: Record<string, boolean> = {};
    logs.forEach((l) => {
      if (l.dishId && l.mealSlot) {
        map[`${l.mealSlot}_${l.dishId}`] = true;
      }
    });
    setLoggedItemsMap(map);
  }, [todayStr]);

  useEffect(() => {
    refreshLoggedMap();
    const handleLogsUpdated = () => refreshLoggedMap();
    window.addEventListener('mess_mate_logs_updated', handleLogsUpdated);
    return () => window.removeEventListener('mess_mate_logs_updated', handleLogsUpdated);
  }, [refreshLoggedMap]);

  const slotDishIds = currentDayMenu.slots[activeSlot] || [];
  const availableDishes = slotDishIds
    .map((id) => DISH_LOOKUP.get(id))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  const fullMealPlan = calculateFullMealPlan(availableDishes, activeSlot, profile);
  const slotTargets = fullMealPlan.slotTargets || getMealSlotTargets(activeSlot, profile);
  const slotInfo = MEAL_SLOTS.find((s) => s.id === activeSlot) || MEAL_SLOTS[1];

  const plateCalories = fullMealPlan.totalCalories > 0 ? fullMealPlan.totalCalories : slotTargets.calories;
  const plateProtein = fullMealPlan.totalProtein > 0 ? fullMealPlan.totalProtein : slotTargets.proteinG;
  const plateCarbs = fullMealPlan.totalCarbs > 0 ? fullMealPlan.totalCarbs : slotTargets.carbsG;
  const plateFats = fullMealPlan.totalFat > 0 ? fullMealPlan.totalFat : slotTargets.fatG;

  const activeItems = fullMealPlan.items.filter((item) => item.quantityIndicator !== 'skip');
  const loggedCount = activeItems.filter((item) => loggedItemsMap[`${activeSlot}_${item.dishId}`]).length;
  const isFullMealLogged = activeItems.length > 0 && loggedCount === activeItems.length;

  const handleSelectSlot = (slot: MealSlot) => {
    setActiveSlot(slot);
    setExpandedSlot(slot);
  };

  const handleToggleSingleItem = (slot: MealSlot, item: MealItemRecommendation) => {
    const key = `${slot}_${item.dishId}`;
    const isCurrentlyLogged = Boolean(loggedItemsMap[key]);

    if (isCurrentlyLogged) {
      const existing = getStoredLogs().find(
        (l) => l.dateStr === todayStr && l.mealSlot === slot && l.dishId === item.dishId
      );
      if (existing) deleteStoredLog(existing.id);
      setLoggedItemsMap((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else {
      saveStoredLog({
        dateStr: todayStr,
        source: 'mess',
        mealSlot: slot,
        dishId: item.dishId,
        dishName: item.dish.name,
        portionCount: item.portionMultiplier,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
      });
      setLoggedItemsMap((prev) => ({ ...prev, [key]: true }));
      fireConfetti({
        particleCount: 30,
        spread: 50,
        origin: { y: 0.8 },
        colors: ['#1B5E4A', '#D8E8DE', '#004534', '#AEF0D6'],
      });
    }
    onMealLogged();
  };

  const handleLogFullMeal = () => {
    if (activeItems.length === 0) return;

    if (isFullMealLogged) {
      activeItems.forEach((item) => {
        const existing = getStoredLogs().find(
          (l) => l.dateStr === todayStr && l.mealSlot === activeSlot && l.dishId === item.dishId
        );
        if (existing) deleteStoredLog(existing.id);
      });
      setLoggedItemsMap((prev) => {
        const next = { ...prev };
        activeItems.forEach((item) => {
          delete next[`${activeSlot}_${item.dishId}`];
        });
        return next;
      });
    } else {
      const unlogged = activeItems.filter((item) => !loggedItemsMap[`${activeSlot}_${item.dishId}`]);
      unlogged.forEach((item) => {
        saveStoredLog({
          dateStr: todayStr,
          source: 'mess',
          mealSlot: activeSlot,
          dishId: item.dishId,
          dishName: item.dish.name,
          portionCount: item.portionMultiplier,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
        });
      });
      const newMap: Record<string, boolean> = { ...loggedItemsMap };
      activeItems.forEach((item) => {
        newMap[`${activeSlot}_${item.dishId}`] = true;
      });
      setLoggedItemsMap(newMap);
      fireConfetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.75 },
        colors: ['#1B5E4A', '#D8E8DE', '#004534', '#AEF0D6'],
      });
    }
    onMealLogged();
  };

  const renderMacroBar = (label: string, value: number, target: number, color: string) => (
    <div className="flex flex-col items-center text-center p-3 rounded-xl bg-[var(--color-bg)]">
      <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">{label}</span>
      <span className="text-lg font-extrabold text-[var(--color-text)] mt-0.5">{value}g</span>
      <div className="w-full h-1.5 bg-[var(--color-border-light)] rounded-full mt-2 overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, (value / Math.max(1, target)) * 100)}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      </div>
      <span className="text-[10px] text-[var(--color-text-muted)] mt-1 font-medium">Goal: {target}g</span>
    </div>
  );

  const MealSection = ({
    meal,
    dishes,
    isActive,
  }: {
    meal: typeof MEAL_SLOTS[number];
    dishes: MealItemRecommendation[];
    isActive: boolean;
  }) => {
    const isExpanded = expandedSlot === meal.id;
    const eligible = dishes.filter((d) => d.quantityIndicator !== 'skip');
    const logged = eligible.filter((d) => loggedItemsMap[`${meal.id}_${d.dishId}`]);
    const pending = eligible.filter((d) => !loggedItemsMap[`${meal.id}_${d.dishId}`]);
    const skipped = dishes.filter((d) => d.quantityIndicator === 'skip');

    return (
      <Card
        className={cn(
          'overflow-hidden transition-all duration-300',
          isActive && 'ring-2 ring-[var(--color-primary)] ring-offset-2 ring-offset-[var(--color-bg)]'
        )}
      >
        <button
          type="button"
          onClick={() => {
            setActiveSlot(meal.id);
            setExpandedSlot(meal.id);
          }}
          className="w-full flex items-center justify-between p-4 hover:bg-[var(--color-bg)]/60 transition-colors cursor-pointer text-left"
          aria-expanded={isExpanded}
          aria-label={`${meal.label} section (${logged.length} of ${eligible.length} logged)`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xl">{meal.icon}</span>
            <div className="min-w-0">
              <h3 className="font-bold text-[var(--color-text)] truncate">{meal.label}</h3>
              <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1">
                <Clock className="w-3 h-3" /> {meal.timing}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-xs font-bold',
                eligible.length > 0 && pending.length === 0
                  ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                  : 'bg-[var(--color-border-light)] text-[var(--color-text-muted)]'
              )}
            >
              {logged.length}/{eligible.length}
            </span>
            <ChevronDown
              className={cn('w-4 h-4 text-[var(--color-text-muted)] transition-transform', isExpanded && 'rotate-180')}
              aria-hidden="true"
            />
          </div>
        </button>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="border-t border-[var(--color-border-light)]"
            >
              <div className="p-4 space-y-3">
                {/* Pending Items */}
                {pending.map((item) => (
                  <motion.button
                    key={item.dishId}
                    type="button"
                    onClick={() => handleToggleSingleItem(meal.id, item)}
                    className={cn(
                      'w-full rounded-xl p-3.5 transition-all text-left flex items-center gap-3 cursor-pointer',
                      'bg-[var(--color-bg)] border border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                    )}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all bg-[var(--color-border-light)] border-2 border-[var(--color-border)]" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-[var(--color-text)] truncate">{item.dish.name}</h4>
                        {item.isTopPick && (
                          <Badge variant="success">
                            <Sparkles className="w-3 h-3 mr-1" /> Top Pick
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-[var(--color-text-muted)] mt-0.5 flex flex-wrap gap-2">
                        <span className="font-medium text-[var(--color-text)]">{item.recommendedServing}</span>
                        <span>•</span>
                        <span className="font-bold text-[var(--color-primary)]">{item.calories} kcal</span>
                        <span>•</span>
                        <span className="font-medium">{item.protein}g P</span>
                        <span>•</span>
                        <span>{item.carbs}g C</span>
                      </div>
                    </div>
                  </motion.button>
                ))}

                {/* Already Logged (tap pill to undo) */}
                {logged.length > 0 && (
                  <div className="pt-2 border-t border-[var(--color-border-light)]">
                    <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                      Logged (tap to undo)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {logged.map((item) => (
                        <button
                          key={item.dishId}
                          type="button"
                          onClick={() => handleToggleSingleItem(meal.id, item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] text-xs font-semibold cursor-pointer hover:brightness-95 transition-all"
                        >
                          <Check className="w-3 h-3" /> {item.dish.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Skipped Items */}
                {skipped.length > 0 && (
                  <div className="pt-2 border-t border-[var(--color-border-light)]">
                    <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                      Left Off Plate
                    </p>
                    <div className="space-y-1.5">
                      {skipped.map((item) => (
                        <div
                          key={item.dishId}
                          className="py-1.5 px-3 rounded-lg flex items-center justify-between text-[var(--color-text-muted)]/70"
                        >
                          <span className="text-xs line-through truncate max-w-[200px]">{item.dish.name}</span>
                          <Badge variant="warning">Skip</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    );
  };

  if (availableDishes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary-light)] flex items-center justify-center text-2xl mb-4">
          🍽️
        </div>
        <h3 className="text-lg font-bold text-[var(--color-text)]">No dishes for this meal</h3>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">Check the weekly menu for other days</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-lg bg-[var(--color-primary)] flex items-center justify-center text-white text-[10px] font-bold">
            {(profile.hostelBlock || 'MH').split(/[\s(]/)[0]}
          </span>
          <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
            Central Mess · VIT-AP
          </span>
        </div>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] text-xs font-bold">
          <Clock className="w-3.5 h-3.5" /> {slotInfo.timing}
        </div>
      </div>

      {/* Meal Slot Tabs */}
      <div className="px-4" role="tablist" aria-label="Select meal slot">
        <div className="grid grid-cols-4 gap-1.5">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot.id}
              type="button"
              role="tab"
              aria-selected={activeSlot === slot.id}
              onClick={() => handleSelectSlot(slot.id)}
              className={cn(
                'py-2 px-2 rounded-xl text-center transition-all duration-200 cursor-pointer flex flex-col items-center gap-1',
                activeSlot === slot.id
                  ? 'bg-[var(--color-primary)] text-white shadow-[var(--shadow-sm)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] bg-[var(--color-bg-elevated)] border border-[var(--color-border-light)]'
              )}
            >
              <span className="text-base">{slot.icon}</span>
              <span className="text-[11px] font-bold truncate">{slot.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Macro Target Card */}
      <div className="px-4">
        <Card className="p-4 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[var(--color-primary-light)]/40 pointer-events-none" />
          <div className="flex items-start justify-between relative z-10 mb-4">
            <div>
              <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                Suggested Serving
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-3xl font-extrabold text-[var(--color-primary)]">{plateCalories}</span>
                <span className="text-sm font-semibold text-[var(--color-text-muted)]">
                  / {slotTargets.calories} kcal
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-primary)] text-white shadow-[var(--shadow-xs)]">
              <Leaf className="w-4 h-4 text-[var(--color-primary-light)]" />
              <span className="text-xs font-bold">Target Plate</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {renderMacroBar('Protein', plateProtein, slotTargets.proteinG, '#1B5E4A')}
            {renderMacroBar('Carbs', plateCarbs, slotTargets.carbsG, '#53625A')}
            {renderMacroBar('Fats', plateFats, slotTargets.fatG, '#53625A')}
          </div>
        </Card>
      </div>

      {/* Primary Action Above Meals / Sticky Above Bottom Nav */}
      <div className="px-4">
        <Button
          onClick={handleLogFullMeal}
          className="w-full h-12 rounded-full"
          size="lg"
          variant={isFullMealLogged ? 'secondary' : 'primary'}
        >
          {isFullMealLogged ? (
            <>
              <CheckCheck className="w-4 h-4" />
              <span>{slotInfo.label} Logged ({plateCalories} kcal) · Tap to Undo</span>
            </>
          ) : (
            <>
              <Utensils className="w-4 h-4" />
              <span>Log {slotInfo.label} Plate ({plateCalories} kcal)</span>
            </>
          )}
        </Button>
      </div>

      {/* Meal Sections */}
      <div className="space-y-3 px-4">
        {MEAL_SLOTS.map((meal) => {
          const dishIds = currentDayMenu.slots[meal.id] || [];
          const dishes = dishIds
            .map((id) => DISH_LOOKUP.get(id))
            .filter((d): d is NonNullable<typeof d> => Boolean(d));

          const mealPlan = calculateFullMealPlan(dishes, meal.id, profile);
          const activeDishes = mealPlan.items.filter((i) => i.quantityIndicator !== 'skip');
          const skippedDishes = mealPlan.items.filter((i) => i.quantityIndicator === 'skip');
          const allDishes = [...activeDishes, ...skippedDishes];

          return (
            <MealSection
              key={meal.id}
              meal={meal}
              dishes={allDishes}
              isActive={activeSlot === meal.id}
            />
          );
        })}
      </div>
    </div>
  );
};
