'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { DailyMenuDay, UserProfile } from '@/lib/types';
import { DISH_LOOKUP } from '@/lib/data/messDishes';
import { cn } from '@/components/ui/BaseComponents';

interface MealCarouselProps {
  currentDayMenu: DailyMenuDay;
  profile: UserProfile;
  onNavigateToPlan: () => void;
  onNavigateToMenu: () => void;
}

const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', timing: '7:30 – 9:30 AM', startMin: 450, endMin: 570, icon: '🌅', color: 'bg-[#D6E6DC]' },
  { key: 'lunch', label: 'Lunch', timing: '12:30 – 2:30 PM', startMin: 750, endMin: 870, icon: '☀️', color: 'bg-[#FFF3D6]' },
  { key: 'snacks', label: 'Snacks', timing: '5:00 – 6:30 PM', startMin: 1020, endMin: 1110, icon: '☕', color: 'bg-[#EAE8E3]' },
  { key: 'dinner', label: 'Dinner', timing: '7:30 – 9:30 PM', startMin: 1170, endMin: 1290, icon: '🌙', color: 'bg-[#D6E6DC]' },
] as const;

type MealSlotKey = typeof MEAL_SLOTS[number]['key'];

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
  icon: string;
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
        icon: slot.icon,
        text: `${slot.label} in ${h > 0 ? `${h}h ` : ''}${m}m`,
        isNow: false,
      };
    }
    if (minutes <= slot.endMin) {
      return {
        liveIndex: i,
        icon: slot.icon,
        text: `${slot.label} serving now`,
        isNow: true,
      };
    }
  }

  // After dinner -> next is tomorrow's Breakfast
  const next = MEAL_SLOTS[0];
  const diff = 1440 - minutes + next.startMin;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return {
    liveIndex: 0,
    icon: next.icon,
    text: `Next: ${next.label} in ${h > 0 ? `${h}h ` : ''}${m}m`,
    isNow: false,
  };
}

export const MealCarousel: React.FC<MealCarouselProps> = ({
  currentDayMenu,
  profile,
  onNavigateToPlan,
  onNavigateToMenu,
}) => {
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const liveStatus = getLiveMealStatus(currentTime);
  const [selectedIndex, setSelectedIndex] = useState(() => liveStatus.liveIndex);
  const carouselRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const scrollToIndex = useCallback((index: number) => {
    setSelectedIndex(index);
    const cardEl = cardRefs.current[index];
    if (cardEl && carouselRef.current) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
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

  return (
    <div className="space-y-5 animate-fade-in pb-6">
      {/* Header */}
      <div className="flex items-start justify-between px-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">
            {isViewingDifferentDay ? `Day ${currentDayMenu.dayNumber} Menu` : "Today's Menu"}
          </h1>
          <p className="text-xs font-semibold text-[var(--color-text-muted)] mt-0.5">
            {isViewingDifferentDay
              ? `Cycle Day ${currentDayMenu.dayNumber} · ${currentDayMenu.dayOfWeek}`
              : formattedDate}
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToMenu}
          className="w-10 h-10 rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] hover:brightness-95 active:scale-95 flex items-center justify-center transition-all shadow-[var(--shadow-xs)]"
          aria-label="Open weekly menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </button>
      </div>

      {/* Live Meal Countdown Pill */}
      <div className="px-4">
        <div
          className={cn(
            'w-full py-2.5 px-4 rounded-2xl border border-[var(--color-primary)]/30 flex items-center justify-center gap-2 font-bold text-xs shadow-[var(--shadow-xs)]',
            liveStatus.isNow
              ? 'bg-[var(--color-primary)] text-white animate-pulseSoft'
              : 'bg-[var(--color-bg-elevated)] text-[var(--color-primary)]'
          )}
        >
          <span className="text-sm">{liveStatus.icon}</span>
          <span>{liveStatus.text}</span>
        </div>
      </div>

      {/* Meal Carousel */}
      <div
        ref={carouselRef}
        onScroll={handleCarouselScroll}
        className="w-full overflow-x-auto snap-x snap-mandatory flex gap-3 px-4 pb-3 no-scrollbar"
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
                'snap-center w-[285px] flex-shrink-0 transition-all duration-300',
                isSelected ? 'opacity-100' : 'opacity-85'
              )}
            >
              <MealCard
                meal={meal}
                dishes={dishes}
                isServingNow={isServingNow}
                onTap={onNavigateToPlan}
              />
            </div>
          );
        })}
      </div>

      {/* Page Indicators */}
      <div className="flex items-center justify-center gap-1.5 px-4">
        {MEAL_SLOTS.map((slot, i) => (
          <button
            key={slot.key}
            type="button"
            onClick={() => scrollToIndex(i)}
            className={cn(
              'h-2 rounded-full transition-all duration-200 cursor-pointer',
              i === selectedIndex
                ? 'bg-[var(--color-primary)] w-6'
                : 'bg-[var(--color-border)] hover:bg-[var(--color-text-muted)] w-2'
            )}
            aria-label={`Go to ${slot.label}`}
            aria-current={i === selectedIndex ? 'true' : 'false'}
          />
        ))}
      </div>

      {/* Quick Action Buttons */}
      <div className="flex gap-3 px-4">
        <button
          type="button"
          onClick={onNavigateToPlan}
          className="flex-1 py-3 px-4 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm shadow-[var(--shadow-sm)] active:scale-[0.98] transition-transform cursor-pointer"
        >
          View Today&apos;s Plan
        </button>
        <button
          type="button"
          onClick={onNavigateToMenu}
          className="flex-1 py-3 px-4 rounded-xl bg-[var(--color-bg-elevated)] text-[var(--color-text)] font-bold text-sm border border-[var(--color-border-light)] active:scale-[0.98] transition-transform cursor-pointer shadow-[var(--shadow-xs)]"
        >
          Weekly Menu
        </button>
      </div>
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
  return (
    <button
      type="button"
      onClick={onTap}
      className={cn(
        'w-full text-left bg-[var(--color-bg-elevated)] rounded-2xl border border-[var(--color-border-light)] shadow-[var(--shadow-sm)] p-5 space-y-4',
        'transition-all duration-200 active:scale-[0.99] cursor-pointer',
        'flex flex-col h-full'
      )}
      aria-label={`${meal.label}: ${dishes.length} dishes`}
    >
      {/* Meal Header */}
      <div className="flex items-center gap-3 w-full">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-[var(--shadow-xs)] shrink-0',
            meal.color
          )}
        >
          {meal.icon}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-extrabold text-[var(--color-text)] truncate">{meal.label}</h2>
          <p className="text-[11px] font-semibold text-[var(--color-text-muted)]">{meal.timing}</p>
        </div>
        {isServingNow && (
          <span className="px-2 py-0.5 rounded-full bg-[var(--color-primary)] text-white text-[10px] font-bold shrink-0">
            Now
          </span>
        )}
      </div>

      {/* Dish Pills */}
      <div className="flex flex-wrap gap-2 w-full">
        {dishes.slice(0, 6).map((dish, idx) => (
          <span
            key={dish.id || idx}
            className={cn(
              'px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 transition-colors',
              dish.nonVeg
                ? 'bg-[var(--color-accent-light)] text-[var(--color-accent)] border border-[var(--color-accent)]/30'
                : 'bg-[var(--color-border-light)] text-[var(--color-text)]'
            )}
          >
            {dish.nonVeg && <span className="text-[10px]">🍗</span>}
            <span className="truncate max-w-[140px]">{dish.name}</span>
          </span>
        ))}
        {dishes.length > 6 && (
          <span className="px-2.5 py-1 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] text-xs font-bold">
            +{dishes.length - 6} more
          </span>
        )}
      </div>
    </button>
  );
}
