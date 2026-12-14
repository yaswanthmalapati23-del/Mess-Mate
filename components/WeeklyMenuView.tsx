'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Utensils,
  ShoppingBag,
  CheckCircle2,
  Plus,
  Sunrise,
  Sun,
  Coffee,
  Moon,
  Drumstick,
  Store,
  ArrowRight,
} from 'lucide-react';
import { DailyMenuDay, UserProfile, FoodCourtItem, FoodCourtShop } from '@/lib/types';
import { DISH_LOOKUP } from '@/lib/data/messDishes';
import { FOOD_COURT_SHOPS, FOOD_COURT_ITEMS } from '@/lib/data/foodCourtItems';
import { cn, Card, CardContent, Badge, Button, Tabs, Input } from '@/components/ui/BaseComponents';

interface WeeklyMenuViewProps {
  monthlyMenu: DailyMenuDay[];
  profile: UserProfile;
  selectedDayNumber: number;
  isActive?: boolean;
  onSelectDay: (day: number) => void;
  onNavigateToPlan: () => void;
  onLogFoodCourt: (item: FoodCourtItem) => void;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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

const SLOTS = [
  { key: 'breakfast', label: 'Breakfast', shortLabel: 'B' },
  { key: 'lunch', label: 'Lunch', shortLabel: 'L' },
  { key: 'snacks', label: 'Snacks', shortLabel: 'S' },
  { key: 'dinner', label: 'Dinner', shortLabel: 'D' },
] as const;

type MealSlotKey = typeof SLOTS[number]['key'];

function renderSlotIcon(slotKey: MealSlotKey, className = 'w-4 h-4 text-[#1B5E4A]') {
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

function getCycleDateRangeLabel(days: DailyMenuDay[], refDate: Date): string {
  if (!days.length) return '';
  const monthShort = refDate.toLocaleDateString('en-US', { month: 'short' });
  const first = days[0].dayNumber;
  const last = days[days.length - 1].dayNumber;
  return first === last ? `${monthShort} ${first}` : `${monthShort} ${first}–${last}`;
}

type ViewMode = 'week' | 'month' | 'foodcourt';
type FoodCourtView = 'shops' | 'items';

export const WeeklyMenuView: React.FC<WeeklyMenuViewProps> = ({
  monthlyMenu,
  profile,
  selectedDayNumber,
  isActive = true,
  onSelectDay,
  onNavigateToPlan,
  onLogFoodCourt,
}) => {
  const referenceDate = useMemo(() => new Date(), []);
  const monthShort = referenceDate.toLocaleDateString('en-US', { month: 'short' });
  const todayDayNumber = Math.min(30, Math.max(1, referenceDate.getDate()));

  const weeks = useMemo(() => {
    const result: DailyMenuDay[][] = [];
    for (let i = 0; i < monthlyMenu.length; i += 7) {
      result.push(monthlyMenu.slice(i, i + 7));
    }
    return result;
  }, [monthlyMenu]);

  const initialWeekIdx = useMemo(() => {
    const idx = weeks.findIndex((wk) => wk.some((d) => d.dayNumber === todayDayNumber));
    return idx >= 0 ? idx : 0;
  }, [weeks, todayDayNumber]);

  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [currentWeek, setCurrentWeek] = useState<number>(initialWeekIdx);
  const [expandedDayNumber, setExpandedDayNumber] = useState<number | null>(null);
  const [foodCourtView, setFoodCourtView] = useState<FoodCourtView>('shops');
  const [selectedShop, setSelectedShop] = useState<FoodCourtShop | null>(null);
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [loggedBanner, setLoggedBanner] = useState<string | null>(null);

  const todayCardRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledTodayRef = useRef(false);

  // Sync default week if monthlyMenu finished loading after mount
  useEffect(() => {
    if (weeks.length > 0 && !hasScrolledTodayRef.current) {
      const idx = weeks.findIndex((wk) => wk.some((d) => d.dayNumber === todayDayNumber));
      if (idx >= 0) setCurrentWeek(idx);
    }
  }, [weeks, todayDayNumber]);

  // Open scrolled cleanly to today's card on first visit to Weekly Menu
  useEffect(() => {
    if (!isActive || viewMode !== 'week' || hasScrolledTodayRef.current) return;
    const el = todayCardRef.current;
    if (!el) return;
    const timer = setTimeout(() => {
      el.scrollIntoView({ behavior: 'auto', block: 'center' });
      hasScrolledTodayRef.current = true;
    }, 60);
    return () => clearTimeout(timer);
  }, [isActive, viewMode, currentWeek]);

  const isVegOnly = profile.messType === 'veg' || profile.dietPreference === 'veg';
  const currentWeekDays = weeks[currentWeek] || [];

  const getSlotDishes = (day: DailyMenuDay, slotKey: keyof typeof day.slots) => {
    const slotIds = day.slots[slotKey] || [];
    return slotIds
      .map((id) => {
        const dish = DISH_LOOKUP.get(id);
        const name = dish?.name || formatDishName(id);
        const nonVeg = isNonVegDish(name, dish?.category);
        return { id, name, nonVeg };
      })
      .filter((d) => !isVegOnly || !d.nonVeg);
  };

  const normalizedShopQuery = shopSearchQuery.trim().toLowerCase();
  const normalizedItemQuery = itemSearchQuery.trim().toLowerCase();

  const filteredShops = useMemo(() => {
    if (!normalizedShopQuery) return FOOD_COURT_SHOPS;
    return FOOD_COURT_SHOPS.filter((shop) => {
      const shopMatches =
        shop.name.toLowerCase().includes(normalizedShopQuery) ||
        shop.tagline.toLowerCase().includes(normalizedShopQuery) ||
        (shop.subcategories || []).some((s) => s.toLowerCase().includes(normalizedShopQuery));
      if (shopMatches) return true;
      return FOOD_COURT_ITEMS.some(
        (item) =>
          item.shopId === shop.id &&
          (!isVegOnly || item.category !== 'non-veg') &&
          item.name.toLowerCase().includes(normalizedShopQuery)
      );
    });
  }, [normalizedShopQuery, isVegOnly]);

  const filteredItems = useMemo(() => {
    return FOOD_COURT_ITEMS.filter((item) => {
      const matchesSearch =
        !normalizedItemQuery ||
        item.name.toLowerCase().includes(normalizedItemQuery) ||
        item.shopName.toLowerCase().includes(normalizedItemQuery) ||
        (item.subcategory || '').toLowerCase().includes(normalizedItemQuery);
      const matchesDiet = !isVegOnly || item.category !== 'non-veg';
      const matchesShop = !selectedShop || item.shopId === selectedShop.id;
      return matchesSearch && matchesDiet && matchesShop;
    });
  }, [normalizedItemQuery, isVegOnly, selectedShop]);

  const groupedItems = useMemo(() => {
    const groups: Record<string, FoodCourtItem[]> = {};
    filteredItems.forEach((item) => {
      if (!groups[item.shopId]) groups[item.shopId] = [];
      groups[item.shopId].push(item);
    });
    return groups;
  }, [filteredItems]);

  const handleTapFoodCourtItem = (item: FoodCourtItem) => {
    onLogFoodCourt(item);
    const msg = `Logged ${item.name} (+${item.calories} kcal)`;
    setLoggedBanner(msg);
    setTimeout(() => {
      setLoggedBanner((prev) => (prev === msg ? null : prev));
    }, 2500);
  };

  const weekRangeLabel = getCycleDateRangeLabel(currentWeekDays, referenceDate);

  return (
    <div className="space-y-4 animate-fade-in pb-24">
      {/* Screen Header */}
      <div className="flex items-center justify-between gap-3 px-4">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-[1.2] font-bold text-[#143026] tracking-tight">
            Weekly Menu
          </h1>
          <p className="text-[13px] font-medium text-[#4A6358] mt-1">
            {viewMode === 'week' && weekRangeLabel
              ? `Week ${currentWeek + 1} · ${weekRangeLabel}`
              : viewMode === 'month'
              ? `Full 30-Day Cycle · ${monthShort}`
              : 'Campus Food Court'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setViewMode((prev) => (prev === 'month' ? 'week' : 'month'));
            setFoodCourtView('shops');
          }}
          aria-label={viewMode === 'month' ? 'Switch to week view' : 'Switch to monthly calendar view'}
          title={viewMode === 'month' ? 'Switch to Week View' : '30-Day Calendar View'}
          className={cn(
            'min-h-[48px] px-3.5 rounded-full border inline-flex items-center gap-1.5 text-[13px] font-semibold transition-all cursor-pointer shrink-0 active:scale-95',
            viewMode === 'month'
              ? 'bg-[#1B5E4A] text-white border-[#1B5E4A] shadow-[var(--shadow-xs)]'
              : 'bg-[#D8E8DE] text-[#1B5E4A] border-[#A9BFB5]/60 hover:brightness-95'
          )}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>{viewMode === 'month' ? 'Week' : 'Calendar'}</span>
        </button>
      </div>

      {/* Logged Confirmation Toast */}
      {loggedBanner && (
        <div className="px-4">
          <div className="px-4 py-3 rounded-2xl bg-[#1B5E4A] text-white text-[13px] font-semibold flex items-center gap-2 shadow-[var(--shadow-sm)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{loggedBanner}</span>
          </div>
        </div>
      )}

      {/* Sticky Sub-Header: Mess/Food Court Switch + Week Tabs */}
      <div
        style={{
          top: 'calc(57px + max(8px, env(safe-area-inset-top, 0px)))',
        }}
        className="sticky z-30 bg-[#F8F6F1] border-b border-[#A9BFB5]/30 py-2.5 space-y-2.5"
      >
        <div className="px-4">
          <Tabs
            tabs={[
              { id: 'mess', label: 'Mess', icon: <Utensils className="w-4 h-4" /> },
              { id: 'foodcourt', label: 'Food Court', icon: <ShoppingBag className="w-4 h-4" /> },
            ]}
            activeTab={viewMode === 'foodcourt' ? 'foodcourt' : 'mess'}
            onChange={(tab) => {
              if (tab === 'foodcourt') {
                setViewMode('foodcourt');
                setFoodCourtView('shops');
                setSelectedShop(null);
              } else {
                setViewMode('week');
              }
            }}
            variant="segmented"
          />
        </div>

        {viewMode === 'week' && (
          <div className="flex gap-2 px-4 overflow-x-auto no-scrollbar pb-0.5">
            {weeks.map((wk, i) => {
              const range = getCycleDateRangeLabel(wk, referenceDate);
              const isSelectedWeek = currentWeek === i;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setViewMode('week');
                    setCurrentWeek(i);
                    setExpandedDayNumber(null);
                  }}
                  className={cn(
                    'flex-shrink-0 px-3.5 min-h-[40px] rounded-full text-xs font-semibold transition-all cursor-pointer border inline-flex items-center gap-1.5',
                    isSelectedWeek
                      ? 'bg-[#1B5E4A] text-white border-[#1B5E4A] shadow-[var(--shadow-xs)]'
                      : 'text-[#4A6358] hover:text-[#143026] bg-white border-[#A9BFB5]/50'
                  )}
                >
                  <span>{wk.length < 7 ? `Days ${wk[0]?.dayNumber}–${wk[wk.length - 1]?.dayNumber}` : `Week ${i + 1}`}</span>
                  <span className={cn('text-[11px]', isSelectedWeek ? 'text-white/85' : 'text-[#4A6358]')}>
                    {range}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* MESS VIEW - Week */}
      {viewMode === 'week' && (
        <div className="px-4 space-y-3">
          {currentWeekDays.map((day) => {
            const isToday = day.dayNumber === todayDayNumber;
            const isExpanded = expandedDayNumber === day.dayNumber;

            return (
              <div
                key={day.dayNumber}
                ref={isToday ? todayCardRef : undefined}
              >
                <Card
                  className={cn(
                    'overflow-hidden transition-all',
                    isToday && 'border-[#1B5E4A]/70 ring-1 ring-[#1B5E4A]/30'
                  )}
                >
                  {/* Day Header Button (tapping expands/collapses full meal list) */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedDayNumber((prev) => (prev === day.dayNumber ? null : day.dayNumber))
                    }
                    aria-expanded={isExpanded}
                    className="w-full text-left cursor-pointer block p-4 space-y-3"
                  >
                    {/* Date Row */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#A9BFB5]/25">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[18px] font-semibold text-[#143026] leading-tight">
                          {day.dayOfWeek.slice(0, 3)}, {monthShort} {day.dayNumber}
                        </span>
                        {isToday && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D8E8DE] text-[#1B5E4A] text-xs font-bold">
                            Today
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E4A]">
                        <span>{isExpanded ? 'Hide' : 'Full menu'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </div>

                    {/* Collapsed Summary: 1 concise line per meal of 2 key dishes + '+N items' */}
                    {!isExpanded && (
                      <div className="space-y-2.5">
                        {SLOTS.map((slot) => {
                          const dishes = getSlotDishes(day, slot.key);
                          const keyDishes = dishes.slice(0, 2);
                          const extraCount = Math.max(0, dishes.length - keyDishes.length);

                          return (
                            <div key={slot.key} className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="w-8 h-8 rounded-lg bg-[#D8E8DE] flex items-center justify-center shrink-0 mt-0.5"
                              >
                                {renderSlotIcon(slot.key)}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#4A6358] uppercase tracking-wide">
                                    {slot.label}
                                  </span>
                                  {extraCount > 0 && (
                                    <span className="text-xs font-semibold text-[#1B5E4A] shrink-0">
                                      +{extraCount} {extraCount === 1 ? 'item' : 'items'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[15px] font-medium text-[#143026] leading-snug mt-0.5">
                                  {keyDishes.length > 0
                                    ? keyDishes.map((d) => d.name).join(' · ')
                                    : 'No items listed'}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </button>

                  {/* Expanded Full Dish Breakdown */}
                  {isExpanded && (
                    <div className="px-4 pb-4 space-y-4">
                      {SLOTS.map((slot) => {
                        const dishes = getSlotDishes(day, slot.key);
                        return (
                          <div key={slot.key} className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="w-7 h-7 rounded-lg bg-[#D8E8DE] flex items-center justify-center shrink-0">
                                {renderSlotIcon(slot.key, 'w-4 h-4 text-[#1B5E4A]')}
                              </span>
                              <span className="text-[15px] font-semibold text-[#143026]">
                                {slot.label}
                              </span>
                              <span className="text-xs text-[#4A6358]">
                                ({dishes.length})
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {dishes.map((dish, idx) => (
                                <span
                                  key={dish.id || idx}
                                  className={cn(
                                    'px-3 py-1.5 rounded-full text-[13px] font-medium leading-snug inline-flex items-center gap-1.5',
                                    dish.nonVeg
                                      ? 'bg-[#FDF0EB] text-[#9A3412] border border-[#C2410C]/25'
                                      : 'bg-[#F8F6F1] text-[#143026] border border-[#A9BFB5]/45'
                                  )}
                                >
                                  {dish.nonVeg && <Drumstick className="w-3.5 h-3.5 shrink-0 text-[#C2410C]" />}
                                  <span>{dish.name}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      <Button
                        type="button"
                        onClick={() => onSelectDay(day.dayNumber)}
                        className="w-full"
                      >
                        <Utensils className="w-4 h-4" />
                        <span>View Plan for {monthShort} {day.dayNumber}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* MESS VIEW - Month */}
      {viewMode === 'month' && (
        <div className="px-4 space-y-3">
          <div className="grid grid-cols-7 gap-1 text-center pb-1">
            {DAY_LABELS.map((d) => (
              <div key={d} className="text-xs font-bold text-[#4A6358] uppercase py-1.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthlyMenu.map((day, idx) => {
              const isSelected = day.dayNumber === selectedDayNumber;
              const isToday = day.dayNumber === todayDayNumber;
              const dayIdx = DAY_LABELS.indexOf(day.dayOfWeek.slice(0, 3));
              const colStart = idx === 0 && dayIdx >= 0 ? dayIdx + 1 : undefined;

              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => onSelectDay(day.dayNumber)}
                  className={cn(
                    'rounded-xl flex flex-col items-center justify-center p-1.5 transition-all relative cursor-pointer min-h-[64px]',
                    isSelected && 'bg-[#1B5E4A] text-white shadow-[var(--shadow-sm)] z-10',
                    isToday &&
                      !isSelected &&
                      'bg-[#D8E8DE] border-2 border-[#1B5E4A]',
                    !isSelected &&
                      !isToday &&
                      'bg-white border border-[#A9BFB5]/45 hover:border-[#1B5E4A]/40'
                  )}
                  style={colStart ? { gridColumnStart: colStart } : undefined}
                >
                  <span
                    className={cn(
                      'text-sm font-bold leading-none',
                      isSelected
                        ? 'text-white'
                        : isToday
                        ? 'text-[#1B5E4A]'
                        : 'text-[#143026]'
                    )}
                  >
                    {day.dayNumber}
                  </span>
                  {isToday && !isSelected && (
                    <span className="text-[10px] font-bold bg-[#1B5E4A] text-white px-1.5 rounded-full mt-1">
                      Today
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* FOOD COURT VIEW - Shops */}
      {viewMode === 'foodcourt' && foodCourtView === 'shops' && (
        <>
          <div className="px-4">
            <Input
              placeholder="Search food court or dishes..."
              value={shopSearchQuery}
              onChange={(e) => setShopSearchQuery(e.target.value)}
              className="mb-1"
            />
          </div>
          <div className="px-4 space-y-3">
            {filteredShops.map((shop) => (
              <Card key={shop.id} className="overflow-hidden transition-all hover:shadow-[var(--shadow-md)]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedShop(shop);
                    setItemSearchQuery('');
                    setFoodCourtView('items');
                  }}
                  className="w-full text-left cursor-pointer block min-h-[72px]"
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-[#D8E8DE] flex items-center justify-center shrink-0">
                        <Store className="w-6 h-6 text-[#1B5E4A]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[15px] font-semibold text-[#143026] leading-snug">{shop.name}</h3>
                        <p className="text-xs text-[#4A6358] mt-0.5 leading-snug">{shop.tagline}</p>
                        <p className="text-xs font-semibold text-[#1B5E4A] mt-1">
                          {shop.priceRange}
                        </p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[#4A6358] shrink-0" />
                    </div>
                  </CardContent>
                </button>
              </Card>
            ))}

            {filteredShops.length === 0 && (
              <div className="text-center py-8 space-y-2">
                <p className="text-[15px] font-semibold text-[#4A6358]">
                  No outlets or dishes match &ldquo;{shopSearchQuery}&rdquo;
                </p>
                <Button variant="ghost" size="sm" onClick={() => setShopSearchQuery('')}>
                  Clear Search
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* FOOD COURT VIEW - Items */}
      {viewMode === 'foodcourt' && foodCourtView === 'items' && selectedShop && (
        <>
          <div className="flex items-center justify-between px-4">
            <Button
              variant="ghost"
              size="sm"
              className="min-h-[48px]"
              onClick={() => {
                setFoodCourtView('shops');
                setSelectedShop(null);
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>All Outlets</span>
            </Button>
            <span className="text-xs font-bold text-[#4A6358] uppercase tracking-wider">
              Tap item to log
            </span>
          </div>
          <div className="px-4">
            <Input
              placeholder={`Search inside ${selectedShop.name}...`}
              value={itemSearchQuery}
              onChange={(e) => setItemSearchQuery(e.target.value)}
              className="mb-1"
            />
          </div>
          <div className="px-4 space-y-3">
            {Object.entries(groupedItems).map(([shopId, items]) => {
              const shop = FOOD_COURT_SHOPS.find((s) => s.id === shopId);
              return (
                <Card key={shopId} className="overflow-hidden">
                  <CardContent className="p-0">
                    <div className="px-4 py-3 border-b border-[#A9BFB5]/25 flex items-center justify-between">
                      <h4 className="text-[18px] font-semibold text-[#143026]">{shop?.name || 'Menu Items'}</h4>
                      <span className="text-xs font-semibold text-[#4A6358]">
                        {items.length} items
                      </span>
                    </div>
                    <div className="space-y-2 p-4">
                      {items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleTapFoodCourtItem(item)}
                          className="w-full flex items-center justify-between gap-3 p-3 min-h-[56px] rounded-2xl border border-[#A9BFB5]/35 hover:bg-[#F8F6F1] hover:border-[#1B5E4A]/40 transition-colors text-left cursor-pointer active:scale-[0.99]"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h5 className="font-semibold text-[15px] text-[#143026] leading-snug">{item.name}</h5>
                              <Badge
                                variant={
                                  item.category === 'non-veg'
                                    ? 'nonveg'
                                    : item.category === 'egg'
                                    ? 'warning'
                                    : 'success'
                                }
                              >
                                {item.category}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-[#4A6358]">
                              <span>₹{item.price}</span>
                              <span>·</span>
                              <span>{item.calories} kcal</span>
                              <span>·</span>
                              <span className="font-semibold text-[#1B5E4A]">{item.protein}g protein</span>
                              {item.proteinPerRupee && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#1B5E4A] font-bold">
                                    {item.proteinPerRupee.toFixed(1)}g/₹
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <span className="w-10 h-10 rounded-full bg-[#D8E8DE] text-[#1B5E4A] flex items-center justify-center shrink-0">
                            <Plus className="w-5 h-5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {Object.keys(groupedItems).length === 0 && (
              <div className="text-center py-8 text-[#4A6358]">
                No items found
              </div>
            )}
          </div>
        </>
      )}

      {/* Action Button */}
      <div className="px-4 pt-2">
        <Button onClick={onNavigateToPlan} className="w-full" size="lg">
          <Utensils className="w-4 h-4" />
          <span>View Today&apos;s Plan</span>
        </Button>
      </div>
    </div>
  );
};
