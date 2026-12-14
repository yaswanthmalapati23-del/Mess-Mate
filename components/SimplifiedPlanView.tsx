'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  CheckCheck,
  CheckCircle2,
  Utensils,
  Leaf,
  Sparkles,
  Sunrise,
  Sun,
  Coffee,
  Moon,
} from 'lucide-react';
import { DailyMenuDay, MealItemRecommendation, MealSlot, UserProfile } from '@/lib/types';
import { DISH_LOOKUP } from '@/lib/data/messDishes';
import { calculateFullMealPlan } from '@/lib/nutrition/fitScore';
import { getMealSlotTargets } from '@/lib/nutrition/calculator';
import { saveStoredLog, getTodayDateStr, getStoredLogs, deleteStoredLog } from '@/lib/storage';
import { fireConfetti } from '@/lib/ui/confetti';
import { cn, Card, Button, Badge } from '@/components/ui/BaseComponents';

const MEAL_SLOTS: { id: MealSlot; label: string; timing: string }[] = [
  { id: 'breakfast', label: 'Breakfast', timing: '7:30 – 9:30 AM' },
  { id: 'lunch', label: 'Lunch', timing: '12:30 – 2:30 PM' },
  { id: 'snacks', label: 'Snacks', timing: '5:00 – 6:30 PM' },
  { id: 'dinner', label: 'Dinner', timing: '7:30 – 9:30 PM' },
];

function renderSlotIcon(slot: MealSlot, className = 'w-5 h-5') {
  switch (slot) {
    case 'breakfast':
      return <Sunrise className={className} />;
    case 'lunch':
      return <Sun className={className} />;
    case 'snacks':
      return <Coffee className={className} />;
    case 'dinner':
      return <Moon className={className} />;
  }
}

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
  const [loggedItemsMap, setLoggedItemsMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (planRequestId > 0 && initialSlot) {
      setActiveSlot(initialSlot);
    }
  }, [initialSlot, planRequestId]);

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
  const skippedItems = fullMealPlan.items.filter((item) => item.quantityIndicator === 'skip');
  const loggedItems = activeItems.filter((item) => loggedItemsMap[`${activeSlot}_${item.dishId}`]);
  const pendingItems = activeItems.filter((item) => !loggedItemsMap[`${activeSlot}_${item.dishId}`]);
  const loggedCount = loggedItems.length;
  const isFullMealLogged = activeItems.length > 0 && loggedCount === activeItems.length;

  const isPlateCalOver = plateCalories > slotTargets.calories;
  const plateCalOver = Math.max(0, plateCalories - slotTargets.calories);
  const plateCalLeft = Math.max(0, slotTargets.calories - plateCalories);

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

  const renderMacroBar = (label: string, value: number, target: number) => {
    const isOver = value > target;
    const overAmount = Math.round((value - target) * 10) / 10;
    const barColor = isOver ? '#D97706' : '#1B5E4A';
    const trackBg = isOver ? 'bg-[#FDE68A]' : 'bg-[#D8E8DE]';

    return (
      <div className="flex flex-col items-center text-center p-3 rounded-2xl bg-[#F8F6F1] border border-[#A9BFB5]/30">
        <span className="text-xs font-semibold text-[#4A6358]">{label}</span>
        <span
          className={cn(
            'text-[18px] font-bold mt-0.5 tabular-nums',
            isOver ? 'text-[#B45309]' : 'text-[#143026]'
          )}
        >
          {value}g
        </span>
        <div className={cn('w-full h-1.5 rounded-full mt-2 overflow-hidden', trackBg)}>
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: barColor }}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, (value / Math.max(1, target)) * 100)}%` }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        </div>
        <span className="text-xs text-[#4A6358] mt-1.5 font-medium tabular-nums">
          Goal: {target}g
        </span>
        {isOver && (
          <span className="text-[11px] font-bold text-[#92400E] tabular-nums mt-0.5">
            +{overAmount}g over
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-24 animate-fade-in">
      {/* Screen Header Metadata */}
      <div className="flex items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2.5 py-1 rounded-full bg-[#1B5E4A] text-white text-xs font-semibold shrink-0">
            {(profile.hostelBlock || 'MH').split(/[\s(]/)[0]}
          </span>
          <span className="text-xs font-semibold text-[#4A6358] uppercase tracking-wider truncate">
            Central Mess · VIT-AP
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D8E8DE] text-[#1B5E4A] text-xs font-semibold shrink-0">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{slotInfo.timing}</span>
        </div>
      </div>

      {/* Segmented Meal Slot Tabs */}
      <div className="px-4" role="tablist" aria-label="Select meal slot">
        <div className="grid grid-cols-4 gap-2">
          {MEAL_SLOTS.map((slot) => {
            const isSelected = activeSlot === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveSlot(slot.id)}
                className={cn(
                  'py-2.5 px-1.5 min-h-[60px] rounded-2xl text-center transition-all duration-150 cursor-pointer flex flex-col items-center justify-center gap-1.5',
                  isSelected
                    ? 'bg-[#1B5E4A] text-white shadow-[var(--shadow-sm)]'
                    : 'text-[#143026] bg-white border border-[#A9BFB5]/45 hover:border-[#1B5E4A]/50'
                )}
              >
                <span
                  className={cn(
                    'w-8 h-8 rounded-xl flex items-center justify-center',
                    isSelected ? 'bg-white/15 text-white' : 'bg-[#D8E8DE] text-[#1B5E4A]'
                  )}
                >
                  {renderSlotIcon(slot.id, 'w-4 h-4')}
                </span>
                <span className="text-xs font-semibold">{slot.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {availableDishes.length === 0 ? (
        <div className="px-4">
          <Card className="p-8 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#D8E8DE] flex items-center justify-center mb-4">
              <Utensils className="w-6 h-6 text-[#1B5E4A]" />
            </div>
            <h3 className="text-[18px] font-semibold text-[#143026]">No dishes for {slotInfo.label}</h3>
            <p className="text-[15px] text-[#4A6358] mt-1">
              Check Weekly Menu for other days
            </p>
          </Card>
        </div>
      ) : (
        <>
          {/* Suggested Serving Macro Card */}
          <div className="px-4">
            <Card className="p-4 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#4A6358] uppercase tracking-wider">
                    Suggested Serving
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mt-1">
                    <span
                      className={cn(
                        'text-[28px] leading-none font-bold tabular-nums',
                        isPlateCalOver ? 'text-[#B45309]' : 'text-[#1B5E4A]'
                      )}
                    >
                      {plateCalories}
                    </span>
                    <span className="text-[15px] font-medium text-[#4A6358] tabular-nums">
                      / {slotTargets.calories} kcal
                    </span>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums',
                        isPlateCalOver
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#D8E8DE] text-[#1B5E4A]'
                      )}
                    >
                      {isPlateCalOver ? `+${plateCalOver} kcal over` : `${plateCalLeft} kcal left`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1B5E4A] text-white shrink-0">
                  <Leaf className="w-3.5 h-3.5 text-[#D8E8DE]" />
                  <span className="text-xs font-semibold">Target Plate</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {renderMacroBar('Protein', plateProtein, slotTargets.proteinG)}
                {renderMacroBar('Carbs', plateCarbs, slotTargets.carbsG)}
                {renderMacroBar('Fats', plateFats, slotTargets.fatG)}
              </div>
            </Card>
          </div>

          {/* Primary CTA */}
          <div className="px-4 space-y-1.5">
            <Button
              onClick={handleLogFullMeal}
              className="w-full"
              size="lg"
              variant={isFullMealLogged ? 'secondary' : 'primary'}
            >
              {isFullMealLogged ? (
                <>
                  <CheckCheck className="w-5 h-5" />
                  <span>{slotInfo.label} Logged ({plateCalories} kcal)</span>
                </>
              ) : (
                <>
                  <Utensils className="w-5 h-5" />
                  <span>Log {slotInfo.label} Plate ({plateCalories} kcal)</span>
                </>
              )}
            </Button>
            {isFullMealLogged && (
              <p className="text-center text-xs font-medium text-[#4A6358]">
                Tap above to undo full {slotInfo.label.toLowerCase()} log
              </p>
            )}
          </div>

          {/* Selected Meal Dishes Detail */}
          <div className="px-4">
            <Card className="p-4 space-y-4">
              {/* Meal Detail Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#A9BFB5]/30">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#D8E8DE] flex items-center justify-center shrink-0">
                    {renderSlotIcon(activeSlot, 'w-5 h-5 text-[#1B5E4A]')}
                  </div>
                  <div>
                    <h2 className="text-[18px] font-semibold text-[#143026] leading-snug">
                      {slotInfo.label}
                    </h2>
                    <p className="text-xs font-medium text-[#4A6358] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{slotInfo.timing}</span>
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-semibold tabular-nums',
                    activeItems.length > 0 && pendingItems.length === 0
                      ? 'bg-[#D8E8DE] text-[#1B5E4A]'
                      : 'bg-[#F8F6F1] text-[#4A6358] border border-[#A9BFB5]/40'
                  )}
                >
                  {loggedCount}/{activeItems.length} logged
                </span>
              </div>

              {/* Logged Items Section */}
              {loggedItems.length > 0 && (
                <div className="space-y-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#143026] uppercase tracking-wider">
                      Logged
                    </h3>
                    <p className="text-xs text-[#4A6358] mt-0.5">
                      Tap an item to undo
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {loggedItems.map((item) => (
                      <button
                        key={item.dishId}
                        type="button"
                        onClick={() => handleToggleSingleItem(activeSlot, item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-full bg-[#D8E8DE] border border-[#1B5E4A]/35 text-[#1B5E4A] text-[13px] font-semibold cursor-pointer hover:brightness-95 active:scale-95 transition-all text-left"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#1B5E4A]" />
                        <span>{item.dish.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Recommended Pending Dishes */}
              {pendingItems.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-[#4A6358] uppercase tracking-wider">
                    Tap to Log Dish
                  </h3>
                  {pendingItems.map((item) => (
                    <motion.button
                      key={item.dishId}
                      type="button"
                      onClick={() => handleToggleSingleItem(activeSlot, item)}
                      className="w-full rounded-2xl p-3.5 min-h-[56px] transition-all text-left flex items-center gap-3 cursor-pointer bg-[#F8F6F1] border border-[#A9BFB5]/45 hover:border-[#1B5E4A]/50"
                      whileTap={{ scale: 0.98 }}
                    >
                      <div className="w-7 h-7 rounded-full shrink-0 border-2 border-[#A9BFB5] bg-white" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <h4 className="text-[15px] font-semibold text-[#143026] leading-snug">
                            {item.dish.name}
                          </h4>
                          {item.isTopPick && (
                            <Badge variant="success">
                              <Sparkles className="w-3 h-3" /> Top Pick
                            </Badge>
                          )}
                        </div>
                        <div className="text-[13px] text-[#4A6358] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-medium text-[#143026]">{item.recommendedServing}</span>
                          <span>·</span>
                          <span className="font-semibold text-[#1B5E4A]">{item.calories} kcal</span>
                          <span>·</span>
                          <span>{item.protein}g P</span>
                          <span>·</span>
                          <span>{item.carbs}g C</span>
                        </div>
                      </div>
                    </motion.button>
                  ))}
                </div>
              )}

              {/* Left Off Plate / Skipped Dishes */}
              {skippedItems.length > 0 && (
                <div className="pt-3 border-t border-[#A9BFB5]/25 space-y-2">
                  <h3 className="text-xs font-bold text-[#4A6358] uppercase tracking-wider">
                    Left Off Plate
                  </h3>
                  <div className="space-y-1.5">
                    {skippedItems.map((item) => (
                      <div
                        key={item.dishId}
                        className="py-2 px-3 rounded-xl bg-[#F8F6F1]/70 flex items-center justify-between gap-3 text-[#4A6358]"
                      >
                        <span className="text-[13px] line-through leading-snug">
                          {item.dish.name}
                        </span>
                        <Badge variant="warning">Skip</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
