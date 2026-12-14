'use client';

import React, { useState, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Utensils, ShoppingBag, CheckCircle2, Plus } from 'lucide-react';
import { DailyMenuDay, UserProfile, FoodCourtItem, FoodCourtShop } from '@/lib/types';
import { DISH_LOOKUP } from '@/lib/data/messDishes';
import { FOOD_COURT_SHOPS, FOOD_COURT_ITEMS } from '@/lib/data/foodCourtItems';
import { cn, Card, CardContent, Badge, Button, Tabs, Input } from '@/components/ui/BaseComponents';

interface WeeklyMenuViewProps {
  monthlyMenu: DailyMenuDay[];
  profile: UserProfile;
  selectedDayNumber: number;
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
  { key: 'breakfast', label: 'B', icon: '🌅', color: 'bg-[#D6E6DC]' },
  { key: 'lunch', label: 'L', icon: '☀️', color: 'bg-[#FFF3D6]' },
  { key: 'snacks', label: 'S', icon: '☕', color: 'bg-[#EAE8E3]' },
  { key: 'dinner', label: 'D', icon: '🌙', color: 'bg-[#D6E6DC]' },
] as const;

type ViewMode = 'week' | 'month' | 'foodcourt';
type FoodCourtView = 'shops' | 'items';

export const WeeklyMenuView: React.FC<WeeklyMenuViewProps> = ({
  monthlyMenu,
  profile,
  selectedDayNumber,
  onSelectDay,
  onNavigateToPlan,
  onLogFoodCourt,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [currentWeek, setCurrentWeek] = useState(0);
  const [foodCourtView, setFoodCourtView] = useState<FoodCourtView>('shops');
  const [selectedShop, setSelectedShop] = useState<FoodCourtShop | null>(null);
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [loggedBanner, setLoggedBanner] = useState<string | null>(null);

  const isVegOnly = profile.messType === 'veg' || profile.dietPreference === 'veg';

  // Build all weeks so Days 29 and 30 are always accessible (5 weeks total)
  const weeks = useMemo(() => {
    const result: DailyMenuDay[][] = [];
    for (let i = 0; i < monthlyMenu.length; i += 7) {
      result.push(monthlyMenu.slice(i, i + 7));
    }
    return result;
  }, [monthlyMenu]);

  const currentWeekDays = weeks[currentWeek] || [];
  const today = new Date().getDate();
  const todayDayNumber = Math.min(30, Math.max(1, today));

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
    setLoggedBanner(`Logged ${item.name} (+${item.calories} kcal)`);
    setTimeout(() => {
      setLoggedBanner((prev) => (prev === `Logged ${item.name} (+${item.calories} kcal)` ? null : prev));
    }, 2500);
  };

  const firstDay = currentWeekDays[0];
  const lastDay = currentWeekDays[currentWeekDays.length - 1];

  return (
    <div className="space-y-4 animate-fade-in pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Weekly Menu</h1>
          <p className="text-xs font-semibold text-[var(--color-text-muted)] mt-0.5">
            {viewMode === 'week' && firstDay && lastDay
              ? `Week ${currentWeek + 1} · Days ${firstDay.dayNumber}–${lastDay.dayNumber} (${firstDay.dayOfWeek.slice(0, 3)}–${lastDay.dayOfWeek.slice(0, 3)})`
              : viewMode === 'month'
              ? 'Full 30-Day Rotation'
              : 'Campus Food Court'}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setViewMode((prev) => (prev === 'month' ? 'week' : 'month'));
            setFoodCourtView('shops');
          }}
          aria-label={viewMode === 'month' ? 'Switch to week view' : 'Switch to 30-day calendar view'}
          title={viewMode === 'month' ? 'Week View' : '30-Day Calendar'}
          className={viewMode === 'month' ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]' : ''}
        >
          <Calendar className="w-5 h-5" />
        </Button>
      </div>

      {/* Logged Confirmation Toast */}
      {loggedBanner && (
        <div className="px-4">
          <div className="px-4 py-2.5 rounded-2xl bg-[#1B5E4A] text-white text-xs font-bold flex items-center gap-2 shadow-[var(--shadow-sm)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{loggedBanner}</span>
          </div>
        </div>
      )}

      {/* Mess / Food Court Toggle */}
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

      {/* MESS VIEW - Week */}
      {viewMode === 'week' && (
        <>
          {/* Week Selector */}
          <div className="flex gap-2 px-4 overflow-x-auto no-scrollbar pb-1">
            {weeks.map((wk, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setViewMode('week');
                  setCurrentWeek(i);
                }}
                className={cn(
                  'flex-shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border',
                  currentWeek === i
                    ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] bg-[var(--color-bg-elevated)] border-[var(--color-border-light)]'
                )}
              >
                {wk.length < 7 ? `Days ${wk[0]?.dayNumber}–${wk[wk.length - 1]?.dayNumber}` : `Week ${i + 1}`}
              </button>
            ))}
          </div>

          {/* Week Grid */}
          <div className="px-4 space-y-3">
            {currentWeekDays.map((day) => {
              const isSelected = day.dayNumber === selectedDayNumber;
              const isToday = day.dayNumber === todayDayNumber;

              return (
                <Card
                  key={day.dayNumber}
                  className={cn(
                    'overflow-hidden transition-all',
                    isSelected && 'ring-2 ring-[var(--color-primary)] ring-offset-2 ring-offset-[var(--color-bg)]',
                    isToday && 'border-[var(--color-primary)]/50'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDay(day.dayNumber)}
                    className="w-full text-left cursor-pointer block"
                    aria-label={`Select Day ${day.dayNumber} (${day.dayOfWeek})`}
                  >
                    <CardContent className="p-0">
                      <div className="grid grid-cols-[auto_1fr]">
                        {/* Day Header */}
                        <div
                          className={cn(
                            'px-4 py-3 flex flex-col items-center justify-center min-w-[64px]',
                            isSelected ? 'bg-[var(--color-primary)] text-white' : 'bg-[var(--color-bg)]'
                          )}
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider">
                            {day.dayOfWeek.slice(0, 3)}
                          </span>
                          <span
                            className={cn(
                              'text-2xl font-extrabold',
                              isToday && !isSelected && 'text-[var(--color-primary)]'
                            )}
                          >
                            {day.dayNumber}
                          </span>
                          {isToday && !isSelected && (
                            <span className="text-[10px] font-bold bg-[var(--color-primary)] text-white px-1.5 py-0.5 rounded-full mt-1">
                              Today
                            </span>
                          )}
                        </div>

                        {/* Meal Slots */}
                        <div className="p-3 space-y-2 min-w-0">
                          {SLOTS.map((slot) => {
                            const dishes = getSlotDishes(day, slot.key);
                            return (
                              <div key={slot.key} className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-sm',
                                    slot.color
                                  )}
                                >
                                  {slot.icon}
                                </span>
                                <span className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase w-5 text-center shrink-0">
                                  {slot.label}
                                </span>
                                <div className="flex-1 flex flex-wrap gap-1.5 min-w-0">
                                  {dishes.slice(0, 4).map((dish, idx) => (
                                    <span
                                      key={dish.id || idx}
                                      className={cn(
                                        'px-2 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-1 max-w-[110px]',
                                        dish.nonVeg
                                          ? 'bg-[var(--color-accent-light)] text-[var(--color-accent)] border border-[var(--color-accent)]/30'
                                          : 'bg-[var(--color-border-light)] text-[var(--color-text)]'
                                      )}
                                    >
                                      {dish.nonVeg && <span className="text-[8px]">🍗</span>}
                                      <span className="truncate">{dish.name}</span>
                                    </span>
                                  ))}
                                  {dishes.length > 4 && (
                                    <span className="px-2 py-0.5 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] text-[10px] font-bold">
                                      +{dishes.length - 4}
                                    </span>
                                  )}
                                  {dishes.length === 0 && (
                                    <span className="text-[10px] text-[var(--color-text-muted)]/60 italic">—</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </CardContent>
                  </button>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* MESS VIEW - Month */}
      {viewMode === 'month' && (
        <div className="px-4 space-y-3">
          <div className="grid grid-cols-7 gap-1 text-center pb-1">
            {DAY_LABELS.map((d) => (
              <div key={d} className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase py-1.5">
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
                    isSelected && 'bg-[var(--color-primary)] text-white shadow-[var(--shadow-sm)] z-10',
                    isToday &&
                      !isSelected &&
                      'bg-[var(--color-primary-light)] border-2 border-[var(--color-primary)]',
                    !isSelected &&
                      !isToday &&
                      'bg-[var(--color-bg-elevated)] border border-[var(--color-border-light)] hover:border-[var(--color-primary)]/40'
                  )}
                  style={colStart ? { gridColumnStart: colStart } : undefined}
                >
                  <span
                    className={cn(
                      'text-sm font-extrabold leading-none',
                      isSelected
                        ? 'text-white'
                        : isToday
                        ? 'text-[var(--color-primary)]'
                        : 'text-[var(--color-text)]'
                    )}
                  >
                    {day.dayNumber}
                  </span>
                  {isToday && !isSelected && (
                    <span className="text-[7px] font-bold bg-[var(--color-primary)] text-white px-1 rounded-full mt-0.5">
                      Today
                    </span>
                  )}
                  <div className="grid grid-cols-2 gap-0.5 mt-1">
                    {SLOTS.map((slot) => {
                      const count = getSlotDishes(day, slot.key).length;
                      return (
                        <span
                          key={slot.key}
                          className={cn(
                            'w-3.5 h-3.5 rounded flex items-center justify-center text-[7px] font-bold',
                            count > 0
                              ? `${slot.color} text-[#143026]`
                              : 'bg-[var(--color-border-light)] text-[var(--color-text-muted)]'
                          )}
                        >
                          {count > 0 ? count : '·'}
                        </span>
                      );
                    })}
                  </div>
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
                  className="w-full text-left cursor-pointer block"
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                        style={{
                          backgroundColor: shop.themeColor ? `${shop.themeColor}22` : 'var(--color-primary-light)',
                        }}
                      >
                        {shop.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-[var(--color-text)] truncate">{shop.name}</h3>
                        <p className="text-xs text-[var(--color-text-muted)] truncate">{shop.tagline}</p>
                        <p className="text-[11px] font-semibold text-[var(--color-primary)] mt-0.5">
                          {shop.priceRange}
                        </p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[var(--color-text-muted)] shrink-0" />
                    </div>
                  </CardContent>
                </button>
              </Card>
            ))}

            {filteredShops.length === 0 && (
              <div className="text-center py-8 space-y-2">
                <p className="text-sm font-semibold text-[var(--color-text-muted)]">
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
              onClick={() => {
                setFoodCourtView('shops');
                setSelectedShop(null);
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>All Outlets</span>
            </Button>
            <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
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
          <div className="px-4 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
            {Object.entries(groupedItems).map(([shopId, items]) => {
              const shop = FOOD_COURT_SHOPS.find((s) => s.id === shopId);
              return (
                <Card key={shopId} className="overflow-hidden">
                  <CardContent className="p-0">
                    <div className="px-4 py-3 border-b border-[var(--color-border-light)] flex items-center justify-between">
                      <h4 className="font-bold text-[var(--color-text)]">{shop?.name || 'Menu Items'}</h4>
                      <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                        {items.length} items
                      </span>
                    </div>
                    <div className="space-y-2 p-4">
                      {items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleTapFoodCourtItem(item)}
                          className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--color-border-light)] hover:bg-[var(--color-bg)] hover:border-[var(--color-primary)]/40 transition-colors text-left cursor-pointer active:scale-[0.99]"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h5 className="font-bold text-sm text-[var(--color-text)] truncate">{item.name}</h5>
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
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-[var(--color-text-muted)]">
                              <span>₹{item.price}</span>
                              <span>·</span>
                              <span>{item.calories} kcal</span>
                              <span>·</span>
                              <span className="font-medium text-[var(--color-primary)]">{item.protein}g protein</span>
                              {item.proteinPerRupee && (
                                <>
                                  <span>·</span>
                                  <span className="text-[var(--color-primary)] font-bold">
                                    {item.proteinPerRupee.toFixed(1)}g/₹
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <span className="w-8 h-8 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                            <Plus className="w-4 h-4" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {Object.keys(groupedItems).length === 0 && (
              <div className="text-center py-8 text-[var(--color-text-muted)]">
                No items found
              </div>
            )}
          </div>
        </>
      )}

      {/* Action Button */}
      <div className="px-4 pt-2">
        <Button onClick={onNavigateToPlan} className="w-full h-12 rounded-full" size="lg">
          <Utensils className="w-4 h-4" />
          <span>View Today&apos;s Plan</span>
        </Button>
      </div>
    </div>
  );
};
