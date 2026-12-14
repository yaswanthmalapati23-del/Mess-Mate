'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Sunrise,
  Sun,
  Coffee,
  Moon,
  Calendar,
  Clock,
  ArrowRight,
  ChevronRight,
  Flame,
  Drumstick,
} from 'lucide-react';
import { DailyMenuDay, DailyTrackingSummary, MealSlot, UserProfile } from '@/lib/types';
import { DISH_LOOKUP } from '@/lib/data/messDishes';
import { cn } from '@/components/ui/BaseComponents';

interface MealCarouselProps {
  currentDayMenu: DailyMenuDay;
  profile: UserProfile;
  todaySummary: DailyTrackingSummary;
  onNavigateToPlan: (slot?: MealSlot) => void;
  onNavigateToMenu: () => void;
}

const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', timing: '7:30 – 9:30 AM', startMin: 450, endMin: 570 },
  { key: 'lunch', label: 'Lunch', timing: '12:30 – 2:30 PM', startMin: 750, endMin: 870 },
  { key: 'snacks', label: 'Snacks', timing: '5:00 – 6:30 PM', startMin: 1020, endMin: 1110 },
  { key: 'dinner', label: 'Dinner', timing: '7:30 – 9:30 PM', startMin: 1170, endMin: 1290 },
] as const;

type MealSlotKey = typeof MEAL_SLOTS[number]['key'];

function renderMealSlotIcon(slotKey: MealSlotKey, className = 'w-5 h-5 text-[#1B5E4A]') {
  switch (slotKey) {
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

function formatDishName(rawId: string): string {
  return rawId
    .replace(/^dish_/, '')
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function isNonVegDish(name: string, category?: string): boolean {
  if (category === 'non-veg' || category === 'egg') return true;
  const lower = name.toLowerCase();
  return (
    lower.includes('egg') ||
    lower.includes('chicken') ||
    lower.includes('fish') ||
    lower.includes('mutton') ||
    lower.includes('prawn') ||
    lower.includes('meat') ||
    lower.includes('omelet')
  );
}

function getSlotDishes(dayMenu: DailyMenuDay, slotKey: MealSlotKey, profile: UserProfile) {
  const isVegOnly = profile.messType === 'veg' || profile.dietPreference === 'veg';
  const slotIds = dayMenu.slots[slotKey] || [];

  return slotIds
    .map((id) => {
      const dish = DISH_LOOKUP.get(id);
      const name = dish?.name || formatDishName(id);
      const nonVeg = isNonVegDish(name, dish?.category);
      return { id, name, nonVeg, category: dish?.category };
    })
    .filter((d) => !isVegOnly || !d.nonVeg);
}

function getLiveMealStatus(now: Date): {
  liveIndex: number;
  nextIndex: number;
  slotKey: MealSlotKey;
  text: string;
  isNow: boolean;
} {
  const minutes = now.getHours() * 60 + now.getMinutes();

  for (let i = 0; i < MEAL_SLOTS.length; i++) {
    const slot = MEAL_SLOTS[i];
    if (minutes < slot.startMin) {
      const diff = slot.startMin - minutes;
      const h = Math.floor(diff / 60);
      const m = diff % 60;
      return {
        liveIndex: i,
        nextIndex: i,
        slotKey: slot.key,
        text: `${slot.label} in ${h > 0 ? `${h}h ` : ''}${m}m`,
        isNow: false,
      };
    }
    if (minutes <= slot.endMin) {
      return {
        liveIndex: i,
        nextIndex: (i + 1) % MEAL_SLOTS.length,
        slotKey: slot.key,
        text: `${slot.label} serving now`,
        isNow: true,
      };
    }
  }

  const next = MEAL_SLOTS[0];
  const diff = 1440 - minutes + next.startMin;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return {
    liveIndex: 0,
    nextIndex: 0,
    slotKey: next.key,
    text: `Next: ${next.label} in ${h > 0 ? `${h}h ` : ''}${m}m`,
    isNow: false,
  };
}

export const MealCarousel: React.FC<MealCarouselProps> = ({
  currentDayMenu,
  profile,
  todaySummary,
  onNavigateToPlan,
  onNavigateToMenu,
}) => {
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const liveStatus = getLiveMealStatus(currentTime);
  const [selectedIndex, setSelectedIndex] = useState(() => liveStatus.liveIndex);
  const carouselRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const userInteractedRef = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Center the active/upcoming meal card on mount and viewport resize before user scrolls
  useEffect(() => {
    const snapToLiveCard = () => {
      if (userInteractedRef.current) return;
      const container = carouselRef.current;
      const cardEl = cardRefs.current[liveStatus.liveIndex];
      if (!container || !cardEl || container.clientWidth === 0) return;
      const targetLeft = cardEl.offsetLeft - (container.clientWidth - cardEl.clientWidth) / 2;
      container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' });
      setSelectedIndex(liveStatus.liveIndex);
    };

    const rafId = requestAnimationFrame(snapToLiveCard);
    const timeoutId = setTimeout(snapToLiveCard, 120);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && carouselRef.current) {
      ro = new ResizeObserver(() => snapToLiveCard());
      ro.observe(carouselRef.current);
    }

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      ro?.disconnect();
    };
  }, [liveStatus.liveIndex]);

  const scrollToIndex = useCallback((index: number) => {
    userInteractedRef.current = true;
    setSelectedIndex(index);
    const cardEl = cardRefs.current[index];
    const container = carouselRef.current;
    if (cardEl && container) {
      const targetLeft = cardEl.offsetLeft - (container.clientWidth - cardEl.clientWidth) / 2;
      container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, []);

  const handleCarouselScroll = useCallback(() => {
    const container = carouselRef.current;
    if (!container) return;
    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;
    cardRefs.current.forEach((el, idx) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.clientWidth / 2;
      const dist = Math.abs(containerCenter - elCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setSelectedIndex(closestIdx);
  }, []);

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const todayDayNum = Math.min(30, Math.max(1, currentTime.getDate()));
  const isViewingDifferentDay = currentDayMenu.dayNumber !== todayDayNum;

  const targetCal = todaySummary.calorieTarget || profile.targetCalories || 2100;
  const consumedCal = Math.round(todaySummary.caloriesConsumed || 0);
  const remainingCal = Math.max(0, targetCal - consumedCal);
  const overCal = Math.max(0, consumedCal - targetCal);
  const isOverCal = consumedCal > targetCal;
  const calPercent = Math.min(100, Math.round((consumedCal / Math.max(1, targetCal)) * 100));

  const targetProtein = profile.targetProteinG || todaySummary.proteinTarget || 110;
  const targetCarbs = profile.targetCarbsG || 240;
  const targetFat = profile.targetFatG || 65;

  const macroRows = [
    { label: 'Protein', val: Math.round(todaySummary.proteinConsumed * 10) / 10, target: targetProtein },
    { label: 'Carbs', val: Math.round(todaySummary.carbsConsumed * 10) / 10, target: targetCarbs },
    { label: 'Fat', val: Math.round(todaySummary.fatConsumed * 10) / 10, target: targetFat },
  ];

  const nextMealSlot = MEAL_SLOTS[liveStatus.nextIndex];
  const nextMealDishes = getSlotDishes(currentDayMenu, nextMealSlot.key, profile);
  const nextMealPreview = nextMealDishes.slice(0, 2).map((d) => d.name).join(' • ');

  return (
    <div className="space-y-4 animate-fade-in pb-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-4">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-[1.2] font-bold text-[#143026] tracking-tight">
            {isViewingDifferentDay ? `Day ${currentDayMenu.dayNumber} Menu` : "Today's Menu"}
          </h1>
          <p className="text-[13px] font-medium text-[#4A6358] mt-1">
            {isViewingDifferentDay
              ? `Cycle Day ${currentDayMenu.dayNumber} · ${currentDayMenu.dayOfWeek}`
              : formattedDate}
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToMenu}
          title="Open Weekly Menu"
          aria-label="Open Weekly Menu"
          className="min-h-[48px] px-3.5 rounded-full bg-[#D8E8DE] text-[#1B5E4A] border border-[#A9BFB5]/60 hover:brightness-95 active:scale-95 flex items-center gap-1.5 text-[13px] font-semibold transition-all shadow-[var(--shadow-xs)] shrink-0 cursor-pointer"
        >
          <Calendar className="w-4 h-4 shrink-0 text-[#1B5E4A]" />
          <span>Menu</span>
        </button>
      </div>

      {/* Live Meal Status Chip */}
      <div className="px-4 flex items-center">
        <button
          type="button"
          onClick={() => onNavigateToPlan(liveStatus.slotKey)}
          className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-full bg-[#D8E8DE] text-[#1B5E4A] border border-[#A9BFB5]/60 text-[13px] font-semibold shadow-[var(--shadow-xs)] hover:brightness-95 active:scale-95 transition-all cursor-pointer"
        >
          {liveStatus.isNow ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1B5E4A] opacity-60" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#1B5E4A]" />
            </span>
          ) : (
            <Clock className="w-3.5 h-3.5 shrink-0 text-[#1B5E4A]" />
          )}
          <span>{liveStatus.text}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>

      {/* Meal Carousel */}
      <div
        ref={carouselRef}
        onScroll={handleCarouselScroll}
        onPointerDown={() => {
          userInteractedRef.current = true;
        }}
        onTouchStart={() => {
          userInteractedRef.current = true;
        }}
        className="w-full overflow-x-auto snap-x snap-mandatory flex gap-3 px-4 pb-2 no-scrollbar"
        role="region"
        aria-label="Today's meals"
      >
        {MEAL_SLOTS.map((meal, i) => {
          const dishes = getSlotDishes(currentDayMenu, meal.key, profile);
          const isSelected = i === selectedIndex;
          const isServingNow = i === liveStatus.liveIndex && liveStatus.isNow;

          return (
            <div
              key={meal.key}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={cn(
                'snap-center w-[292px] flex-shrink-0 transition-opacity duration-200',
                isSelected ? 'opacity-100' : 'opacity-90'
              )}
            >
              <MealCard
                meal={meal}
                dishes={dishes}
                isServingNow={isServingNow}
                onTap={() => onNavigateToPlan(meal.key)}
              />
            </div>
          );
        })}
      </div>

      {/* Page Indicators */}
      <div className="flex items-center justify-center gap-2 px-4">
        {MEAL_SLOTS.map((slot, i) => (
          <button
            key={slot.key}
            type="button"
            onClick={() => scrollToIndex(i)}
            className="p-2 -m-2 cursor-pointer flex items-center justify-center min-h-[32px]"
            aria-label={`Go to ${slot.label}`}
            aria-current={i === selectedIndex ? 'true' : 'false'}
          >
            <span
              className={cn(
                'block h-2 rounded-full transition-all duration-200',
                i === selectedIndex
                  ? 'bg-[#1B5E4A] w-6'
                  : 'bg-[#A9BFB5] hover:bg-[#4A6358] w-2'
              )}
            />
          </button>
        ))}
      </div>

      {/* Quick Action Buttons */}
      <div className="flex gap-3 px-4">
        <button
          type="button"
          onClick={() => onNavigateToPlan(MEAL_SLOTS[selectedIndex]?.key)}
          className="flex-1 min-h-[48px] px-4 rounded-full bg-[#1B5E4A] hover:bg-[#004534] text-white font-semibold text-[15px] shadow-[var(--shadow-sm)] active:scale-[0.98] transition-all cursor-pointer"
        >
          View Today&apos;s Plan
        </button>
        <button
          type="button"
          onClick={onNavigateToMenu}
          className="flex-1 min-h-[48px] px-4 rounded-full bg-white text-[#143026] font-semibold text-[15px] border border-[#A9BFB5]/60 active:scale-[0.98] transition-all cursor-pointer shadow-[var(--shadow-xs)]"
        >
          Weekly Menu
        </button>
      </div>

      {/* Daily Summary & Macro Bars */}
      <section className="px-4 pt-2 space-y-3" aria-label="Daily nutrition summary">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] leading-[1.3] font-semibold text-[#143026]">
            Daily Summary
          </h2>
          <span className="text-xs font-medium text-[#4A6358]">
            {todaySummary.loggedCount} {todaySummary.loggedCount === 1 ? 'item' : 'items'} logged
          </span>
        </div>

        <div className="bg-white rounded-[20px] border border-[#A9BFB5]/45 p-4 space-y-4 shadow-[var(--shadow-sm)]">
          {/* Calorie Consumed vs Target Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
                  isOverCal ? 'bg-[#FEF3C7]' : 'bg-[#D8E8DE]'
                )}
              >
                <Flame className={cn('w-5 h-5', isOverCal ? 'text-[#B45309]' : 'text-[#1B5E4A]')} />
              </div>
              <div>
                <p className="text-xs font-medium text-[#4A6358]">Calories Today</p>
                <p className="text-[18px] font-bold text-[#143026] tabular-nums leading-tight">
                  {consumedCal.toLocaleString()}{' '}
                  <span className="text-[13px] font-medium text-[#4A6358]">
                    / {targetCal.toLocaleString()} kcal
                  </span>
                </p>
              </div>
            </div>

            <span
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold tabular-nums shrink-0',
                isOverCal
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#D8E8DE] text-[#1B5E4A]'
              )}
            >
              {isOverCal
                ? `+${overCal.toLocaleString()} over`
                : `${remainingCal.toLocaleString()} left`}
            </span>
          </div>

          {/* Calorie Progress Bar */}
          <div className={cn('h-2.5 w-full rounded-full overflow-hidden', isOverCal ? 'bg-[#FDE68A]' : 'bg-[#D8E8DE]')}>
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                isOverCal ? 'bg-[#D97706]' : 'bg-[#1B5E4A]'
              )}
              style={{ width: `${calPercent}%` }}
            />
          </div>

          {/* 3 Compact Macro Bars */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            {macroRows.map((macro) => {
              const isMacroOver = macro.val > macro.target;
              const pct = Math.min(100, Math.round((macro.val / Math.max(1, macro.target)) * 100));
              return (
                <div key={macro.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-xs font-semibold text-[#143026]">{macro.label}</span>
                    <span
                      className={cn(
                        'text-xs font-bold tabular-nums',
                        isMacroOver ? 'text-[#B45309]' : 'text-[#1B5E4A]'
                      )}
                    >
                      {macro.val}g
                    </span>
                  </div>
                  <div
                    className={cn(
                      'h-1.5 w-full rounded-full overflow-hidden',
                      isMacroOver ? 'bg-[#FDE68A]' : 'bg-[#D8E8DE]'
                    )}
                  >
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        isMacroOver ? 'bg-[#D97706]' : 'bg-[#1B5E4A]'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[12px] text-[#4A6358] tabular-nums">
                    Goal {macro.target}g
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Next Meal Card */}
        <button
          type="button"
          onClick={() => onNavigateToPlan(nextMealSlot.key)}
          className="w-full text-left bg-white rounded-[20px] border border-[#A9BFB5]/45 p-4 flex items-center gap-3 shadow-[var(--shadow-sm)] active:scale-[0.99] transition-transform cursor-pointer"
        >
          <div className="w-11 h-11 rounded-xl bg-[#D8E8DE] flex items-center justify-center shrink-0">
            {renderMealSlotIcon(nextMealSlot.key)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#1B5E4A]">
                Next meal
              </span>
              <span className="text-xs font-medium text-[#4A6358]">{nextMealSlot.timing}</span>
            </div>
            <p className="text-[15px] font-semibold text-[#143026] mt-0.5">
              {nextMealSlot.label}
            </p>
            {nextMealPreview && (
              <p className="text-[13px] text-[#4A6358] mt-0.5 leading-snug">
                {nextMealPreview}
              </p>
            )}
          </div>
          <ChevronRight className="w-5 h-5 text-[#1B5E4A] shrink-0" />
        </button>
      </section>
    </div>
  );
};

type MealSlotType = typeof MEAL_SLOTS[number];

interface MealCardProps {
  meal: MealSlotType;
  dishes: { id: string; name: string; nonVeg: boolean; category?: string }[];
  isServingNow: boolean;
  onTap: () => void;
}

function MealCard({ meal, dishes, isServingNow, onTap }: MealCardProps) {
  const previewDishes = dishes.slice(0, 3);
  const remainingCount = Math.max(0, dishes.length - 3);

  return (
    <button
      type="button"
      onClick={onTap}
      className={cn(
        'w-full text-left bg-white rounded-[20px] border border-[#A9BFB5]/45 shadow-[var(--shadow-sm)] p-4 space-y-4',
        'transition-all duration-200 active:scale-[0.99] cursor-pointer flex flex-col h-full min-h-[212px]'
      )}
      aria-label={`${meal.label}: ${dishes.length} dishes`}
    >
      {/* Meal Header */}
      <div className="flex items-center gap-3 w-full">
        <div className="w-11 h-11 rounded-xl bg-[#D8E8DE] flex items-center justify-center shrink-0">
          {renderMealSlotIcon(meal.key)}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-[18px] leading-[1.3] font-semibold text-[#143026]">
            {meal.label}
          </h2>
          <p className="text-[13px] font-medium text-[#4A6358]">{meal.timing}</p>
        </div>
        {isServingNow && (
          <span className="px-2.5 py-1 rounded-full bg-[#D8E8DE] text-[#1B5E4A] text-xs font-semibold shrink-0">
            Now
          </span>
        )}
      </div>

      {/* Dish Chips (max 3 items + '+N more', wrap cleanly with no ellipsis) */}
      <div className="flex flex-wrap gap-2 w-full">
        {previewDishes.map((dish, idx) => (
          <span
            key={dish.id || idx}
            className={cn(
              'px-3 py-1.5 rounded-full text-[13px] font-medium leading-snug inline-flex items-center gap-1.5 text-left',
              dish.nonVeg
                ? 'bg-[#FDF0EB] text-[#9A3412] border border-[#C2410C]/25'
                : 'bg-[#F8F6F1] text-[#143026] border border-[#A9BFB5]/40'
            )}
          >
            {dish.nonVeg && <Drumstick className="w-3.5 h-3.5 shrink-0 text-[#C2410C]" />}
            <span>{dish.name}</span>
          </span>
        ))}
        {remainingCount > 0 && (
          <span className="px-3 py-1.5 rounded-full bg-[#D8E8DE] text-[#1B5E4A] text-[13px] font-semibold">
            +{remainingCount} more
          </span>
        )}
      </div>

      {/* View Plan Affordance */}
      <div className="mt-auto pt-3 border-t border-[#A9BFB5]/30 w-full flex items-center justify-between text-[13px] font-semibold text-[#1B5E4A]">
        <span>View plan</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </div>
    </button>
  );
}
