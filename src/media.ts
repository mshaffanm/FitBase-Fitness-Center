import type { TrainerRecord } from './types';

const trainerPortrait1 = '/src/assets/images/trainer_portrait_1_1794677959220.jpg';
const trainerPortrait2 = '/src/assets/images/trainer_portrait_2_1794677959073.jpg';

export const BRAND_LOGO_SRC = '/assets/aistudio/Fit__Base_Gym_9b609dc5_9b609dc5.jfif';

// Authentic FitBase Fitness Center photography (Faisalabad — Green Avenue)
export const FACILITY_PHOTOS = {
  mainStrengthFloor: '/assets/aistudio/IMG_3427_f7d5319d.jpg',
  haloCenterpiece: '/assets/aistudio/IMG_3432_f594860b.jpg',
  freeWeightSmith: '/assets/aistudio/IMG_3431_b6d229f0.jpg',
  dumbbellBenchAlt: '/assets/aistudio/IMG_3430_3202da71.jpg',
  cardioBoxingZone: '/assets/aistudio/IMG_3425_88925a2a.jpg',
  functionalStudio: '/assets/aistudio/IMG_3426_911f3517.jpg',
  vipLoungeShield: '/assets/aistudio/IMG_3428_6282f0be.jpg',
  lockersHighPulley: '/assets/aistudio/IMG_3429_ff205b84.jpg',
  // Named aliases kept for backwards compatibility across views
  goldEmblemFloor: '/assets/aistudio/IMG_3427_f7d5319d.jpg',
  mainAisle: '/assets/aistudio/IMG_3432_f594860b.jpg',
  plateRackBay: '/assets/aistudio/IMG_3431_b6d229f0.jpg',
  cardioDeck: '/assets/aistudio/IMG_3425_88925a2a.jpg',
  boxingTurf: '/assets/aistudio/IMG_3426_911f3517.jpg',
  loungeShowcase: '/assets/aistudio/IMG_3428_6282f0be.jpg',
} as const;

export const FACILITY_EXTERIOR_PHOTO = FACILITY_PHOTOS.vipLoungeShield;
export const FACILITY_INTERIOR_TURF_PHOTO = FACILITY_PHOTOS.functionalStudio;

export interface FacilityGalleryItem {
  id: string;
  src: string;
  title: string;
  zone: string;
  category: 'Free Weights' | 'Machines & Cables' | 'Cardio & Boxing' | 'Amenities';
  caption: string;
  objectPosition?: string;
}

export const FACILITY_GALLERY: FacilityGalleryItem[] = [
  {
    id: 'gal-free-weight-smith',
    src: FACILITY_PHOTOS.dumbbellBenchAlt,
    title: 'Dumbbell Wall & Smith Bay',
    zone: 'Free Weight Zone',
    category: 'Free Weights',
    caption: 'Tiered rubberized dumbbell pairs, adjustable benches, and guided Smith rack framed by curved amber cove lighting.',
    objectPosition: '50% 56%',
  },
  {
    id: 'gal-strength-hall',
    src: FACILITY_PHOTOS.mainStrengthFloor,
    title: 'Built to Fit Strength Hall',
    zone: 'Main Floor · Machines',
    category: 'Machines & Cables',
    caption: 'Branded FitBase pillars, multi-station cables, and incline presses beneath concentric illuminated ceiling rings.',
    objectPosition: '50% 56%',
  },
  {
    id: 'gal-cardio-boxing',
    src: FACILITY_PHOTOS.cardioBoxingZone,
    title: 'Cardio Deck & Iron Fist Bag',
    zone: 'Cardio & Boxing Zone',
    category: 'Cardio & Boxing',
    caption: 'Commercial Life Fitness treadmills, stair climber, ellipticals, and heavy punching bag along the crimson floor runner.',
    objectPosition: '50% 52%',
  },
  {
    id: 'gal-functional-studio',
    src: FACILITY_PHOTOS.functionalStudio,
    title: 'FIT BASE Functional Studio',
    zone: 'Entrance & Mobility',
    category: 'Cardio & Boxing',
    caption: 'Signature backlit FIT BASE GYM wall beside the glass reception door, equipped with kettlebells, steps, balls, and boxing gloves.',
    objectPosition: '50% 54%',
  },
  {
    id: 'gal-vip-lounge',
    src: FACILITY_PHOTOS.vipLoungeShield,
    title: 'Member Lounge & Gold Shield',
    zone: 'Lounge & Recovery',
    category: 'Amenities',
    caption: 'Leather recovery seating beneath the sculpted 3D gold FitBase emblem overlooking the plate-loaded machine wing.',
    objectPosition: '50% 34%',
  },
  {
    id: 'gal-lockers-pulley',
    src: FACILITY_PHOTOS.lockersHighPulley,
    title: 'High Pulley & Locker Suite',
    zone: 'Amenities & Cables',
    category: 'Amenities',
    caption: 'Dual lat pulldown and high/low pulley station directly beside dark marble-finish lockers and chilled water access.',
    objectPosition: '50% 58%',
  },
];

export const MEDIA = {
  heroGym: FACILITY_PHOTOS.mainStrengthFloor,
  strengthIron: FACILITY_PHOTOS.haloCenterpiece,
  plateRackBay: FACILITY_PHOTOS.freeWeightSmith,
  conditioningTurf: FACILITY_PHOTOS.cardioBoxingZone,
  boxingTurf: FACILITY_PHOTOS.functionalStudio,
  facilityExterior: FACILITY_PHOTOS.vipLoungeShield,
  coachBilal: trainerPortrait1,
  coachAyesha: trainerPortrait2,
};

export function getTrainerPortrait(
  key: TrainerRecord['portraitKey'],
  portraitUrl?: string | null
): string | null {
  if (portraitUrl && portraitUrl.trim()) return portraitUrl.trim();
  if (key === 'coach_bilal') return trainerPortrait1;
  if (key === 'coach_ayesha') return trainerPortrait2;
  return null;
}
