'use client';

import React, { useState, useEffect } from 'react';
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
  const [showStartingAnimation, setShowStartingAnimation] = useState(true);
  const [todaySummary, setTodaySummary] = useState<DailyTrackingSummary>(() =>
    getDaySummary(getTodayDateStr(), DEFAULT_PROFILE)
  );
  const [showPlanView, setShowPlanView] = useState(false);

  useEffect(() => {
    setIsClient(true);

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
  }, [activeTab, showPlanView]);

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
      setActiveTab('today');
      setShowPlanView(false);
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
              onBackToHome={() => setActiveTab('today')}
              initialTab="settings"
              initialSettingsMode="edit"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex flex-col justify-between transition-colors duration-200 font-sans overflow-x-hidden">
        {/* Top Bar - Only on Today tab when not showing plan */}
        {(activeTab === 'today' && !showPlanView) && (
          <Header
            profile={profile}
            currentStreak={streakCount}
            isDark={isDark}
            todayCalories={todaySummary.caloriesConsumed}
            targetCalories={profile.targetCalories || 2100}
            studentEmail={student?.email}
            onToggleTheme={handleToggleTheme}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenPlan={() => setShowPlanView(true)}
            onSignOut={handleSignOut}
            onReplayAnimation={() => setShowStartingAnimation(true)}
          />
        )}

        {/* Plan View Back Header */}
        {activeTab === 'today' && showPlanView && (
          <div className="max-w-md mx-auto w-full mb-3.5 flex items-center justify-between pt-3 px-4">
            <button
              onClick={() => setShowPlanView(false)}
              className="flex items-center space-x-1.5 text-xs font-bold text-[var(--color-text)] hover:text-[var(--color-primary)] bg-[var(--color-bg-elevated)] border border-[var(--color-border-light)] px-3 py-1.5 rounded-full shadow-[var(--shadow-xs)] active:scale-95 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>Back</span>
            </button>
            <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Today&apos;s Plan</span>
          </div>
        )}

        {/* Other tabs back header */}
        {activeTab !== 'today' && activeTab !== 'profile' && (
          <div className="max-w-md mx-auto w-full mb-3.5 flex items-center justify-between pt-3 px-4">
            <button
              onClick={() => setActiveTab('today')}
              className="flex items-center space-x-1.5 text-xs font-bold text-[var(--color-text)] hover:text-[var(--color-primary)] bg-[var(--color-bg-elevated)] border border-[var(--color-border-light)] px-3 py-1.5 rounded-full shadow-[var(--shadow-xs)] active:scale-95 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>Back</span>
            </button>
            <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
              {activeTab === 'menu' ? 'Weekly Menu' : activeTab === 'progress' ? 'Progress' : 'Profile'}
            </span>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 max-w-md mx-auto w-full pt-2 pb-24">
          {/* Today Tab */}
          {activeTab === 'today' && !showPlanView && (
            <MealCarousel
              currentDayMenu={currentDayMenu}
              profile={profile}
              onNavigateToPlan={() => setShowPlanView(true)}
              onNavigateToMenu={() => setActiveTab('menu')}
            />
          )}

          {activeTab === 'today' && showPlanView && (
            <SimplifiedPlanView
              currentDayMenu={currentDayMenu}
              profile={profile}
              onMealLogged={handleRefreshData}
              onOpenProfile={() => setActiveTab('profile')}
            />
          )}

          {/* Menu Tab */}
          {activeTab === 'menu' && (
            <WeeklyMenuView
              monthlyMenu={monthlyMenu}
              profile={profile}
              selectedDayNumber={selectedDayNumber}
              onSelectDay={(dayNum) => {
                setSelectedDayNumber(dayNum);
                setActiveTab('today');
                setShowPlanView(false);
              }}
              onNavigateToPlan={() => { setActiveTab('today'); setShowPlanView(true); }}
              onLogFoodCourt={handleLogFoodCourtItem}
            />
          )}

          {/* Progress Tab */}
          {activeTab === 'progress' && (
            <ProgressTab
              profile={profile}
              student={student}
              streakCount={streakCount}
              todaySummary={todaySummary}
              monthlyMenu={monthlyMenu}
              selectedDayNumber={selectedDayNumber}
              onSelectDay={(dayNum) => {
                setSelectedDayNumber(dayNum);
                setActiveTab('today');
                setShowPlanView(false);
              }}
            />
          )}

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="pt-2">
              <ProfileTab
                profile={profile}
                student={student}
                onSaveProfile={handleProfileSave}
                onSignOut={handleSignOut}
                onBackToHome={() => setActiveTab('today')}
              />
            </div>
          )}
        </main>

        {/* Bottom Navigation - 4 Tabs */}
        <nav className="sticky bottom-0 z-40 bg-[var(--color-bg)]/95 backdrop-blur-xl border-t border-[var(--color-border-light)] px-3 py-2 shadow-[var(--shadow-md)] safe-bottom">
          <div className="max-w-md mx-auto flex items-center justify-around">
            {/* Tab 1: Today */}
            <button
              onClick={() => { setActiveTab('today'); setShowPlanView(false); }}
              className={cn(
                'transition-all duration-200 cursor-pointer',
                activeTab === 'today'
                  ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] px-4 py-2 rounded-full flex flex-col items-center justify-center font-bold text-[10px] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] flex flex-col items-center justify-center py-1.5 px-3 text-[10px] font-semibold'
              )}
            >
              <Utensils className={cn('w-5 h-5 mb-0.5', activeTab === 'today' ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]')} />
              <span>Today</span>
            </button>

            {/* Tab 2: Menu */}
            <button
              onClick={() => { setActiveTab('menu'); setShowPlanView(false); }}
              className={cn(
                'transition-all duration-200 cursor-pointer',
                activeTab === 'menu'
                  ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] px-4 py-2 rounded-full flex flex-col items-center justify-center font-bold text-[10px] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] flex flex-col items-center justify-center py-1.5 px-3 text-[10px] font-semibold'
              )}
            >
              <Calendar className={cn('w-5 h-5 mb-0.5', activeTab === 'menu' ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]')} />
              <span>Menu</span>
            </button>

            {/* Tab 3: Progress */}
            <button
              onClick={() => { setActiveTab('progress'); setShowPlanView(false); }}
              className={cn(
                'transition-all duration-200 cursor-pointer',
                activeTab === 'progress'
                  ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] px-4 py-2 rounded-full flex flex-col items-center justify-center font-bold text-[10px] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] flex flex-col items-center justify-center py-1.5 px-3 text-[10px] font-semibold'
              )}
            >
              <TrendingUp className={cn('w-5 h-5 mb-0.5', activeTab === 'progress' ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]')} />
              <span>Progress</span>
            </button>

            {/* Tab 4: Profile */}
            <button
              onClick={() => { setActiveTab('profile'); setShowPlanView(false); }}
              className={cn(
                'transition-all duration-200 cursor-pointer',
                activeTab === 'profile'
                  ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] px-4 py-2 rounded-full flex flex-col items-center justify-center font-bold text-[10px] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] flex flex-col items-center justify-center py-1.5 px-3 text-[10px] font-semibold'
              )}
            >
              <User className={cn('w-5 h-5 mb-0.5', activeTab === 'profile' ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]')} />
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
          onFinish={() => setShowStartingAnimation(false)}
          showSkipButton={true}
        />
      )}
      {renderMainView()}
    </>
  );
}