'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Utensils, Calendar, TrendingUp, User, ChevronLeft } from 'lucide-react';
import { UserProfile, DailyMenuDay, StudentAccount, DailyTrackingSummary, FoodCourtItem, MealSlot } from '@/lib/types';
import {
  DEFAULT_PROFILE,
  getStoredProfile,
  saveStoredProfile,
  saveStoredLog,
  getMonthlyMenu,
  calculateStreak,
  getDaySummary,
  getTodayDateStr,
  mergeRemoteLogsIntoLocal,
} from '@/lib/storage';
import {
  supabase,
  isUuid,
  signOutStudent,
  upsertStudentProfile,
  fetchStudentProfile,
  fetchStudentMealLogsFromBackend,
} from '@/lib/supabaseClient';
import { fireConfetti } from '@/lib/ui/confetti';
import { Header } from '@/components/Header';
import { StartingAnimation } from '@/components/StartingAnimation';
import { AuthPageView } from '@/components/AuthPageView';
import { MealCarousel } from '@/components/MealCarousel';
import { SimplifiedPlanView } from '@/components/SimplifiedPlanView';
import { WeeklyMenuView } from '@/components/WeeklyMenuView';
import { FoodCourtLogger } from '@/components/FoodCourtLogger';
import { ProgressTab } from '@/components/ProgressTab';
import { ProfileTab } from '@/components/ProfileTab';
import { cn } from '@/components/ui/BaseComponents';

type MainTab = 'today' | 'menu' | 'progress' | 'profile';
type PushedScreen = 'plan' | null;

interface NavHistoryState {
  mmNav: true;
  tab: MainTab;
  pushed: PushedScreen;
  planSlot?: MealSlot;
  depth: number;
}

function getCurrentMealSlotByHour(): MealSlot {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'snacks';
  return 'dinner';
}

export default function Home() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [student, setStudent] = useState<StudentAccount | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('today');
  const [monthlyMenu, setMonthlyMenu] = useState<DailyMenuDay[]>([]);
  const [selectedDayNumber, setSelectedDayNumber] = useState(1);
  const [streakCount, setStreakCount] = useState(0);
  const [isDark, setIsDark] = useState(false);
  const [showStartingAnimation, setShowStartingAnimation] = useState(false);
  const [todaySummary, setTodaySummary] = useState<DailyTrackingSummary>(() =>
    getDaySummary(getTodayDateStr(), DEFAULT_PROFILE)
  );
  const [pushedScreen, setPushedScreen] = useState<PushedScreen>(null);
  const [planTargetSlot, setPlanTargetSlot] = useState<MealSlot | undefined>(undefined);
  const [planRequestId, setPlanRequestId] = useState(0);
  const navStateRef = useRef<NavHistoryState>({
    mmNav: true,
    tab: 'today',
    pushed: null,
    depth: 0,
  });
  const pendingTabSwitchRef = useRef<MainTab | null>(null);

  const navigateBack = useCallback(() => {
    if (typeof window !== 'undefined' && navStateRef.current.depth > 0) {
      window.history.back();
      return;
    }
    const rootState: NavHistoryState = { mmNav: true, tab: 'today', pushed: null, depth: 0 };
    navStateRef.current = rootState;
    setActiveTab('today');
    setPushedScreen(null);
  }, []);

  const pushPlanScreen = useCallback((slot?: MealSlot) => {
    const resolvedSlot = slot || getCurrentMealSlotByHour();
    const cur = navStateRef.current;
    const prevWinState =
      typeof window !== 'undefined' && window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    if (cur.pushed === 'plan') {
      const updated: NavHistoryState = { ...cur, planSlot: resolvedSlot };
      navStateRef.current = updated;
      if (typeof window !== 'undefined') {
        window.history.replaceState(
          { ...prevWinState, ...updated },
          '',
          `${window.location.pathname}${window.location.search}#plan`
        );
      }
      setPlanTargetSlot(resolvedSlot);
      setPlanRequestId((n) => n + 1);
      return;
    }
    const nextState: NavHistoryState = {
      mmNav: true,
      tab: cur.tab,
      pushed: 'plan',
      planSlot: resolvedSlot,
      depth: cur.depth + 1,
    };
    navStateRef.current = nextState;
    if (typeof window !== 'undefined') {
      window.history.pushState(
        { ...prevWinState, ...nextState },
        '',
        `${window.location.pathname}${window.location.search}#plan`
      );
    }
    setPlanTargetSlot(resolvedSlot);
    setPlanRequestId((n) => n + 1);
    setPushedScreen('plan');
  }, []);

  const selectTab = useCallback((targetTab: MainTab) => {
    const cur = navStateRef.current;
    if (typeof window === 'undefined') {
      setActiveTab(targetTab);
      setPushedScreen(null);
      return;
    }
    const base = `${window.location.pathname}${window.location.search}`;
    if (targetTab === 'today') {
      if (cur.depth > 0) {
        pendingTabSwitchRef.current = null;
        window.history.go(-cur.depth);
      } else {
        setActiveTab('today');
        setPushedScreen(null);
      }
      return;
    }

    if (cur.tab === targetTab && cur.pushed !== null && cur.depth > 0) {
      window.history.back();
      return;
    }

    const prevWinState =
      window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
    if (cur.depth === 0) {
      const nextState: NavHistoryState = { mmNav: true, tab: targetTab, pushed: null, depth: 1 };
      navStateRef.current = nextState;
      window.history.pushState({ ...prevWinState, ...nextState }, '', `${base}#${targetTab}`);
      setActiveTab(targetTab);
      setPushedScreen(null);
    } else if (cur.depth === 1) {
      const nextState: NavHistoryState = { mmNav: true, tab: targetTab, pushed: null, depth: 1 };
      navStateRef.current = nextState;
      window.history.replaceState({ ...prevWinState, ...nextState }, '', `${base}#${targetTab}`);
      setActiveTab(targetTab);
      setPushedScreen(null);
    } else {
      pendingTabSwitchRef.current = targetTab;
      window.history.go(-cur.depth);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const base = `${window.location.pathname}${window.location.search}`;
    const existing = window.history.state as NavHistoryState | null;
    if (!existing || !existing.mmNav) {
      const rootState: NavHistoryState = { mmNav: true, tab: 'today', pushed: null, depth: 0 };
      navStateRef.current = rootState;
      window.history.replaceState(rootState, '', base);
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as NavHistoryState | null;
      const pending = pendingTabSwitchRef.current;
      if (pending && (!state || !state.mmNav || state.depth === 0)) {
        pendingTabSwitchRef.current = null;
        const nextState: NavHistoryState = { mmNav: true, tab: pending, pushed: null, depth: 1 };
        navStateRef.current = nextState;
        window.history.pushState(nextState, '', `${window.location.pathname}${window.location.search}#${pending}`);
        setActiveTab(pending);
        setPushedScreen(null);
        return;
      }
      pendingTabSwitchRef.current = null;
      if (state && state.mmNav) {
        navStateRef.current = state;
        setActiveTab(state.tab);
        setPushedScreen(state.pushed);
        if (state.pushed === 'plan' && state.planSlot) {
          setPlanTargetSlot(state.planSlot);
          setPlanRequestId((n) => n + 1);
        }
      } else {
        const rootState: NavHistoryState = { mmNav: true, tab: 'today', pushed: null, depth: 0 };
        navStateRef.current = rootState;
        setActiveTab('today');
        setPushedScreen(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    setIsClient(true);
    try {
      if (sessionStorage.getItem('mess_mate_splash_shown') !== '1') {
        setShowStartingAnimation(true);
      }
    } catch {}

    const existingProfile = getStoredProfile();
    const initMess = existingProfile?.messType || 'non-veg';
    const menu = getMonthlyMenu(initMess);
    setMonthlyMenu(menu);

    const { currentStreak } = calculateStreak();
    setStreakCount(currentStreak);

    const day = Math.min(30, Math.max(1, new Date().getDate()));
    setSelectedDayNumber(day);

    if (existingProfile) {
      setProfile(existingProfile);
      setTodaySummary(getDaySummary(getTodayDateStr(), existingProfile));
    }

    try {
      const cachedStudent = localStorage.getItem('mess_mate_auth_student');
      if (cachedStudent) {
        const parsed: StudentAccount = JSON.parse(cachedStudent);
        setStudent(parsed);
      }
    } catch (e) {}

    if (typeof window !== 'undefined' && supabase) {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      if (code) {
        supabase.auth.exchangeCodeForSession(code).then(({ data, error }) => {
          if (!error && data?.session) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        });
      }
    }

    let authSubscription: { unsubscribe: () => void } | null = null;

    if (supabase) {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (session?.user) {
          const domain = session.user.email?.split('@')[1] || 'vitapstudent.ac.in';
          const { onboardingCompleted, profile: dbProfile } = await fetchStudentProfile(session.user.id, session.user.email);
          const isComplete = Boolean(onboardingCompleted && dbProfile && dbProfile.name && dbProfile.name.trim() !== '' && dbProfile.name !== 'Student');

          const activeStudent: StudentAccount = {
            id: session.user.id,
            email: session.user.email || '',
            collegeDomain: domain,
            onboardingCompleted: isComplete,
            profile: isComplete ? dbProfile : undefined,
          };
          setStudent(activeStudent);
          try {
            localStorage.setItem('mess_mate_auth_student', JSON.stringify(activeStudent));
          } catch (e) {}

          if (isComplete && dbProfile) {
            setProfile(dbProfile);
            const mType = dbProfile.messType || 'non-veg';
            setMonthlyMenu(getMonthlyMenu(mType));
            saveStoredProfile(dbProfile);
          }

          fetchStudentMealLogsFromBackend(getTodayDateStr()).then((remoteLogs) => {
            if (remoteLogs && remoteLogs.length > 0) {
              mergeRemoteLogsIntoLocal(remoteLogs);
            }
          });
        }
      });

      const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          const domain = session.user.email?.split('@')[1] || 'vitapstudent.ac.in';
          const { onboardingCompleted, profile: dbProfile } = await fetchStudentProfile(session.user.id, session.user.email);
          const isComplete = Boolean(onboardingCompleted && dbProfile && dbProfile.name && dbProfile.name.trim() !== '' && dbProfile.name !== 'Student');
          const activeStudent: StudentAccount = {
            id: session.user.id,
            email: session.user.email || '',
            collegeDomain: domain,
            onboardingCompleted: isComplete,
            profile: isComplete ? dbProfile : undefined,
          };
          setStudent(activeStudent);
          try {
            localStorage.setItem('mess_mate_auth_student', JSON.stringify(activeStudent));
          } catch (e) {}

          if (isComplete && dbProfile) {
            setProfile(dbProfile);
            const mType = dbProfile.messType || 'non-veg';
            setMonthlyMenu(getMonthlyMenu(mType));
            saveStoredProfile(dbProfile);
          }

          fetchStudentMealLogsFromBackend(getTodayDateStr()).then((remoteLogs) => {
            if (remoteLogs && remoteLogs.length > 0) {
              mergeRemoteLogsIntoLocal(remoteLogs);
            }
          });
        } else if (event === 'SIGNED_OUT') {
          setStudent(null);
          try {
            localStorage.removeItem('mess_mate_auth_student');
            localStorage.removeItem('mess_mate_profile');
          } catch (e) {}
        }
      });

      authSubscription = authListener?.subscription || null;
    }

    const handleLogsUpdated = () => {
      const p = getStoredProfile() || DEFAULT_PROFILE;
      setTodaySummary(getDaySummary(getTodayDateStr(), p));
      const { currentStreak } = calculateStreak();
      setStreakCount(currentStreak);
    };

    const handleReplayAnimation = () => {
      setShowStartingAnimation(true);
    };

    window.addEventListener('mess_mate_logs_updated', handleLogsUpdated);
    window.addEventListener('storage', handleLogsUpdated);
    window.addEventListener('replay_starting_animation', handleReplayAnimation);

    return () => {
      authSubscription?.unsubscribe();
      window.removeEventListener('mess_mate_logs_updated', handleLogsUpdated);
      window.removeEventListener('storage', handleLogsUpdated);
      window.removeEventListener('replay_starting_animation', handleReplayAnimation);
    };
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  };

  const handleAuthSuccess = async (authenticatedStudent: StudentAccount, isNewStudent: boolean) => {
    const isDemoUser = !isUuid(authenticatedStudent.id);
    const { onboardingCompleted, profile: fetchedProfile } = await fetchStudentProfile(
      authenticatedStudent.id,
      authenticatedStudent.email
    );
    const resolvedProfile =
      fetchedProfile || (isDemoUser ? authenticatedStudent.profile : undefined);
    const resolvedOnboarding =
      onboardingCompleted || (isDemoUser && Boolean(authenticatedStudent.onboardingCompleted));

    const isComplete = Boolean(
      !isNewStudent &&
      resolvedOnboarding &&
      resolvedProfile &&
      resolvedProfile.name &&
      resolvedProfile.name.trim() !== '' &&
      resolvedProfile.name !== 'Student'
    );

    const activeStudent: StudentAccount = {
      ...authenticatedStudent,
      onboardingCompleted: isComplete,
      profile: isComplete ? resolvedProfile : undefined,
    };

    setStudent(activeStudent);
    try {
      localStorage.setItem('mess_mate_auth_student', JSON.stringify(activeStudent));
    } catch (e) {}

    if (isNewStudent || !isComplete || !resolvedProfile) {
      try {
        localStorage.removeItem('mess_mate_profile');
      } catch (e) {}
      setProfile({
        ...DEFAULT_PROFILE,
        name: '',
      });
      setActiveTab('profile');
    } else {
      setProfile(resolvedProfile);
      const mType = resolvedProfile.messType || 'non-veg';
      setMonthlyMenu(getMonthlyMenu(mType));
      saveStoredProfile(resolvedProfile);
      setTodaySummary(getDaySummary(getTodayDateStr(), resolvedProfile));
      setActiveTab('today');
    }

    if (!isDemoUser) {
      fetchStudentMealLogsFromBackend(getTodayDateStr()).then((remoteLogs) => {
        if (remoteLogs && remoteLogs.length > 0) {
          mergeRemoteLogsIntoLocal(remoteLogs);
        }
      });
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const jumpTop = () => {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      };
      jumpTop();
      const raf = requestAnimationFrame(jumpTop);
      return () => cancelAnimationFrame(raf);
    }
  }, [activeTab, pushedScreen]);

  const handleSignOut = async () => {
    await signOutStudent();
    setStudent(null);
    try {
      localStorage.removeItem('mess_mate_auth_student');
      localStorage.removeItem('mess_mate_profile');
    } catch (e) {}
  };

  const handleProfileSave = async (
    newProfile: UserProfile,
    options?: { stayOnProfile?: boolean }
  ) => {
    setProfile(newProfile);
    saveStoredProfile(newProfile);
    const mType = newProfile.messType || 'non-veg';
    setMonthlyMenu(getMonthlyMenu(mType));
    setTodaySummary(getDaySummary(getTodayDateStr(), newProfile));
    if (!options?.stayOnProfile) {
      selectTab('today');
    }

    if (student) {
      const updatedStudent: StudentAccount = {
        ...student,
        onboardingCompleted: true,
        profile: newProfile,
      };
      setStudent(updatedStudent);
      try {
        localStorage.setItem('mess_mate_auth_student', JSON.stringify(updatedStudent));
      } catch (e) {}

      const res = await upsertStudentProfile(newProfile, student.id, student.email);
      if (!res.success) {
        console.error('Failed to sync student profile to backend:', res.error);
      }
    }
  };

  const handleRefreshData = () => {
    const menu = getMonthlyMenu(profile.messType || 'non-veg');
    setMonthlyMenu(menu);
    const { currentStreak } = calculateStreak();
    setStreakCount(currentStreak);
    setTodaySummary(getDaySummary(getTodayDateStr(), profile));
  };

  const handleLogFoodCourtItem = (item: FoodCourtItem) => {
    saveStoredLog({
      dateStr: getTodayDateStr(),
      source: 'food_court',
      mealSlot: getCurrentMealSlotByHour(),
      dishId: item.id,
      dishName: `${item.name} (${item.shopName})`,
      portionCount: 1.0,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
    });
    fireConfetti({
      particleCount: 30,
      spread: 50,
      origin: { y: 0.85 },
      colors: ['#1B5E4A', '#D8E8DE', '#004534', '#AEF0D6'],
    });
    handleRefreshData();
  };

  const currentDayMenu =
    monthlyMenu.find((d) => d.dayNumber === selectedDayNumber) || monthlyMenu[0] || {
      dayNumber: 1,
      dayOfWeek: 'Monday',
      slots: { breakfast: [], lunch: [], snacks: [], dinner: [] },
    };

  const renderMainView = () => {
    if (!isClient) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]" />
      );
    }

    if (!student) {
      return <AuthPageView onAuthSuccess={handleAuthSuccess} />;
    }

    if (!student.onboardingCompleted) {
      return (
        <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] font-sans">
          <div className="max-w-md mx-auto w-full pt-4">
            <ProfileTab
              profile={profile}
              student={student}
              onSaveProfile={handleProfileSave}
              onSignOut={handleSignOut}
              onBackToHome={navigateBack}
              initialTab="settings"
              initialSettingsMode="edit"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex flex-col justify-between transition-colors duration-200 font-sans overflow-x-clip">
        {/* Top Bar - Only on Today tab when not showing pushed plan */}
        {activeTab === 'today' && pushedScreen !== 'plan' && (
          <Header
            profile={profile}
            currentStreak={streakCount}
            isDark={isDark}
            todayCalories={todaySummary.caloriesConsumed}
            targetCalories={profile.targetCalories || 2100}
            studentEmail={student?.email}
            onToggleTheme={handleToggleTheme}
            onOpenProfile={() => selectTab('profile')}
            onOpenPlan={() => pushPlanScreen()}
            onSignOut={handleSignOut}
            onReplayAnimation={() => setShowStartingAnimation(true)}
          />
        )}

        {/* Sub-screen & Non-Today Tab Back Header */}
        {(pushedScreen === 'plan' || activeTab !== 'today') && (
          <header
            style={{
              paddingTop: 'max(8px, env(safe-area-inset-top, 0px))',
            }}
            className="sticky top-0 z-40 bg-[#F8F6F1]/95 backdrop-blur-xl border-b border-[#A9BFB5]/30 px-4 pb-2"
          >
            <div className="max-w-md mx-auto w-full flex items-center justify-between min-h-[48px]">
              <button
                onClick={navigateBack}
                aria-label="Go back"
                className="flex items-center gap-1.5 text-[15px] font-semibold text-[#143026] hover:text-[#1B5E4A] bg-white border border-[#A9BFB5]/50 px-4 min-h-[48px] min-w-[88px] rounded-full shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 text-[#1B5E4A] shrink-0" />
                <span>Back</span>
              </button>
              <span className="text-xs font-bold text-[#4A6358] uppercase tracking-wider">
                {pushedScreen === 'plan'
                  ? "Today's Plan"
                  : activeTab === 'menu'
                  ? 'Weekly Menu'
                  : activeTab === 'progress'
                  ? 'Progress'
                  : 'Profile'}
              </span>
            </div>
          </header>
        )}

        {/* Main Content - Keep tabs mounted to preserve tab scroll & UI state */}
        <main className="flex-1 max-w-md mx-auto w-full pt-2 pb-24">
          {pushedScreen === 'plan' && (
            <SimplifiedPlanView
              currentDayMenu={currentDayMenu}
              profile={profile}
              onMealLogged={handleRefreshData}
              onOpenProfile={() => selectTab('profile')}
              initialSlot={planTargetSlot}
              planRequestId={planRequestId}
            />
          )}

          {/* Today Tab */}
          <div className={pushedScreen === null && activeTab === 'today' ? 'block' : 'hidden'}>
            <MealCarousel
              currentDayMenu={currentDayMenu}
              profile={profile}
              todaySummary={todaySummary}
              onNavigateToPlan={(slot) => pushPlanScreen(slot)}
              onNavigateToMenu={() => selectTab('menu')}
            />
          </div>

          {/* Menu Tab */}
          <div className={pushedScreen === null && activeTab === 'menu' ? 'block' : 'hidden'}>
            <WeeklyMenuView
              monthlyMenu={monthlyMenu}
              profile={profile}
              selectedDayNumber={selectedDayNumber}
              isActive={pushedScreen === null && activeTab === 'menu'}
              onSelectDay={(dayNum) => {
                setSelectedDayNumber(dayNum);
                pushPlanScreen();
              }}
              onNavigateToPlan={() => pushPlanScreen()}
              onLogFoodCourt={handleLogFoodCourtItem}
            />
          </div>

          {/* Progress Tab */}
          <div className={pushedScreen === null && activeTab === 'progress' ? 'block' : 'hidden'}>
            <ProgressTab
              profile={profile}
              student={student}
              streakCount={streakCount}
              todaySummary={todaySummary}
              monthlyMenu={monthlyMenu}
              selectedDayNumber={selectedDayNumber}
              onSelectDay={(dayNum) => {
                setSelectedDayNumber(dayNum);
                pushPlanScreen();
              }}
            />
          </div>

          {/* Profile Tab */}
          <div className={pushedScreen === null && activeTab === 'profile' ? 'block pt-2' : 'hidden'}>
            <ProfileTab
              profile={profile}
              student={student}
              onSaveProfile={handleProfileSave}
              onSignOut={handleSignOut}
              onBackToHome={navigateBack}
            />
          </div>
        </main>

        {/* Bottom Navigation - 4 Tabs */}
        <nav className="sticky bottom-0 z-40 bg-[#F8F6F1]/95 backdrop-blur-xl border-t border-[#A9BFB5]/35 px-3 py-1.5 shadow-[var(--shadow-md)] safe-bottom">
          <div className="max-w-md mx-auto flex items-center justify-around gap-1">
            {/* Tab 1: Today */}
            <button
              onClick={() => selectTab('today')}
              className={cn(
                'transition-all duration-200 cursor-pointer min-h-[48px] min-w-[64px] rounded-full flex flex-col items-center justify-center text-xs',
                activeTab === 'today' && pushedScreen === null
                  ? 'bg-[#D8E8DE] text-[#1B5E4A] px-4 font-bold shadow-[var(--shadow-xs)]'
                  : 'text-[#4A6358] hover:text-[#143026] px-3 font-semibold'
              )}
            >
              <Utensils className={cn('w-5 h-5 mb-0.5', activeTab === 'today' && pushedScreen === null ? 'text-[#1B5E4A]' : 'text-[#4A6358]')} />
              <span>Today</span>
            </button>

            {/* Tab 2: Menu */}
            <button
              onClick={() => selectTab('menu')}
              className={cn(
                'transition-all duration-200 cursor-pointer min-h-[48px] min-w-[64px] rounded-full flex flex-col items-center justify-center text-xs',
                activeTab === 'menu' && pushedScreen === null
                  ? 'bg-[#D8E8DE] text-[#1B5E4A] px-4 font-bold shadow-[var(--shadow-xs)]'
                  : 'text-[#4A6358] hover:text-[#143026] px-3 font-semibold'
              )}
            >
              <Calendar className={cn('w-5 h-5 mb-0.5', activeTab === 'menu' && pushedScreen === null ? 'text-[#1B5E4A]' : 'text-[#4A6358]')} />
              <span>Menu</span>
            </button>

            {/* Tab 3: Progress */}
            <button
              onClick={() => selectTab('progress')}
              className={cn(
                'transition-all duration-200 cursor-pointer min-h-[48px] min-w-[64px] rounded-full flex flex-col items-center justify-center text-xs',
                activeTab === 'progress' && pushedScreen === null
                  ? 'bg-[#D8E8DE] text-[#1B5E4A] px-4 font-bold shadow-[var(--shadow-xs)]'
                  : 'text-[#4A6358] hover:text-[#143026] px-3 font-semibold'
              )}
            >
              <TrendingUp className={cn('w-5 h-5 mb-0.5', activeTab === 'progress' && pushedScreen === null ? 'text-[#1B5E4A]' : 'text-[#4A6358]')} />
              <span>Progress</span>
            </button>

            {/* Tab 4: Profile */}
            <button
              onClick={() => selectTab('profile')}
              className={cn(
                'transition-all duration-200 cursor-pointer min-h-[48px] min-w-[64px] rounded-full flex flex-col items-center justify-center text-xs',
                activeTab === 'profile' && pushedScreen === null
                  ? 'bg-[#D8E8DE] text-[#1B5E4A] px-4 font-bold shadow-[var(--shadow-xs)]'
                  : 'text-[#4A6358] hover:text-[#143026] px-3 font-semibold'
              )}
            >
              <User className={cn('w-5 h-5 mb-0.5', activeTab === 'profile' && pushedScreen === null ? 'text-[#1B5E4A]' : 'text-[#4A6358]')} />
              <span>Profile</span>
            </button>
          </div>
        </nav>
      </div>
    );
  };

  return (
    <>
      {showStartingAnimation && (
        <StartingAnimation
          onFinish={() => {
            try {
              sessionStorage.setItem('mess_mate_splash_shown', '1');
            } catch {}
            setShowStartingAnimation(false);
          }}
          showSkipButton={true}
        />
      )}
      {renderMainView()}
    </>
  );
}