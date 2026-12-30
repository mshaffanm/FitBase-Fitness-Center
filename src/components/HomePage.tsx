import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Expand,
  Fingerprint,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { api } from '../api';
import {
  FACILITY_GALLERY,
  FACILITY_PHOTOS,
  getTrainerPortrait,
  MEDIA,
  type FacilityGalleryItem,
} from '../media';
import { BrandRoleCredits, FitBaseLogo, formatPkr, SafeGymImage } from './Brand';
import { FitBaseChatPanel, type useFitBaseChat } from './FitBaseChatbot';
import { MinimizedDock, WindowControls } from './WindowControls';
import type { GymClass, MembershipTier, PortalTarget, TrainerRecord, UserProfile } from '../types';

interface HomePageProps {
  classes: GymClass[];
  trainers: TrainerRecord[];
  tiers: Record<MembershipTier, number>;
  currentUser: UserProfile | null;
  chat: ReturnType<typeof useFitBaseChat>;
  onOpenAuth: (
    mode?: 'login' | 'register',
    preselectedTier?: MembershipTier,
    targetPortal?: PortalTarget
  ) => void;
  onOpenPortal: (targetPortal?: PortalTarget) => void;
  onClassBookingUpdated: (updatedClasses: GymClass[]) => void;
}

const DAYS = ['All', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DISCIPLINES = [
  'All',
  'Strength',
  'Conditioning',
  'Olympic Lifting',
  'Boxing',
  'Mobility',
] as const;

const GALLERY_FILTERS = [
  'All Areas',
  'Free Weights',
  'Machines & Cables',
  'Cardio & Boxing',
  'Amenities',
] as const;

const TECH_CAPABILITIES = [
  {
    index: '01',
    title: 'Biometric Main Gate Access',
    description:
      'Optical fingerprint and platform biometric check-in verifies active fee status instantly at the entrance before unlocking the main gate.',
    icon: Fingerprint,
    accent: 'text-yellow-400',
  },
  {
    index: '02',
    title: 'Digital Fee & Receipt Verification',
    description:
      'Submit JazzCash, EasyPaisa, Meezan Bank, or front-desk cash receipts directly in your Member Portal with automated WhatsApp confirmations.',
    icon: CreditCard,
    accent: 'text-red-400',
  },
  {
    index: '03',
    title: 'Live Class & Ladies-Only Booking',
    description:
      'Reserve platform spots across Strength, Conditioning, Boxing, and free daily Ladies-Only sessions in real time from any phone.',
    icon: CalendarCheck,
    accent: 'text-yellow-400',
  },
  {
    index: '04',
    title: 'FitBase AI Concierge & Progress Log',
    description:
      'Ask instant questions about timings, packages, and policies while tracking workouts, body goals, and lift PRs inside your portal.',
    icon: Bot,
    accent: 'text-red-400',
  },
] as const;

export function HomePage({
  classes,
  trainers,
  tiers,
  currentUser,
  chat,
  onOpenAuth,
  onOpenPortal,
  onClassBookingUpdated,
}: HomePageProps) {
  const [selectedDay, setSelectedDay] = useState<(typeof DAYS)[number]>('All');
  const [selectedDiscipline, setSelectedDiscipline] = useState<(typeof DISCIPLINES)[number]>('All');
  const [bookingBusyId, setBookingBusyId] = useState<string | null>(null);
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);

  const [galleryFilter, setGalleryFilter] = useState<(typeof GALLERY_FILTERS)[number]>('All Areas');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxWinState, setLightboxWinState] = useState<'normal' | 'minimized' | 'maximized'>(
    'normal'
  );

  const handleJoinAction = (tier?: MembershipTier) => {
    if (currentUser) {
      onOpenPortal();
    } else {
      onOpenAuth('register', tier || 'Official Package', 'member');
    }
  };

  const allShowcasePhotos = useMemo(
    () => [
      {
        id: 'hero-emblem',
        src: FACILITY_PHOTOS.mainStrengthFloor,
        title: 'FitBase Main Strength Hall & Ceiling Rings',
        zone: 'Main Floor · Green Avenue',
        category: 'Machines & Cables' as const,
        caption:
          'Wide view of the main strength floor with Built to Fit branded pillars, concentric gold ceiling rings, incline benches, and red carpet.',
      },
      {
        id: 'zone-main-aisle',
        src: FACILITY_PHOTOS.haloCenterpiece,
        title: 'Signature Circular Halo Strength Floor',
        zone: '01. Central Training Hall',
        category: 'Machines & Cables' as const,
        caption:
          'Illuminated circular gold ceiling centerpiece above branded FitBase stations, barbell racks, and direct sightline to the Cardio Zone.',
      },
      {
        id: 'zone-plate-bay',
        src: FACILITY_PHOTOS.freeWeightSmith,
        title: 'Free Weight & Smith Rack Station',
        zone: '02. Free Weight Bay',
        category: 'Free Weights' as const,
        caption:
          'Tiered dumbbell rack, adjustable incline benches, Smith machine, and full-wall alignment mirrors under warm amber cove lighting.',
      },
      {
        id: 'zone-cardio-deck',
        src: FACILITY_PHOTOS.cardioBoxingZone,
        title: 'Cardio Zone & Heavy Punching Bag',
        zone: '03. Cardio & Conditioning',
        category: 'Cardio & Boxing' as const,
        caption:
          'Life Fitness treadmills, stair climber, ellipticals, spin bike, and Iron Fist Pro heavy bag aligned beside the red runner.',
      },
      {
        id: 'zone-boxing-turf',
        src: FACILITY_PHOTOS.functionalStudio,
        title: 'FIT BASE Signature Wall & Functional Studio',
        zone: '04. Entrance & Mobility',
        category: 'Cardio & Boxing' as const,
        caption:
          'Backlit FIT BASE GYM logo wall adjacent to the glass reception entrance, stocked with kettlebells, steps, balls, and boxing gloves.',
      },
      ...FACILITY_GALLERY,
    ],
    []
  );

  const filteredGallery: FacilityGalleryItem[] = useMemo(() => {
    if (galleryFilter === 'All Areas') return FACILITY_GALLERY;
    return FACILITY_GALLERY.filter((item) => item.category === galleryFilter);
  }, [galleryFilter]);

  const openLightboxById = (id: string) => {
    const idx = allShowcasePhotos.findIndex((item) => item.id === id);
    if (idx !== -1) {
      setLightboxWinState('normal');
      setLightboxIndex(idx);
    }
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % allShowcasePhotos.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + allShowcasePhotos.length) % allShowcasePhotos.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, allShowcasePhotos.length]);

  const filteredClasses = useMemo(() => {
    return classes.filter((cls) => {
      const dayMatch = selectedDay === 'All' || cls.dayOfWeek === selectedDay;
      const discMatch = selectedDiscipline === 'All' || cls.discipline === selectedDiscipline;
      return dayMatch && discMatch;
    });
  }, [classes, selectedDay, selectedDiscipline]);

  const handleToggleBooking = async (classId: string) => {
    if (!currentUser) {
      onOpenAuth('login');
      return;
    }
    setBookingBusyId(classId);
    setBookingNotice(null);
    try {
      const res = await api.toggleClassBooking(classId);
      onClassBookingUpdated(res.classes);
      setBookingNotice(
        res.booked ? 'Spot reserved in your Member Portal.' : 'Class reservation cancelled.'
      );
    } catch (err) {
      setBookingNotice(err instanceof Error ? err.message : 'Unable to update reservation.');
    } finally {
      setBookingBusyId(null);
    }
  };

  const membershipPlans: Array<{
    tier: MembershipTier;
    audience: string;
    billingLabel: string;
    highlight?: string;
    price: number;
    featured?: boolean;
    crimsonAccent?: boolean;
    features: string[];
  }> = [
    {
      tier: 'Student Package',
      audience: 'Must show valid Student ID',
      billingLabel: '/ month',
      price: tiers['Student Package'] || 6000,
      features: [
        'All facilities included (Gym + Cardio + AC)',
        'Two daily Ladies-Only classes included (11:30 AM & 3:00 PM)',
        'Executive changing rooms & lockers',
        'Member Portal progress & fee verification',
      ],
    },
    {
      tier: 'Official Package',
      audience: 'Standard monthly dues',
      billingLabel: '/ month',
      price: tiers['Official Package'] || 7000,
      features: [
        'All facilities included (Gym + Cardio + AC)',
        'Morning Co, Ladies Only, or Evening Co slot access',
        'Certified floor trainer guidance included',
        'JazzCash, EasyPaisa, Bank & Desk Cash verification',
      ],
    },
    {
      tier: '3 Months Package',
      audience: 'Quarterly commitment · Save PKR 5,000',
      billingLabel: 'total · 3 months',
      price: tiers['3 Months Package'] || 16000,
      features: [
        'All facilities included for 90 days',
        'Powerful air-conditioned floor throughout',
        'Biometric check-in & class spot booking',
        'Two daily female fitness classes free in package',
      ],
    },
    {
      tier: '6 Months Package',
      audience: 'Half-year plan · Save PKR 12,000',
      billingLabel: 'total · 6 months',
      highlight: 'Best Value',
      featured: true,
      price: tiers['6 Months Package'] || 30000,
      features: [
        'All facilities included for 180 days',
        'Full access to free weights, cables & turf',
        'Executive changing rooms & hygienic floor',
        'Priority fee verification & WhatsApp alerts',
      ],
    },
    {
      tier: '12 Months Package',
      audience: 'Annual transformation · Save PKR 34,000',
      billingLabel: 'total · 12 months',
      highlight: 'Lowest Rate',
      crimsonAccent: true,
      price: tiers['12 Months Package'] || 50000,
      features: [
        'All facilities included for 365 days',
        'Effective rate of PKR 4,167 per month',
        'Unlimited group classes & biometric access',
        'Complete lift PR & goal tracking in Portal',
      ],
    },
  ];

  const femaleWeeklyClasses = [
    { day: 'Monday', workout: 'Upper Body Workout', status: 'Active' },
    { day: 'Tuesday', workout: 'Lower Body Workout', status: 'Active' },
    { day: 'Wednesday', workout: 'Full Body Workout (With Weights)', status: 'Active' },
    { day: 'Thursday', workout: 'Yoga Class', status: 'Active' },
    { day: 'Friday', workout: 'Off Day', status: 'Off' },
    { day: 'Saturday', workout: 'Stick / Stepper Class', status: 'Active' },
    { day: 'Sunday', workout: 'No Class', status: 'Off' },
  ] as const;

  return (
    <main id="top" className="bg-[#060609] text-zinc-100">
      {/* HERO SECTION: Athletic Strength + Modern Biometric Tech aligned to FitBase Shield Logo */}
      <section className="hero-atmosphere border-b border-white/[0.08] overflow-hidden">
        <div
          aria-hidden="true"
          className="luxury-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_50%_30%,black_30%,transparent_80%)]"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Focal Column */}
            <div className="flex flex-col justify-center gap-7 lg:col-span-6">
              {/* Brand Emblem Lockup directly mirroring the attached shield logo */}
              <div className="flex items-center gap-4">
                <FitBaseLogo size="lg" glow className="h-16 w-16 sm:h-20 sm:w-20" />
                <div className="min-w-0">
                  <p className="font-display text-3xl font-bold tracking-wider leading-none sm:text-4xl">
                    <span className="text-yellow-400">FIT</span>
                    <span className="text-[#E11D2E]">BASE</span>{' '}
                    <span className="text-zinc-200 font-semibold text-xl sm:text-2xl tracking-wide">
                      FITNESS CENTER
                    </span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                    <span>Green Avenue, East Canal Road, Faisalabad</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="text-yellow-300/90 font-medium">AC On. Excuses Off.</span>
                  </div>
                  <BrandRoleCredits variant="inline" className="mt-1" />
                </div>
              </div>

              {/* Dual-tone precision bar matching logo barbell */}
              <div className="logo-split-line h-[2px] w-36 rounded-full" aria-hidden="true" />

              {/* Headline & Clear Value Proposition */}
              <div className="space-y-4">
                <h1
                  className="font-display font-bold tracking-tight text-white"
                  style={{ fontSize: 'clamp(2.55rem, 4.9vw, 4.3rem)', lineHeight: 1.0 }}
                >
                  Forged Iron.{' '}
                  <span className="text-yellow-400">Smart Access.</span>{' '}
                  Daily Discipline.
                </h1>

                <p className="max-w-xl text-sm sm:text-base leading-relaxed text-zinc-300">
                  Train inside Faisalabad&apos;s fully air-conditioned strength and conditioning
                  floor—backed by biometric gate entry, digital fee verification, dedicated
                  Ladies-Only hours, and your connected FitBase Member Portal.
                </p>
              </div>

              {/* Single Clear Action Hierarchy */}
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => handleJoinAction()}
                  className="join-cta-btn min-h-[52px] px-7 py-3 text-base"
                >
                  <span>{currentUser ? 'Open My Portal' : 'Join Now'}</span>
                  <ArrowRight className="h-4.5 w-4.5 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPortal('member')}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-yellow-400/35 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-yellow-300 transition-all hover:border-yellow-400/75 hover:bg-yellow-400/10 hover:text-yellow-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  <UserCheck className="h-4 w-4 shrink-0" />
                  <span>{currentUser ? 'Member Dashboard' : 'Member Sign In'}</span>
                </button>
              </div>

              {/* Quiet unboxed proof line */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                <span className="font-mono tabular-nums text-zinc-200">
                  From PKR 6,000 / mo
                </span>
                <span aria-hidden="true" className="text-zinc-700">·</span>
                <span>Biometric Main Gate</span>
                <span aria-hidden="true" className="text-zinc-700">·</span>
                <span>Free Daily Ladies Classes</span>
              </div>
            </div>

            {/* Right Dominant Hero Visual */}
            <div className="lg:col-span-6">
              <button
                type="button"
                onClick={() => openLightboxById('hero-emblem')}
                aria-label="Inspect FitBase main strength floor photo"
                className="group tech-frame specular-card gym-media-frame block h-80 w-full rounded-2xl border border-white/[0.12] text-left transition-all duration-300 hover:border-yellow-400/50 sm:h-[430px] lg:h-full lg:min-h-[470px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
              >
                <SafeGymImage
                  src={MEDIA.heroGym}
                  alt="FitBase Fitness Center main strength floor with Built to Fit branded pillars, concentric gold ceiling rings, and red carpet"
                  fallbackLabel="FITBASE FITNESS CENTER"
                  fallbackSublabel="AC On · Excuses Off · Green Avenue"
                  className="h-full w-full object-cover object-[50%_56%] gym-media-filter group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-5 bottom-5 z-10 flex flex-wrap items-end justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-xs tracking-wider text-yellow-400">
                      Green Avenue Floor · Faisalabad
                    </p>
                    <p className="font-display text-xl font-bold text-white sm:text-2xl">
                      Built to Fit Strength Hall &amp; Cardio Deck
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.2] bg-black/70 px-3 py-1.5 text-xs font-medium text-zinc-100 backdrop-blur-md transition-colors group-hover:border-yellow-400/60 whitespace-nowrap shrink-0">
                    <Expand className="h-3.5 w-3.5 text-yellow-400" />
                    <span>Inspect Floor</span>
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Unified 4-Column Quick Spec Strip */}
          <div className="specular-card mt-10 grid grid-cols-1 divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/[0.1] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
            <div className="p-5">
              <p className="text-xs font-medium text-zinc-400">Summer Timings</p>
              <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                6:00 AM – 12:00 AM
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Ladies Only 10:00 AM–4:30 PM · Fri Off
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-zinc-400">Starting Membership</p>
              <p className="mt-1 font-mono text-lg font-semibold text-yellow-400 tabular-nums">
                PKR 6,000 / mo
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">Student ID · Official PKR 7,000/mo</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-zinc-400">Climate &amp; Comfort</p>
              <p className="mt-1 font-mono text-lg font-semibold text-white">
                Fully Air-Conditioned
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Executive Changing Rooms &amp; Lockers
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-zinc-400">Front Desk &amp; WhatsApp</p>
              <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                0312-8330203
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">Alt: 0319-7663203 · Near Marhaba Mart</p>
            </div>
          </div>

          {/* Clean Direct 3-Portal Access Strip */}
          <div className="mt-6 grid grid-cols-1 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0C11]/95 divide-y divide-white/[0.08] md:grid-cols-3 md:divide-y-0 md:divide-x">
            <button
              type="button"
              onClick={() => onOpenPortal('member')}
              className="group flex items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-[#E11D2E]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-400"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E11D2E]/18 text-red-400 ring-1 ring-[#E11D2E]/40">
                  <UserCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold text-white leading-tight">
                    01. Member Portal
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400 truncate">
                    Workouts, fee slips, PRs &amp; bookings
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 text-red-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onOpenPortal('reception')}
              className="group flex items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-yellow-400/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-yellow-400"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-yellow-400/15 text-yellow-400 ring-1 ring-yellow-400/35">
                  <Fingerprint className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold text-white leading-tight">
                    02. Reception Desk
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400 truncate">
                    Biometric check-in, dues &amp; resets
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 text-yellow-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onOpenPortal('admin')}
              className="group flex items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-300"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-zinc-100 ring-1 ring-white/[0.2]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold text-white leading-tight">
                    03. Admin Portal
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400 truncate">
                    Owner TAMHEED · Approvals &amp; staff
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SMART GYM TECHNOLOGY SECTION */}
      <section id="technology" className="section-tech-band border-b border-white/[0.08] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-yellow-400">
                Connected Gym Technology
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Built Like a Modern Performance Lab
              </h2>
              <p className="mt-3 text-base text-zinc-300 leading-relaxed">
                FitBase combines heavy commercial iron with an integrated digital platform—so gate
                entry, fee confirmations, class bookings, and coaching updates run smoothly from one
                account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleJoinAction()}
              className="join-cta-gold min-h-[48px] w-fit px-6 py-2.5 text-sm"
            >
              <span>{currentUser ? 'Open My Portal' : 'Join Now & Get Portal Access'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            {/* Left Showcase: Sculpted Gold Shield Lounge Photo */}
            <div className="lg:col-span-6">
              <button
                type="button"
                onClick={() => openLightboxById('gal-vip-lounge')}
                className="group tech-frame gym-media-frame block h-80 w-full rounded-2xl border border-white/[0.1] text-left sm:h-[400px] lg:h-full lg:min-h-[420px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
              >
                <SafeGymImage
                  src={MEDIA.facilityExterior}
                  alt="FitBase Fitness Center member lounge with sculpted 3D gold shield emblem and modern training machines"
                  fallbackLabel="FitBase Gold Shield Lounge"
                  fallbackSublabel="Near Marhaba Mart · Green Avenue"
                  className="h-full w-full object-cover object-[50%_34%] gym-media-filter group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-5 bottom-5 z-10 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-yellow-400">
                      VIP Lounge &amp; Digital Reception
                    </p>
                    <p className="font-display text-2xl font-bold text-white">
                      Sculpted Emblem Meets Smart Access
                    </p>
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.2] bg-black/70 text-yellow-400">
                    <Expand className="h-4 w-4" />
                  </span>
                </div>
              </button>
            </div>

            {/* Right Editorial Numbered Tech Capabilities */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0C0D12] p-6 sm:p-8 lg:col-span-6">
              <div className="divide-y divide-white/[0.08]">
                {TECH_CAPABILITIES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.index}
                      className="flex items-start gap-4 py-5 first:pt-0 last:pb-0"
                    >
                      <span
                        className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] ${item.accent}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono text-xs text-zinc-500 tabular-nums">
                            {item.index}.
                          </span>
                          <h3 className="font-display text-xl font-bold text-white leading-tight sm:text-2xl">
                            {item.title}
                          </h3>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FACILITY & TRAINING ZONES (ALL 8 REAL PHOTOS PRESERVED) */}
      <section id="facility" className="section-band border-b border-white/[0.08] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-red-400">
                Training Architecture
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Four Dedicated Zones Built for Real Progress
              </h2>
              <p className="mt-3 text-base text-zinc-400">
                Every square foot inside FitBase Faisalabad is zoned for purposeful work—from
                plate-loaded strength stations and free weights to cardio decks, heavy bags, and
                mobility space.
              </p>
            </div>
            <p className="font-mono text-xs text-zinc-400 tabular-nums">
              8 floor photographs · Click any view to expand
            </p>
          </div>

          {/* Asymmetric 4-Zone Showcase */}
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Zone 01 */}
            <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12] transition-colors hover:border-yellow-400/35 lg:col-span-7">
              <button
                type="button"
                onClick={() => openLightboxById('zone-main-aisle')}
                className="gym-media-frame h-[320px] w-full text-left sm:h-[420px] lg:h-[460px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
              >
                <SafeGymImage
                  src={MEDIA.strengthIron}
                  alt="FitBase central training floor beneath the circular glowing gold halo ceiling and Built to Fit branded stations"
                  fallbackLabel="01 · Central Strength Hall"
                  className="h-full w-full object-cover object-[50%_48%] gym-media-filter group-hover:scale-[1.03]"
                />
                <span className="absolute right-4 top-4 z-10 inline-flex items-center gap-1 rounded-md border border-white/[0.2] bg-black/70 px-2.5 py-1 text-[11px] font-medium text-zinc-100 opacity-0 transition-opacity group-hover:opacity-100">
                  <Expand className="h-3 w-3 text-yellow-400" />
                  <span>Expand</span>
                </span>
              </button>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span>01. Central Strength Hall</span>
                    <span aria-hidden="true">·</span>
                    <span>Signature Halo Ceiling</span>
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">
                    Commercial Biomechanical Machine Line
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    Branded Built to Fit machines, incline benches, and multi-station cables aligned
                    beneath concentric gold ceiling rings for smooth hypertrophy flow.
                  </p>
                </div>
              </div>
            </article>

            {/* Zone 02 */}
            <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12] transition-colors hover:border-red-500/35 lg:col-span-5">
              <button
                type="button"
                onClick={() => openLightboxById('zone-plate-bay')}
                className="gym-media-frame h-[320px] w-full text-left sm:h-[420px] lg:h-[460px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                <SafeGymImage
                  src={MEDIA.plateRackBay}
                  alt="FitBase free weight dumbbell rack, adjustable benches, Smith machine, and full-wall mirrors"
                  fallbackLabel="02 · Free Weight & Smith Bay"
                  className="h-full w-full object-cover object-[50%_56%] gym-media-filter group-hover:scale-[1.03]"
                />
                <span className="absolute right-4 top-4 z-10 inline-flex items-center gap-1 rounded-md border border-white/[0.2] bg-black/70 px-2.5 py-1 text-[11px] font-medium text-zinc-100 opacity-0 transition-opacity group-hover:opacity-100">
                  <Expand className="h-3 w-3 text-yellow-400" />
                  <span>Expand</span>
                </span>
              </button>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span>02. Free Weight &amp; Smith Bay</span>
                    <span aria-hidden="true">·</span>
                    <span>Mirror-Aligned Iron</span>
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">
                    Dumbbells, Benches &amp; Smith Rack
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    Tiered dumbbell runs, adjustable press benches, and a guided Smith rack lined
                    with full-height mirrors under curved amber cove lighting.
                  </p>
                </div>
              </div>
            </article>

            {/* Zone 03 */}
            <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12] transition-colors hover:border-yellow-400/35 lg:col-span-4">
              <button
                type="button"
                onClick={() => openLightboxById('zone-cardio-deck')}
                className="gym-media-frame aspect-square w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
              >
                <SafeGymImage
                  src={MEDIA.conditioningTurf}
                  alt="FitBase Cardio Zone with Life Fitness treadmills, stair climber, ellipticals, and heavy punching bag"
                  fallbackLabel="03 · Cardio & Boxing Zone"
                  className="h-full w-full object-cover object-[50%_52%] gym-media-filter group-hover:scale-[1.03]"
                />
                <span className="absolute right-4 top-4 z-10 inline-flex items-center gap-1 rounded-md border border-white/[0.2] bg-black/70 px-2.5 py-1 text-[11px] font-medium text-zinc-100 opacity-0 transition-opacity group-hover:opacity-100">
                  <Expand className="h-3 w-3 text-yellow-400" />
                  <span>Expand</span>
                </span>
              </button>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span>03. Cardio &amp; Boxing Zone</span>
                  <span aria-hidden="true">·</span>
                  <span>Treadmills &amp; Heavy Bag</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  Endurance &amp; Striking Line
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Commercial Life Fitness treadmills, stair climber, ellipticals, spin bike, and an
                  Iron Fist Pro heavy punching bag along the crimson floor runner.
                </p>
              </div>
            </article>

            {/* Zone 04 */}
            <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12] transition-colors hover:border-red-500/35 lg:col-span-4">
              <button
                type="button"
                onClick={() => openLightboxById('zone-boxing-turf')}
                className="gym-media-frame aspect-square w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                <SafeGymImage
                  src={MEDIA.boxingTurf}
                  alt="FitBase functional training studio with backlit FIT BASE GYM wall, glass reception entrance, kettlebells, and stability balls"
                  fallbackLabel="04 · Functional Studio"
                  className="h-full w-full object-cover object-[50%_54%] gym-media-filter group-hover:scale-[1.03]"
                />
                <span className="absolute right-4 top-4 z-10 inline-flex items-center gap-1 rounded-md border border-white/[0.2] bg-black/70 px-2.5 py-1 text-[11px] font-medium text-zinc-100 opacity-0 transition-opacity group-hover:opacity-100">
                  <Expand className="h-3 w-3 text-yellow-400" />
                  <span>Expand</span>
                </span>
              </button>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span>04. Functional Studio</span>
                  <span aria-hidden="true">·</span>
                  <span>Entrance &amp; Mobility</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  FIT BASE Signature Studio
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Backlit FIT BASE GYM feature wall beside the glass reception door, stocked with
                  kettlebells, aerobic steps, stability balls, mats, and boxing gloves.
                </p>
              </div>
            </article>

            {/* Verified Member Proof Adjacent to Zones */}
            <div className="specular-card flex flex-col justify-between rounded-2xl border border-yellow-400/25 p-6 lg:col-span-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-yellow-400">
                  Verified Member Outcome
                </p>
                <p className="mt-4 text-sm sm:text-base leading-relaxed text-zinc-200">
                  &ldquo;Before joining FitBase, I trained without tracking loads or consistency.
                  After four months on Coach Bilal&apos;s squat block and logging every session in
                  the Member Portal, my back squat moved from 110 kg to 137.5 kg while dropping 4
                  kg.&rdquo;
                </p>
                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/[0.08] pt-5">
                  <div>
                    <p className="font-mono text-2xl font-bold text-yellow-400 tabular-nums">
                      +27.5 kg
                    </p>
                    <p className="text-xs text-zinc-400">Back squat in 4 months</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-white tabular-nums">
                      -4.0 kg
                    </p>
                    <p className="text-xs text-zinc-400">Body weight reduction</p>
                  </div>
                </div>
              </div>
              <div className="mt-6 border-t border-white/[0.08] pt-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span className="font-semibold text-white">Hamza Raza</span>
                  <span aria-hidden="true">·</span>
                  <span>Official Package Member since 2025</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleJoinAction()}
                  className="join-cta-btn mt-5 min-h-[44px] w-full px-5 py-2.5 text-xs"
                >
                  <span>Start Your Own Progress Log</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Facility Floor Gallery */}
          <div className="mt-14 border-t border-white/[0.08] pt-10">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-red-400">
                  Inside the Green Avenue Floor
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                  Equipment Bays, Cable Towers &amp; Locker Amenities
                </h3>
              </div>

              <div className="flex w-full flex-col gap-2 md:w-auto md:items-end">
                <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-red-400" />
                  <span>Filter Gallery by Area</span>
                </p>
                <div
                  className="filter-bar w-full md:w-auto"
                  role="group"
                  aria-label="Filter gallery by area"
                >
                  {GALLERY_FILTERS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGalleryFilter(cat)}
                      aria-pressed={galleryFilter === cat}
                      className={`filter-btn ${
                        galleryFilter === cat ? 'filter-btn-active-red' : ''
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredGallery.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openLightboxById(item.id)}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12] text-left transition-colors hover:border-yellow-400/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  <div className="gym-media-frame aspect-[4/5] w-full">
                    <SafeGymImage
                      src={item.src}
                      alt={`${item.title} — FitBase Fitness Center`}
                      fallbackLabel={item.title}
                      fallbackSublabel={item.zone}
                      style={{ objectPosition: item.objectPosition || '50% 50%' }}
                      className="h-full w-full object-cover gym-media-filter group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-x-4 bottom-4 z-10 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-yellow-400">{item.zone}</p>
                        <p className="font-display text-xl font-bold text-white">{item.title}</p>
                      </div>
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.2] bg-black/75 text-zinc-200 transition-colors group-hover:border-yellow-400 group-hover:text-yellow-400">
                        <Expand className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-xs leading-relaxed text-zinc-400">{item.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Mid-page Balanced Conversion Strip */}
          <div className="specular-card mt-12 flex flex-col items-start justify-between gap-5 rounded-2xl border border-white/[0.12] p-6 sm:flex-row sm:items-center sm:px-8">
            <div>
              <h3 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Seen the floor? Claim your spot today.
              </h3>
              <p className="mt-1 text-sm text-zinc-400">
                Register online in seconds, choose your package, and step straight into the Member
                Portal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleJoinAction()}
              className="join-cta-btn min-h-[48px] w-full px-7 py-3 text-sm sm:w-auto"
            >
              <span>{currentUser ? 'Open Member Portal' : 'Join Now'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* WEEKLY CLASS SCHEDULE & LADIES-ONLY HOURS */}
      <section id="schedule" className="border-b border-white/[0.08] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wider text-yellow-400">
                Weekly Timetable
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Coach-Led Group Sessions
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Filter by training day or discipline and reserve your platform spot directly.
              </p>
            </div>

            {bookingNotice && (
              <div className="rounded-lg border border-yellow-400/35 bg-yellow-400/10 px-4 py-2 text-xs font-medium text-yellow-200">
                {bookingNotice}
              </div>
            )}
          </div>

          {/* Official Summer Timings + Only Female Weekly Fitness Classes */}
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="specular-card rounded-2xl border border-white/[0.08] p-6 lg:col-span-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-yellow-400">
                  Official Summer Timings
                </p>
                <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
                  Daily Floor &amp; Ladies-Only Hours
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Dedicated separate window for ladies alongside morning and evening co-training.
                </p>

                <dl className="mt-5 divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
                  <div className="flex items-center justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-zinc-200">Morning Co Timing</dt>
                    <dd className="font-mono font-semibold text-white tabular-nums">
                      06:00 AM – 10:00 AM
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-red-400">Ladies Only Timing</dt>
                    <dd className="font-mono font-semibold text-yellow-400 tabular-nums">
                      10:00 AM – 04:30 PM
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-zinc-200">Evening Co Timing</dt>
                    <dd className="font-mono font-semibold text-white tabular-nums">
                      05:00 PM – 12:00 AM
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3.5 text-sm">
                    <dt className="font-medium text-zinc-400">Weekly Closed Day</dt>
                    <dd className="font-mono font-semibold text-red-400">Friday Off</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                <span>Fully Air-Conditioned Throughout</span>
                <span className="font-mono text-zinc-300 tabular-nums">
                  0312-8330203 · 0319-7663203
                </span>
              </div>
            </div>

            <div className="specular-card rounded-2xl border border-white/[0.08] p-6 lg:col-span-7">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-red-400">
                    Only Female · Included Free in Package
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">
                    Weekly Female Fitness Classes
                  </h3>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-black/50 px-3.5 py-2 text-xs">
                  <p className="font-mono text-yellow-400 tabular-nums">
                    1st Class: 11:30 AM – 12:00 PM
                  </p>
                  <p className="font-mono text-zinc-300 tabular-nums">
                    2nd Class: 03:00 PM – 03:30 PM
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {femaleWeeklyClasses.map((item) => (
                  <div
                    key={item.day}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${
                      item.status === 'Off'
                        ? 'border-white/[0.06] bg-black/40 text-zinc-500'
                        : 'border-white/[0.09] bg-black/55 text-zinc-200'
                    }`}
                  >
                    <span className="font-semibold text-white">{item.day}</span>
                    <span
                      className={
                        item.status === 'Off'
                          ? 'font-mono text-zinc-500'
                          : 'text-yellow-400 font-medium text-right'
                      }
                    >
                      {item.workout}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Prominent Filter Controls */}
          <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <SlidersHorizontal className="h-3.5 w-3.5 text-red-400" />
                <span>Filter by Training Day</span>
              </p>
              <div className="filter-bar" role="group" aria-label="Filter classes by day">
                {DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    aria-pressed={selectedDay === day}
                    className={`filter-btn ${
                      selectedDay === day ? 'filter-btn-active-red' : ''
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <SlidersHorizontal className="h-3.5 w-3.5 text-yellow-400" />
                <span>Filter by Discipline</span>
              </p>
              <div className="filter-bar" role="group" aria-label="Filter classes by discipline">
                {DISCIPLINES.map((disc) => (
                  <button
                    key={disc}
                    type="button"
                    onClick={() => setSelectedDiscipline(disc)}
                    aria-pressed={selectedDiscipline === disc}
                    className={`filter-btn ${
                      selectedDiscipline === disc ? 'filter-btn-active-light' : ''
                    }`}
                  >
                    {disc}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Schedule Table */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-black/55 text-xs font-medium text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Day &amp; Time</th>
                    <th className="px-5 py-3.5">Session</th>
                    <th className="px-5 py-3.5">Coach &amp; Zone</th>
                    <th className="px-5 py-3.5">Intensity</th>
                    <th className="px-5 py-3.5 text-right">Spots</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.07]">
                  {filteredClasses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-sm text-zinc-400">
                        {classes.length === 0
                          ? 'No group sessions have been published to the live timetable yet.'
                          : selectedDay === 'Fri'
                            ? 'Friday is an Official Off Day at FitBase Fitness Center (no classes scheduled).'
                            : 'No sessions match the selected day and discipline filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredClasses.map((cls) => {
                      const spotsLeft = Math.max(0, cls.capacity - cls.bookedMemberIds.length);
                      const isBooked = currentUser
                        ? cls.bookedMemberIds.includes(currentUser.id)
                        : false;

                      return (
                        <tr key={cls.id} className="transition-colors hover:bg-white/[0.03]">
                          <td className="px-5 py-4 font-mono text-xs text-zinc-300 tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-white">{cls.dayOfWeek}</span>
                            <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                            <span>{cls.startTime}</span>
                            <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                            <span>{cls.durationMin}m</span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-semibold text-white">{cls.title}</p>
                            <p className="text-xs text-zinc-400">
                              <span>{cls.discipline}</span>
                              {cls.audience && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                                  <span
                                    className={
                                      cls.audience === 'Female Only'
                                        ? 'text-yellow-400 font-medium'
                                        : 'text-zinc-300'
                                    }
                                  >
                                    {cls.audience}
                                  </span>
                                </>
                              )}
                              {cls.slotLabel && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                                  <span>{cls.slotLabel}</span>
                                </>
                              )}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-zinc-200">{cls.trainerName}</p>
                            <p className="text-xs text-zinc-500">{cls.zone}</p>
                          </td>
                          <td className="px-5 py-4 text-xs text-zinc-300">{cls.intensity}</td>
                          <td className="px-5 py-4 text-right font-mono text-xs tabular-nums text-zinc-300 whitespace-nowrap">
                            {spotsLeft} / {cls.capacity} open
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              disabled={bookingBusyId === cls.id || (!isBooked && spotsLeft === 0)}
                              onClick={() => handleToggleBooking(cls.id)}
                              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                isBooked
                                  ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                  : spotsLeft === 0
                                    ? 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                                    : 'bg-yellow-400 text-zinc-950 hover:bg-yellow-300'
                              }`}
                            >
                              {bookingBusyId === cls.id
                                ? 'Updating...'
                                : isBooked
                                  ? 'Booked · Cancel'
                                  : spotsLeft === 0
                                    ? 'Class Full'
                                    : 'Reserve Spot'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* MEMBERSHIP PACKAGES WITH PROMINENT JOIN NOW BUTTONS */}
      <section id="memberships" className="section-tech-band border-b border-white/[0.08] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-red-400">
                Membership Packages
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Official Fee Structure — All Facilities Included
              </h2>
              <p className="mt-3 text-base text-zinc-300">
                Every plan includes full floor access, air conditioning, executive changing rooms,
                biometric gate access, and free female-only daily group classes.
              </p>
            </div>
            <p className="font-mono text-xs text-yellow-400">
              Select a plan below to join directly
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {membershipPlans.map((plan) => (
              <div
                key={plan.tier}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 ${
                  plan.featured
                    ? 'specular-card-featured border-yellow-400/60 hover:border-yellow-300'
                    : plan.crimsonAccent
                      ? 'specular-card border-[#E11D2E]/45 hover:border-red-400/75'
                      : 'specular-card border-white/[0.09] hover:border-white/[0.25]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-2xl font-bold text-white leading-tight">
                      {plan.tier}
                    </h3>
                    {plan.highlight && (
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                          plan.featured ? 'text-yellow-400' : 'text-red-400'
                        }`}
                      >
                        {plan.highlight}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{plan.audience}</p>

                  <div className="mt-5 flex flex-wrap items-baseline gap-1.5">
                    <span className="font-mono text-2xl font-bold text-white tabular-nums">
                      {formatPkr(plan.price)}
                    </span>
                    <span className="text-xs text-zinc-400">{plan.billingLabel}</span>
                  </div>

                  <div className="my-5 h-px bg-white/[0.08]" />

                  <ul className="space-y-2.5 text-xs text-zinc-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            plan.featured ? 'text-yellow-400' : 'text-[#E11D2E]'
                          }`}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleJoinAction(plan.tier)}
                  className={`mt-7 min-h-[44px] w-full rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                    plan.featured
                      ? 'join-cta-gold'
                      : 'join-cta-btn'
                  }`}
                >
                  <span>{currentUser ? 'Manage Plan' : 'Join Now'}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            ))}
          </div>

          {/* Accepted Payment Channels Strip */}
          <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-white/[0.09] bg-[#0C0D12] px-4 py-4 text-xs text-zinc-400 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-2 text-zinc-100 font-semibold">
              <ShieldCheck className="h-4 w-4 shrink-0 text-yellow-400" />
              <span>Accepted Payment Verification Channels</span>
            </div>
            <div className="flex flex-col gap-1.5 font-mono text-zinc-300 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
              <span>JazzCash · 0312-8330203</span>
              <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">/</span>
              <span>EasyPaisa · 0319-7663203</span>
              <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">/</span>
              <span className="break-all sm:break-normal">
                Meezan IBAN · PK36MEZN0002140104829103
              </span>
              <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">/</span>
              <span>Front Desk Cash</span>
            </div>
          </div>
        </div>
      </section>

      {/* COACHING STAFF */}
      <section id="coaching" className="border-b border-white/[0.08] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-yellow-400">Coaching Staff</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Specialists Accountable to Your Progress
            </h2>
            <p className="mt-3 text-base text-zinc-400">
              Every coach is evaluated monthly on member retention, class completion, and verified
              athlete feedback.
            </p>
          </div>

          {trainers.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-white/[0.08] bg-[#0C0D12] p-8 text-center text-sm text-zinc-400">
              Certified FitBase coaching profiles will appear here once added by management in the
              Admin Portal.
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {trainers.map((trainer) => {
                const portrait = getTrainerPortrait(trainer.portraitKey, trainer.portraitUrl);
                const initials = trainer.name
                  .split(' ')
                  .filter(Boolean)
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 3);

                return (
                  <article
                    key={trainer.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0D12] transition-colors hover:border-yellow-400/35"
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-zinc-900">
                      {portrait ? (
                        <>
                          <SafeGymImage
                            src={portrait}
                            alt={`${trainer.name} — ${trainer.specialty}`}
                            fallbackLabel={initials}
                            fallbackSublabel={trainer.specialty}
                            className="h-full w-full object-cover gym-media-filter"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0D12]/70 via-transparent to-transparent" />
                        </>
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-[#180A0C] to-zinc-950 p-6 text-center">
                          <span className="font-display text-5xl font-bold tracking-wider text-[#E11D2E]">
                            {initials}
                          </span>
                          <span className="mt-2 text-xs text-zinc-400">
                            {trainer.certifications}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">
                          {trainer.name}
                        </h3>
                        <p className="text-xs font-medium text-red-400">{trainer.specialty}</p>
                        <p className="mt-3 text-xs leading-relaxed text-zinc-400">{trainer.bio}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 font-mono text-xs text-zinc-400 tabular-nums">
                        <span>{trainer.experienceYears} yrs exp</span>
                        <span className="text-yellow-400 font-semibold">
                          {trainer.rating.toFixed(1)} / 5.0
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* LOCATION & AI CONCIERGE */}
      <section id="concierge" className="border-b border-white/[0.08] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <div>
                <p className="text-xs font-semibold tracking-wider text-red-400">
                  Location &amp; AI Concierge
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Visit the Floor or Ask FitBase AI
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  Get instant answers on membership packages, Summer Co-Ed &amp; Ladies-Only
                  schedules, free female group classes, payment verification, and biometric
                  fingerprint check-in policies.
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0C0D12] p-6 text-sm text-zinc-300">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400" />
                  <span>Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad</span>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>
                    Morning Co 6 AM–10 AM · Ladies Only 10 AM–4:30 PM · Evening Co 5 PM–12 AM (Friday
                    Off)
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400" />
                  <span className="font-mono tabular-nums">0312-8330203 · 0319-7663203</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="https://wa.me/923128330203?text=Assalam-o-Alaikum%20FitBase%20Fitness%20Center%2C%20I%20would%20like%20details%20about%20membership%20packages%20and%20timings."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>WhatsApp Desk</span>
                </a>
                <a
                  href="https://www.instagram.com/fitbasefitnesscenter?igsh=MW03ZmU3Y204Z2hkaQ%3D%3D&utm_source=qr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-yellow-400/50 hover:text-yellow-300 whitespace-nowrap shrink-0"
                >
                  <Instagram className="h-4 w-4 shrink-0 text-red-400" />
                  <span>@fitbasefitnesscenter</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <FitBaseChatPanel
                messages={chat.messages}
                input={chat.input}
                onChangeInput={chat.setInput}
                busy={chat.busy}
                error={chat.error}
                onSend={chat.sendMessage}
                onReset={chat.resetChat}
              />
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CONVERSION BAND */}
      <section className="hero-atmosphere border-b border-white/[0.08] py-16 lg:py-20">
        <div
          aria-hidden="true"
          className="luxury-grid pointer-events-none absolute inset-0 opacity-35"
        />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="flex justify-center">
            <FitBaseLogo size="lg" glow />
          </div>
          <h2 className="mt-6 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Ready to Train at <span className="text-yellow-400">Fit</span>
            <span className="text-[#E11D2E]">Base</span>?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-zinc-300">
            Create your member account in under a minute, pick your training package, and step
            directly into your digital gym portal.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => handleJoinAction()}
              className="join-cta-btn min-h-[52px] px-8 py-3 text-base"
            >
              <span>{currentUser ? 'Open My Portal' : 'Join Now'}</span>
              <ArrowRight className="h-4.5 w-4.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onOpenPortal('member')}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-white/[0.18] bg-white/[0.04] px-7 py-3 text-sm font-semibold text-zinc-100 transition-colors hover:border-yellow-400/60 hover:text-yellow-300 whitespace-nowrap shrink-0"
            >
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>{currentUser ? 'Go to Dashboard' : 'Member Sign In'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-[#050507] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3.5">
              <FitBaseLogo size="sm" glow />
              <div className="space-y-1">
                <p className="font-display text-xl font-bold tracking-wider leading-none">
                  <span className="text-yellow-400">FIT</span>
                  <span className="text-[#E11D2E]">BASE</span>
                </p>
                <BrandRoleCredits variant="footer" className="pt-0.5" />
                <p className="text-xs text-zinc-500">
                  Near Marhaba Mart, Green Avenue, East Canal Road, Faisalabad · www.fitbasegym.pk
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
              <a href="#technology" className="hover:text-yellow-400">
                Smart Tech
              </a>
              <a href="#facility" className="hover:text-yellow-400">
                Facility
              </a>
              <a href="#schedule" className="hover:text-yellow-400">
                Schedule
              </a>
              <a href="#memberships" className="hover:text-yellow-400">
                Packages
              </a>
              <button
                type="button"
                onClick={() => onOpenPortal('member')}
                className="font-semibold text-red-400 hover:text-red-300"
              >
                Member Portal
              </button>
              <button
                type="button"
                onClick={() => onOpenPortal('reception')}
                className="font-semibold text-yellow-400 hover:text-yellow-300"
              >
                Reception Portal
              </button>
              <button
                type="button"
                onClick={() => onOpenPortal('admin')}
                className="font-semibold text-zinc-200 hover:text-white"
              >
                Admin Portal
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-zinc-500">
            <span>© 2026 FitBase Fitness Center</span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span>
                Gym Owner: <strong className="font-semibold text-yellow-400">TAMHEED</strong>
              </span>
              <span aria-hidden="true">·</span>
              <a
                href="https://muhammadshaffanmasud.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 underline decoration-zinc-700 underline-offset-2 hover:text-red-400"
              >
                Built by AI Specialist SHAFFAN
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Facility Photo Lightbox */}
      {lightboxIndex !== null && allShowcasePhotos[lightboxIndex] && (
        lightboxWinState === 'minimized' ? (
          <MinimizedDock
            title={allShowcasePhotos[lightboxIndex].title}
            subtitle={`${allShowcasePhotos[lightboxIndex].zone} · Photo ${lightboxIndex + 1} / ${allShowcasePhotos.length}`}
            accentClass="bg-yellow-400"
            onRestore={() => setLightboxWinState('normal')}
            onMaximize={() => setLightboxWinState('maximized')}
            onClose={() => {
              setLightboxIndex(null);
              setLightboxWinState('normal');
            }}
          />
        ) : (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={allShowcasePhotos[lightboxIndex].title}
            className={`fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-sm ${
              lightboxWinState === 'maximized' ? 'p-0' : 'p-2 sm:p-4'
            }`}
            onClick={() => {
              setLightboxIndex(null);
              setLightboxWinState('normal');
            }}
          >
            <div
              className={`relative flex flex-col overflow-hidden border border-white/[0.12] bg-[#0C0D12] ${
                lightboxWinState === 'maximized'
                  ? 'h-[100dvh] w-full rounded-none'
                  : 'max-h-[92dvh] w-full max-w-4xl rounded-2xl'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] text-yellow-400 truncate">
                    {allShowcasePhotos[lightboxIndex].zone} · {lightboxIndex + 1} /{' '}
                    {allShowcasePhotos.length}
                  </p>
                  <h4 className="font-display text-lg font-bold text-white truncate sm:text-xl">
                    {allShowcasePhotos[lightboxIndex].title}
                  </h4>
                </div>
                <WindowControls
                  compact
                  label="Photo viewer"
                  isMaximized={lightboxWinState === 'maximized'}
                  onMinimize={() => setLightboxWinState('minimized')}
                  onMaximize={() =>
                    setLightboxWinState((s) => (s === 'maximized' ? 'normal' : 'maximized'))
                  }
                  onClose={() => {
                    setLightboxIndex(null);
                    setLightboxWinState('normal');
                  }}
                />
              </div>

              <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#060609]">
                <SafeGymImage
                  key={allShowcasePhotos[lightboxIndex].id}
                  src={allShowcasePhotos[lightboxIndex].src}
                  alt={allShowcasePhotos[lightboxIndex].title}
                  fallbackLabel={allShowcasePhotos[lightboxIndex].title}
                  fallbackSublabel={allShowcasePhotos[lightboxIndex].zone}
                  className={`w-auto object-contain gym-media-filter ${
                    lightboxWinState === 'maximized' ? 'max-h-[82dvh]' : 'max-h-[65dvh]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + allShowcasePhotos.length) % allShowcasePhotos.length
                    )
                  }
                  aria-label="Previous facility photo"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-xl border border-white/20 bg-zinc-950/85 p-2.5 text-zinc-100 hover:border-yellow-400 hover:text-yellow-400 sm:left-3"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % allShowcasePhotos.length)}
                  aria-label="Next facility photo"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl border border-white/20 bg-zinc-950/85 p-2.5 text-zinc-100 hover:border-yellow-400 hover:text-yellow-400 sm:right-3"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <div className="border-t border-white/[0.08] px-4 py-3 text-xs text-zinc-300 sm:px-5">
                {allShowcasePhotos[lightboxIndex].caption}
              </div>
            </div>
          </div>
        )
      )}
    </main>
  );
}
