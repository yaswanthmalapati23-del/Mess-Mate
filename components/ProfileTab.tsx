'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  User, Target, Flame, Zap, Heart, Moon, LogOut, Settings,
  Edit, CheckCircle2, AlertCircle, Info, ChevronRight, Utensils,
  RotateCcw, SlidersHorizontal, Save, X, Leaf, Egg, Drumstick,
} from 'lucide-react';
import { UserProfile, StudentAccount, GoalType, ActivityLevel, DietPreference, MessType } from '@/lib/types';
import { calculateNutritionProfile } from '@/lib/nutrition/calculator';
import { calculateStreak, getStoredLogs } from '@/lib/storage';
import { cn, Card, CardHeader, CardContent, Button, Badge, Avatar, Tabs, Input } from '@/components/ui/BaseComponents';

type ProfileSubTab = 'overview' | 'biomarkers' | 'settings' | 'account';
type SettingsMode = 'edit' | 'nutrition' | null;

interface MacroTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface SavedManualState {
  useManual: boolean;
  targets: MacroTargets;
}

const GOAL_OPTIONS: { value: GoalType; label: string; icon: React.ReactNode; desc: string }[] = [
  { value: 'lose', label: 'Lose Weight', icon: <Flame className="w-5 h-5" />, desc: 'Calorie deficit, high protein' },
  { value: 'fitness', label: 'Fitness/Recomp', icon: <Zap className="w-5 h-5" />, desc: 'Build muscle, lose fat' },
  { value: 'maintain', label: 'Maintain', icon: <Heart className="w-5 h-5" />, desc: 'Stay at current weight' },
  { value: 'gain', label: 'Gain Muscle', icon: <Target className="w-5 h-5" />, desc: 'Calorie surplus, max protein' },
];

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; desc: string }[] = [
  { value: 'sedentary', label: 'Sedentary', desc: 'Desk job, little exercise' },
  { value: 'lightly_active', label: 'Lightly Active', desc: 'Light exercise 1–3 days/week' },
  { value: 'moderately_active', label: 'Moderately Active', desc: 'Moderate exercise 3–5 days/week' },
  { value: 'very_active', label: 'Very Active', desc: 'Hard exercise 6–7 days/week' },
  { value: 'extra_active', label: 'Extra Active', desc: 'Athlete / high-output training' },
];

const DIET_OPTIONS: { value: DietPreference; label: string; icon: React.ReactNode }[] = [
  { value: 'veg', label: 'Vegetarian', icon: <Leaf className="w-5 h-5 text-[#1B5E4A]" /> },
  { value: 'egg', label: 'Eggetarian', icon: <Egg className="w-5 h-5 text-[#1B5E4A]" /> },
  { value: 'non-veg', label: 'Non-Vegetarian', icon: <Drumstick className="w-5 h-5 text-[#1B5E4A]" /> },
];

const MESS_OPTIONS: { value: MessType; label: string; desc: string }[] = [
  { value: 'veg', label: 'Veg Mess', desc: 'Paneer, soya, sundal, dal' },
  { value: 'non-veg', label: 'Non-Veg Mess', desc: 'Chicken, fish, eggs on schedule' },
  { value: 'special', label: 'Special Mess', desc: 'Juices, cereals, premium items' },
];

const ALLERGENS = ['dairy', 'nuts', 'gluten', 'eggs', 'soy', 'shellfish'];

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

interface ProfileTabProps {
  profile: UserProfile;
  student: StudentAccount | null;
  onSaveProfile: (profile: UserProfile, options?: { stayOnProfile?: boolean }) => Promise<void> | void;
  onSignOut: () => void;
  onBackToHome: () => void;
  initialTab?: ProfileSubTab;
  initialSettingsMode?: SettingsMode;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  profile,
  student,
  onSaveProfile,
  onSignOut,
  onBackToHome,
  initialTab = 'overview',
  initialSettingsMode = null,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileSubTab>(initialTab);
  const [formData, setFormData] = useState<UserProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [totalLogs, setTotalLogs] = useState(0);
  const [settingsMode, setSettingsMode] = useState<SettingsMode>(initialSettingsMode);

  const defaultTargets: MacroTargets = {
    calories: profile.targetCalories,
    protein: profile.targetProteinG,
    carbs: profile.targetCarbsG,
    fat: profile.targetFatG,
  };

  // Saved manual-target config (drives header cards until explicitly saved)
  const [savedManual, setSavedManual] = useState<SavedManualState>({
    useManual: false,
    targets: defaultTargets,
  });

  // Draft state inside the Nutrition Targets editor (Cancel restores savedManual cleanly)
  const [draftUseManual, setDraftUseManual] = useState(false);
  const [draftTargets, setDraftTargets] = useState<MacroTargets>(defaultTargets);

  useEffect(() => {
    setFormData(profile);
  }, [profile]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const logs = getStoredLogs();
      setTotalLogs(logs.length);
      const { currentStreak } = calculateStreak();
      setStreak(currentStreak);
    } catch (e) {}

    try {
      const stored = localStorage.getItem('mess_mate_manual_targets');
      if (stored) {
        const parsed = JSON.parse(stored);
        const loaded: SavedManualState = {
          useManual: Boolean(parsed.useManual),
          targets: parsed.targets || {
            calories: profile.targetCalories,
            protein: profile.targetProteinG,
            carbs: profile.targetCarbsG,
            fat: profile.targetFatG,
          },
        };
        setSavedManual(loaded);
        setDraftUseManual(loaded.useManual);
        setDraftTargets(loaded.targets);
      } else {
        const fallback = {
          useManual: false,
          targets: {
            calories: profile.targetCalories,
            protein: profile.targetProteinG,
            carbs: profile.targetCarbsG,
            fat: profile.targetFatG,
          },
        };
        setSavedManual(fallback);
        setDraftUseManual(false);
        setDraftTargets(fallback.targets);
      }
    } catch (e) {}
  }, [profile.targetCalories, profile.targetProteinG, profile.targetCarbsG, profile.targetFatG]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const effectiveTargets: MacroTargets = savedManual.useManual
    ? savedManual.targets
    : {
        calories: profile.targetCalories,
        protein: profile.targetProteinG,
        carbs: profile.targetCarbsG,
        fat: profile.targetFatG,
      };

  const handleSave = async () => {
    setValidationError(null);
    if (!formData.name || !formData.name.trim()) {
      setValidationError('Please enter your full name.');
      return;
    }
    if (formData.age < 15 || formData.age > 80) {
      setValidationError('Age must be between 15 and 80.');
      return;
    }
    if (formData.heightCm < 110 || formData.heightCm > 230) {
      setValidationError('Height must be between 110 cm and 230 cm.');
      return;
    }
    if (formData.weightKg < 30 || formData.weightKg > 200) {
      setValidationError('Weight must be between 30 kg and 200 kg.');
      return;
    }

    setSaving(true);
    try {
      const updated = calculateNutritionProfile(formData);
      if (savedManual.useManual) {
        updated.targetCalories = savedManual.targets.calories;
        updated.targetProteinG = savedManual.targets.protein;
        updated.targetCarbsG = savedManual.targets.carbs;
        updated.targetFatG = savedManual.targets.fat;
      }
      await onSaveProfile(updated, { stayOnProfile: Boolean(student?.onboardingCompleted) });
      setSettingsMode(null);
      showToast('Profile saved and nutrition targets updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = <K extends keyof UserProfile>(field: K, value: UserProfile[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleOpenNutritionEditor = () => {
    setDraftUseManual(savedManual.useManual);
    setDraftTargets(
      savedManual.useManual
        ? savedManual.targets
        : {
            calories: profile.targetCalories,
            protein: profile.targetProteinG,
            carbs: profile.targetCarbsG,
            fat: profile.targetFatG,
          }
    );
    setSettingsMode('nutrition');
  };

  const handleCancelNutritionEditor = () => {
    setDraftUseManual(savedManual.useManual);
    setDraftTargets(savedManual.targets);
    setSettingsMode(null);
  };

  const handleSaveTargetMode = async () => {
    setSaving(true);
    try {
      if (draftUseManual) {
        const sanitized: MacroTargets = {
          calories: Math.max(800, Math.min(6000, Math.round(draftTargets.calories) || 2000)),
          protein: Math.max(20, Math.min(400, Math.round(draftTargets.protein) || 100)),
          carbs: Math.max(20, Math.min(800, Math.round(draftTargets.carbs) || 200)),
          fat: Math.max(10, Math.min(300, Math.round(draftTargets.fat) || 60)),
        };
        const nextState: SavedManualState = { useManual: true, targets: sanitized };
        localStorage.setItem('mess_mate_manual_targets', JSON.stringify(nextState));
        setSavedManual(nextState);

        const updated: UserProfile = {
          ...profile,
          targetCalories: sanitized.calories,
          targetProteinG: sanitized.protein,
          targetCarbsG: sanitized.carbs,
          targetFatG: sanitized.fat,
        };
        await onSaveProfile(updated, { stayOnProfile: true });
        setSettingsMode(null);
        showToast('Manual nutrition targets saved.');
      } else {
        localStorage.removeItem('mess_mate_manual_targets');
        const recalculated = calculateNutritionProfile(formData);
        const resetState: SavedManualState = {
          useManual: false,
          targets: {
            calories: recalculated.targetCalories,
            protein: recalculated.targetProteinG,
            carbs: recalculated.targetCarbsG,
            fat: recalculated.targetFatG,
          },
        };
        setSavedManual(resetState);
        await onSaveProfile(recalculated, { stayOnProfile: true });
        setSettingsMode(null);
        showToast('Switched back to calculated Mifflin-St Jeor targets.');
      }
    } finally {
      setSaving(false);
    }
  };

  const stats = [
    { label: 'Calories', value: effectiveTargets.calories, icon: Flame, color: 'text-[var(--color-accent)]' },
    { label: 'Protein', value: `${effectiveTargets.protein}g`, icon: Zap, color: 'text-[var(--color-primary)]' },
    { label: 'Carbs', value: `${effectiveTargets.carbs}g`, icon: Heart, color: 'text-[var(--color-text-muted)]' },
    { label: 'Fat', value: `${effectiveTargets.fat}g`, icon: Moon, color: 'text-[var(--color-text-muted)]' },
  ];

  const genderDisplay = formData.gender
    ? formData.gender.charAt(0).toUpperCase() + formData.gender.slice(1)
    : '—';

  return (
    <div className="space-y-4 animate-fade-in pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">Profile</h1>
          <p className="text-xs font-semibold text-[var(--color-text-muted)] mt-0.5">
            {!student?.onboardingCompleted
              ? 'Complete setup to enter Mess Mate'
              : activeTab === 'overview'
              ? 'Your nutrition dashboard'
              : activeTab === 'biomarkers'
              ? 'Body metrics & goals'
              : activeTab === 'settings'
              ? 'Preferences & targets'
              : 'Account settings'}
          </p>
        </div>
        {student?.onboardingCompleted && activeTab !== 'account' && activeTab !== 'settings' && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setActiveTab('settings')}
            aria-label="Open profile settings"
          >
            <Settings className="w-5 h-5" />
          </Button>
        )}
      </div>

      {/* Confirmation Toast */}
      {toastMessage && (
        <div className="px-4">
          <div className="px-4 py-2.5 rounded-2xl bg-[var(--color-primary)] text-white text-xs font-bold flex items-center gap-2 shadow-[var(--shadow-sm)] animate-fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Validation Error */}
      {validationError && (
        <div className="px-4">
          <div className="px-4 py-2.5 rounded-2xl bg-[var(--color-accent-light)] border border-[var(--color-accent)]/40 text-[var(--color-accent)] text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        </div>
      )}

      {/* Profile Header Card */}
      <div className="px-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <Avatar
                size="xl"
                alt={formData.name || 'Student'}
                className="bg-[var(--color-primary-light)] text-[var(--color-primary)] shrink-0"
              >
                {(formData.name || student?.email || 'S').charAt(0).toUpperCase()}
              </Avatar>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-extrabold text-[var(--color-text)] truncate">
                  {formData.name || 'New Student'}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs font-medium text-[var(--color-text-muted)]">
                  <span>{formData.hostelBlock || 'Hostel'}</span>
                  <span>·</span>
                  <span>
                    {formData.age} yrs · {genderDisplay}
                  </span>
                  <span>·</span>
                  <span>
                    {formData.heightCm} cm · {formData.weightKg} kg
                  </span>
                </div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-4 gap-2 mt-5">
              {stats.map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="text-center p-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border-light)]"
                >
                  <div className="flex items-center justify-center mb-1">
                    <stat.icon className={cn('w-4 h-4', stat.color)} />
                  </div>
                  <div className="text-base font-extrabold text-[var(--color-text)] truncate">{stat.value}</div>
                  <div className="text-[10px] font-semibold text-[var(--color-text-muted)] uppercase">
                    {stat.label}
                  </div>
                  {savedManual.useManual && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--color-accent-light)] text-[var(--color-accent)] text-[9px] font-bold mt-1">
                      Manual
                    </span>
                  )}
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sub-tabs */}
      <div className="px-4 overflow-x-auto no-scrollbar">
        <Tabs
          tabs={[
            { id: 'overview', label: 'Overview', icon: <User className="w-4 h-4" /> },
            { id: 'biomarkers', label: 'Metrics', icon: <Target className="w-4 h-4" /> },
            { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
            { id: 'account', label: 'Account', icon: <Info className="w-4 h-4" /> },
          ]}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as ProfileSubTab)}
          variant="segmented"
          className="w-full justify-between"
        />
      </div>

      {/* Tab Content */}
      <div className="px-4 space-y-4">
        {activeTab === 'overview' && (
          <>
            {/* Streak Card */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[var(--color-primary-light)] flex items-center justify-center shrink-0">
                      <Flame className="w-6 h-6 text-[var(--color-primary)]" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                        Current Streak
                      </p>
                      <p className="text-2xl font-extrabold text-[var(--color-text)]">{pluralize(streak, 'day')}</p>
                    </div>
                  </div>
                  <Badge variant="success">
                    <CheckCircle2 className="w-3 h-3 mr-1" /> {pluralize(totalLogs, 'meal')} logged
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* BMI & Health */}
            <Card>
              <CardHeader>
                <h3 className="font-bold text-[var(--color-text)]">Health Indicators</h3>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[var(--color-bg)]">
                    <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">BMI</p>
                    <p className="text-2xl font-extrabold text-[var(--color-text)]">{profile.bmi}</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1 inline-flex items-center gap-1">
                      {profile.isExtremeBmi ? (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
                          <span>Outside normal range</span>
                        </>
                      ) : (
                        'Within normal range'
                      )}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--color-bg)]">
                    <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">BMR</p>
                    <p className="text-2xl font-extrabold text-[var(--color-text)]">{profile.bmr} kcal</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1">Basal Metabolic Rate</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--color-bg)]">
                    <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">TDEE</p>
                    <p className="text-2xl font-extrabold text-[var(--color-text)]">{profile.tdee} kcal</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1">Daily Expenditure</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--color-bg)]">
                    <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">
                      Guardrails
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {profile.isLiabilityGuardrailActive && (
                        <Badge variant="warning">
                          <AlertCircle className="w-3 h-3 mr-1" /> Liability Active
                        </Badge>
                      )}
                      {profile.calorieFloorTriggered && (
                        <Badge variant="warning">
                          <Info className="w-3 h-3 mr-1" /> Floor Applied
                        </Badge>
                      )}
                      {!profile.isLiabilityGuardrailActive && !profile.calorieFloorTriggered && (
                        <Badge variant="success">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> All Clear
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <h3 className="font-bold text-[var(--color-text)]">Quick Actions</h3>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    setActiveTab('settings');
                    setSettingsMode('edit');
                  }}
                >
                  <Edit className="w-4 h-4" />
                  <span>Edit Profile Details</span>
                  <ChevronRight className="w-4 h-4 ml-auto" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    setActiveTab('settings');
                    handleOpenNutritionEditor();
                  }}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Nutrition Targets</span>
                  <ChevronRight className="w-4 h-4 ml-auto" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => setActiveTab('biomarkers')}
                >
                  <Target className="w-4 h-4" />
                  <span>View Biomarkers</span>
                  <ChevronRight className="w-4 h-4 ml-auto" />
                </Button>
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === 'biomarkers' && (
          <>
            <Card>
              <CardHeader>
                <h3 className="font-bold text-[var(--color-text)]">Body Metrics</h3>
                <p className="text-xs text-[var(--color-text-muted)]">Used to calculate your calorie &amp; macro targets</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border-light)]">
                    <span className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                      Age
                    </span>
                    <span className="text-base font-extrabold text-[var(--color-text)]">{formData.age} years</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border-light)]">
                    <span className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                      Gender
                    </span>
                    <span className="text-base font-extrabold text-[var(--color-text)]">{genderDisplay}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border-light)]">
                    <span className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                      Height
                    </span>
                    <span className="text-base font-extrabold text-[var(--color-text)]">{formData.heightCm} cm</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border-light)]">
                    <span className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                      Weight
                    </span>
                    <span className="text-base font-extrabold text-[var(--color-text)]">{formData.weightKg} kg</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border-light)]">
                  <span className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                    Hostel Block
                  </span>
                  <span className="text-sm font-bold text-[var(--color-text)]">{formData.hostelBlock || 'Not set'}</span>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setActiveTab('settings');
                    setSettingsMode('edit');
                  }}
                >
                  <Edit className="w-4 h-4" />
                  <span>Edit Biomarkers</span>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h3 className="font-bold text-[var(--color-text)]">Activity &amp; Goal</h3>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                    Current Activity Level
                  </p>
                  {(() => {
                    const active = ACTIVITY_OPTIONS.find((a) => a.value === formData.activityLevel);
                    return (
                      <div className="p-3 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-primary-light)]">
                        <p className="font-bold text-sm text-[var(--color-text)]">{active?.label || formData.activityLevel}</p>
                        {active && <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{active.desc}</p>}
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                    Primary Goal
                  </p>
                  {(() => {
                    const goal = GOAL_OPTIONS.find((g) => g.value === formData.goal);
                    return (
                      <div className="p-3 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-primary-light)] flex items-center gap-3">
                        <span className="text-[var(--color-primary)]">{goal?.icon}</span>
                        <div>
                          <p className="font-bold text-sm text-[var(--color-text)]">{goal?.label || formData.goal}</p>
                          {goal && <p className="text-xs text-[var(--color-text-muted)]">{goal.desc}</p>}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === 'settings' && (
          <>
            {settingsMode === null && (
              <Card>
                <CardHeader>
                  <h3 className="font-bold text-[var(--color-text)]">Settings</h3>
                  <p className="text-xs text-[var(--color-text-muted)]">Manage your profile and nutrition preferences</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => {
                      setFormData(profile);
                      setSettingsMode('edit');
                    }}
                  >
                    <Edit className="w-4 h-4 shrink-0" />
                    <div className="text-left">
                      <p className="font-bold text-sm">Edit Profile &amp; Diet Details</p>
                      <p className="text-xs text-[var(--color-text-muted)]">Name, biomarkers, mess type, allergies</p>
                    </div>
                    <ChevronRight className="w-4 h-4 ml-auto shrink-0" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={handleOpenNutritionEditor}
                  >
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <div className="text-left">
                      <p className="font-bold text-sm">Nutrition Targets</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {savedManual.useManual
                          ? `Manual Override (${savedManual.targets.calories} kcal)`
                          : 'Calculated via Mifflin-St Jeor'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 ml-auto shrink-0" />
                  </Button>
                </CardContent>
              </Card>
            )}

            {settingsMode === 'edit' && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[var(--color-text)]">Edit Profile</h3>
                  {student?.onboardingCompleted && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setValidationError(null);
                        setSettingsMode(null);
                        setFormData(profile);
                      }}
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </Button>
                  )}
                </div>

                <Card>
                  <CardHeader>
                    <h3 className="font-bold text-[var(--color-text)]">Identity &amp; Body Metrics</h3>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Input
                      label="Full Name"
                      value={formData.name}
                      onChange={(e) => handleChange('name', e.target.value)}
                      placeholder="e.g., Aditi Rao"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Age"
                        type="number"
                        value={formData.age}
                        onChange={(e) => handleChange('age', parseInt(e.target.value, 10) || 0)}
                        min={15}
                        max={80}
                      />
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                          Gender
                        </label>
                        <select
                          value={formData.gender}
                          onChange={(e) => handleChange('gender', e.target.value as 'male' | 'female')}
                          className="w-full px-4 py-3 rounded-xl bg-[var(--color-bg)] border-2 border-[var(--color-border-light)] text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] appearance-none"
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                      <Input
                        label="Height (cm)"
                        type="number"
                        value={formData.heightCm}
                        onChange={(e) => handleChange('heightCm', parseInt(e.target.value, 10) || 0)}
                        min={110}
                        max={230}
                      />
                      <Input
                        label="Weight (kg)"
                        type="number"
                        value={formData.weightKg}
                        onChange={(e) => handleChange('weightKg', parseFloat(e.target.value) || 0)}
                        min={30}
                        max={200}
                        step={0.5}
                      />
                    </div>
                    <Input
                      label="Hostel Block"
                      value={formData.hostelBlock}
                      onChange={(e) => handleChange('hostelBlock', e.target.value)}
                      placeholder="e.g., MH-1, Block B"
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <h3 className="font-bold text-[var(--color-text)]">Activity &amp; Goal</h3>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                        Activity Level
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {ACTIVITY_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleChange('activityLevel', opt.value)}
                            className={cn(
                              'p-3 rounded-xl text-left border-2 transition-all cursor-pointer',
                              formData.activityLevel === opt.value
                                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                                : 'border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                            )}
                          >
                            <p className="font-bold text-sm text-[var(--color-text)]">{opt.label}</p>
                            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{opt.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                        Primary Goal
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {GOAL_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleChange('goal', opt.value)}
                            className={cn(
                              'p-3 rounded-xl text-left border-2 transition-all flex items-center gap-2 cursor-pointer',
                              formData.goal === opt.value
                                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                                : 'border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                            )}
                          >
                            <span className="text-[var(--color-primary)] shrink-0">{opt.icon}</span>
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[var(--color-text)] truncate">{opt.label}</p>
                              <p className="text-xs text-[var(--color-text-muted)]">{opt.desc}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <h3 className="font-bold text-[var(--color-text)]">Diet &amp; Mess</h3>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                        Diet Preference
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {DIET_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleChange('dietPreference', opt.value)}
                            className={cn(
                              'p-3 rounded-xl text-center border-2 transition-all cursor-pointer',
                              formData.dietPreference === opt.value
                                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                                : 'border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                            )}
                          >
                            <span className="w-10 h-10 rounded-xl bg-[#D8E8DE] flex items-center justify-center mx-auto mb-1.5">
                              {opt.icon}
                            </span>
                            <span className="font-bold text-xs text-[var(--color-text)]">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                        Mess Type
                      </label>
                      <div className="space-y-2">
                        {MESS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                messType: opt.value,
                                ...(opt.value === 'veg' ? { dietPreference: 'veg' } : {}),
                              }));
                            }}
                            className={cn(
                              'w-full p-3 rounded-xl text-left border-2 transition-all cursor-pointer',
                              formData.messType === opt.value
                                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                                : 'border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                            )}
                          >
                            <p className="font-bold text-sm text-[var(--color-text)]">{opt.label}</p>
                            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{opt.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <h3 className="font-bold text-[var(--color-text)]">Allergies</h3>
                    <p className="text-xs text-[var(--color-text-muted)]">Select all that apply — these dishes are flagged/hidden</p>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {ALLERGENS.map((allergen) => (
                        <label
                          key={allergen}
                          className={cn(
                            'inline-flex items-center gap-2 px-3 py-1.5 rounded-full border-2 cursor-pointer transition-all',
                            formData.allergies.includes(allergen)
                              ? 'border-[var(--color-accent)] bg-[var(--color-accent-light)] text-[var(--color-accent)]'
                              : 'border-[var(--color-border-light)] text-[var(--color-text-muted)] hover:border-[var(--color-primary)]/50'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={formData.allergies.includes(allergen)}
                            onChange={(e) =>
                              handleChange(
                                'allergies',
                                e.target.checked
                                  ? [...formData.allergies, allergen]
                                  : formData.allergies.filter((a) => a !== allergen)
                              )
                            }
                            className="w-4 h-4 accent-[var(--color-primary)]"
                          />
                          <span className="text-sm font-medium capitalize">{allergen}</span>
                        </label>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <h3 className="font-bold text-[var(--color-text)]">Medical Info</h3>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.hasMedicalCondition}
                        onChange={(e) => handleChange('hasMedicalCondition', e.target.checked)}
                        className="w-5 h-5 accent-[var(--color-primary)] rounded border-[var(--color-border)]"
                      />
                      <span className="text-sm text-[var(--color-text)]">
                        I have a medical condition requiring dietary supervision
                      </span>
                    </label>
                    {formData.hasMedicalCondition && (
                      <Input
                        label="Medical Notes"
                        value={formData.medicalNotes || ''}
                        onChange={(e) => handleChange('medicalNotes', e.target.value)}
                        placeholder="Details for your nutritionist..."
                      />
                    )}
                  </CardContent>
                </Card>

                <Button onClick={handleSave} disabled={saving} className="w-full" size="lg">
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : student?.onboardingCompleted ? 'Save Changes' : 'Complete Setup & Continue'}</span>
                </Button>
              </>
            )}

            {settingsMode === 'nutrition' && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[var(--color-text)]">Nutrition Targets</h3>
                  <Button variant="ghost" size="sm" onClick={handleCancelNutritionEditor}>
                    <X className="w-4 h-4" />
                    Cancel
                  </Button>
                </div>

                <Card>
                  <CardHeader>
                    <h3 className="font-bold text-[var(--color-text)]">Target Mode</h3>
                    <p className="text-xs text-[var(--color-text-muted)]">Choose how your daily targets are calculated</p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setDraftUseManual(false)}
                        className={cn(
                          'p-4 rounded-xl border-2 transition-all text-center cursor-pointer',
                          !draftUseManual
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                            : 'border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                        )}
                      >
                        <RotateCcw className="w-7 h-7 mx-auto mb-2 text-[var(--color-primary)]" />
                        <p className="font-bold text-sm text-[var(--color-text)]">Calculated (Default)</p>
                        <p className="text-xs text-[var(--color-text-muted)] mt-1">
                          Mifflin-St Jeor formula from biomarkers
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftUseManual(true)}
                        className={cn(
                          'p-4 rounded-xl border-2 transition-all text-center cursor-pointer',
                          draftUseManual
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                            : 'border-[var(--color-border-light)] hover:border-[var(--color-primary)]/50'
                        )}
                      >
                        <SlidersHorizontal className="w-7 h-7 mx-auto mb-2 text-[var(--color-primary)]" />
                        <p className="font-bold text-sm text-[var(--color-text)]">Manual Override</p>
                        <p className="text-xs text-[var(--color-text-muted)] mt-1">
                          Set custom calorie &amp; macro goals
                        </p>
                      </button>
                    </div>

                    {draftUseManual ? (
                      <div className="space-y-3 pt-2 border-t border-[var(--color-border-light)]">
                        <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                          Custom Daily Targets
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <Input
                            label="Calories (kcal)"
                            type="number"
                            value={draftTargets.calories}
                            onChange={(e) =>
                              setDraftTargets((p) => ({ ...p, calories: parseInt(e.target.value, 10) || 0 }))
                            }
                            min={800}
                            max={6000}
                          />
                          <Input
                            label="Protein (g)"
                            type="number"
                            value={draftTargets.protein}
                            onChange={(e) =>
                              setDraftTargets((p) => ({ ...p, protein: parseInt(e.target.value, 10) || 0 }))
                            }
                            min={20}
                            max={400}
                          />
                          <Input
                            label="Carbs (g)"
                            type="number"
                            value={draftTargets.carbs}
                            onChange={(e) =>
                              setDraftTargets((p) => ({ ...p, carbs: parseInt(e.target.value, 10) || 0 }))
                            }
                            min={20}
                            max={800}
                          />
                          <Input
                            label="Fat (g)"
                            type="number"
                            value={draftTargets.fat}
                            onChange={(e) =>
                              setDraftTargets((p) => ({ ...p, fat: parseInt(e.target.value, 10) || 0 }))
                            }
                            min={10}
                            max={300}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="pt-2 border-t border-[var(--color-border-light)]">
                        {(() => {
                          const calc = calculateNutritionProfile(formData);
                          return (
                            <p className="text-xs text-[var(--color-text-muted)] text-center">
                              Calculated: {calc.targetCalories} kcal · {calc.targetProteinG}g P · {calc.targetCarbsG}g C ·{' '}
                              {calc.targetFatG}g F
                            </p>
                          );
                        })()}
                      </div>
                    )}

                    <Button onClick={handleSaveTargetMode} disabled={saving} className="w-full" size="lg">
                      <Save className="w-4 h-4" />
                      <span>
                        {saving
                          ? 'Saving...'
                          : draftUseManual
                          ? 'Save Manual Targets'
                          : 'Apply Calculated Targets'}
                      </span>
                    </Button>
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}

        {activeTab === 'account' && (
          <>
            <Card>
              <CardHeader>
                <h3 className="font-bold text-[var(--color-text)]">Account</h3>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[var(--color-bg)]">
                  <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">Email</p>
                  <p className="font-medium text-sm text-[var(--color-text)] truncate">
                    {student?.email || 'Not signed in'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--color-bg)]">
                  <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">
                    College Domain
                  </p>
                  <p className="font-medium text-sm text-[var(--color-text)]">{student?.collegeDomain || 'N/A'}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--color-bg)] flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                    Onboarding
                  </span>
                  <Badge variant={student?.onboardingCompleted ? 'success' : 'warning'}>
                    {student?.onboardingCompleted ? 'Completed' : 'Pending'}
                  </Badge>
                </div>
                {student && (
                  <Button variant="danger" className="w-full" onClick={onSignOut}>
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h3 className="font-bold text-[var(--color-text)]">App Info</h3>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between text-[var(--color-text-muted)]">
                  <span>Version</span>
                  <span className="text-[var(--color-text)] font-medium">1.0.4</span>
                </div>
                <div className="flex justify-between text-[var(--color-text-muted)]">
                  <span>Data Storage</span>
                  <span className="text-[var(--color-text)] font-medium">Local + Supabase</span>
                </div>
                <div className="flex justify-between text-[var(--color-text-muted)]">
                  <span>Nutrition Engine</span>
                  <span className="text-[var(--color-text)] font-medium">Mifflin-St Jeor + IFCT 2017</span>
                </div>
                <div className="flex justify-between text-[var(--color-text-muted)]">
                  <span>Privacy</span>
                  <span className="text-[var(--color-text)] font-medium">Zero PII in analytics</span>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Back Button (only shown once onboarding is completed) */}
      {student?.onboardingCompleted && (activeTab === 'overview' || activeTab === 'biomarkers' || activeTab === 'account') && (
        <div className="px-4">
          <Button variant="ghost" className="w-full" onClick={onBackToHome}>
            <Utensils className="w-4 h-4" />
            <span>Back to Today</span>
          </Button>
        </div>
      )}
    </div>
  );
};
