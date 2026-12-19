import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AdvertisementStatus,
  BillingInterval,
  CmsCategoryType,
  CmsContentType,
  CmsOptionType,
  LeadStatus,
  ListingStatus,
  NotificationType,
  PaymentStatus,
  Prisma,
  PrismaClient,
  RoleSlug,
  SubscriptionStatus,
  UserStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';
import {
  SEED_CMS_CATEGORIES,
  SEED_CMS_CONTENT,
  SEED_CMS_OPTIONS,
  SEED_COUNTRIES,
  SEED_CURRENCIES,
  SEED_FAQS,
  SEED_LANGUAGES,
  SEED_MESSAGE_TEMPLATES,
  SEED_PROPERTIES,
  SEED_SEO_METAS,
  SEED_VIDEO_CATEGORIES,
  SEED_VIDEOS,
} from './seed-data';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required to seed');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number, hourUtc = 18) => {
  const date = new Date(Date.now() + days * DAY_MS);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
};

interface EnsureUserInput {
  email: string;
  firstName: string;
  lastName: string;
  currentRole: RoleSlug;
  roles: RoleSlug[];
  passwordHash: string;
  phone?: string;
  countryCode?: string;
  avatarUrl?: string;
  profession?: string;
  bio?: string;
  coverImageUrl?: string;
  otherPictures?: Prisma.InputJsonValue;
  profileVideos?: Prisma.InputJsonValue;
  licenseNumber?: string;
  isRegisteredAgent?: boolean;
  adminRoleId?: string;
  status?: UserStatus;
  onboardingComplete?: boolean;
  verified?: boolean;
  presentCity?: string;
  presentProvince?: string;
  presentStreet?: string;
  presentPostalCode?: string;
  countryId?: string;
  genderId?: string;
  religionId?: string;
}

const ensureUser = async ({
  email,
  firstName,
  lastName,
  currentRole,
  roles,
  passwordHash,
  phone,
  countryCode = '+1',
  avatarUrl,
  profession = 'Real estate professional',
  bio,
  coverImageUrl,
  otherPictures,
  profileVideos,
  licenseNumber,
  isRegisteredAgent = false,
  adminRoleId,
  status = UserStatus.ACTIVE,
  onboardingComplete = true,
  verified = true,
  presentCity = 'Honolulu',
  presentProvince = 'HI',
  presentStreet = '1001 Bishop Street',
  presentPostalCode = '96813',
  countryId,
  genderId,
  religionId,
}: EnsureUserInput) => {
  const addressFields = {
    countryCode,
    nationalityId: countryId,
    presentCountryId: countryId,
    presentStreet,
    presentCity,
    presentProvince,
    presentPostalCode,
    sameAsPresent: true,
    permanentCountryId: countryId,
    permanentStreet: presentStreet,
    permanentCity: presentCity,
    permanentProvince: presentProvince,
    permanentPostalCode: presentPostalCode,
    genderId,
    religionId,
  };
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      firstName,
      lastName,
      currentRole,
      passwordHash,
      onboardingComplete,
      emailVerifiedAt: verified ? new Date() : null,
      phone,
      avatarUrl,
      profession,
      bio,
      coverImageUrl,
      otherPictures,
      profileVideos,
      licenseNumber,
      isRegisteredAgent,
      adminRoleId,
      status,
      deletedAt: null,
      ...addressFields,
    },
    create: {
      email,
      firstName,
      lastName,
      currentRole,
      passwordHash,
      onboardingComplete,
      emailVerifiedAt: verified ? new Date() : null,
      phone,
      avatarUrl,
      profession,
      bio,
      coverImageUrl,
      otherPictures,
      profileVideos,
      licenseNumber,
      isRegisteredAgent,
      adminRoleId,
      status,
      ...addressFields,
    },
  });
  for (const role of roles) {
    await prisma.userRole.upsert({
      where: { userId_role: { userId: user.id, role } },
      update: {},
      create: { userId: user.id, role },
    });
  }
  return user;
};

const main = async () => {
  const reviewerPasswordHash = await hash('Reviewer123!', 12);

  // 1. Reference data (Countries, Currencies, Languages, CMS Options) seeded first so Users/Videos can link to them
  const countryByAlpha2 = new Map<string, string>();
  for (const country of SEED_COUNTRIES) {
    const saved = await prisma.country.upsert({
      where: { alpha2Code: country.alpha2Code },
      update: { ...country, active: true, deletedAt: null },
      create: { ...country, active: true },
    });
    countryByAlpha2.set(country.alpha2Code, saved.id);
  }
  const usCountryId = countryByAlpha2.get('US')!;

  for (const currency of SEED_CURRENCIES) {
    await prisma.currency.upsert({
      where: { code: currency.code },
      update: {
        name: currency.name,
        exchangeRate: currency.exchangeRate,
        active: true,
        deletedAt: null,
      },
      create: { ...currency, active: true },
    });
  }

  for (const language of SEED_LANGUAGES) {
    await prisma.language.upsert({
      where: { code: language.code },
      update: { name: language.name, active: true, deletedAt: null },
      create: { ...language, active: true },
    });
  }

  const cmsOptionIds = new Map<string, string>();
  for (const [type, value] of SEED_CMS_OPTIONS) {
    const normalizedValue = value.toLocaleLowerCase('en-US');
    const saved = await prisma.cmsOption.upsert({
      where: { type_normalizedValue: { type, normalizedValue } },
      update: { value, active: true, deletedAt: null },
      create: { type, value, normalizedValue, active: true },
    });
    cmsOptionIds.set(`${type}:${normalizedValue}`, saved.id);
  }
  const optionId = (type: CmsOptionType, value: string) =>
    cmsOptionIds.get(`${type}:${value.toLocaleLowerCase('en-US')}`)!;

  // 2. Admin Roles & Permissions
  const administratorRole = await prisma.adminRole.upsert({
    where: { normalizedName: 'administrator' },
    update: { roleName: 'Administrator', active: true, deletedAt: null },
    create: {
      id: 'reviewer-admin-role',
      roleName: 'Administrator',
      normalizedName: 'administrator',
      active: true,
    },
  });
  const cmsManagerRole = await prisma.adminRole.upsert({
    where: { normalizedName: 'cms manager' },
    update: { roleName: 'CMS Manager', active: true, deletedAt: null },
    create: {
      id: 'reviewer-cms-manager-role',
      roleName: 'CMS Manager',
      normalizedName: 'cms manager',
      active: true,
    },
  });
  const opsReviewerRole = await prisma.adminRole.upsert({
    where: { normalizedName: 'operations reviewer' },
    update: { roleName: 'Operations Reviewer', active: true, deletedAt: null },
    create: {
      id: 'seed-ops-reviewer-role',
      roleName: 'Operations Reviewer',
      normalizedName: 'operations reviewer',
      active: true,
    },
  });
  const listingModeratorRole = await prisma.adminRole.upsert({
    where: { normalizedName: 'listing moderator' },
    update: { roleName: 'Listing Moderator', active: true, deletedAt: null },
    create: {
      id: 'seed-listing-moderator-role',
      roleName: 'Listing Moderator',
      normalizedName: 'listing moderator',
      active: true,
    },
  });

  const adminPermissionNodeKeys = [
    'dashboard',
    'user-management',
    'users',
    'registrations',
    'agent-advertiser',
    'roles',
    'property-management',
    'properties',
    'content-management',
    'videos',
    'video-categories',
    'events',
    'news',
    'portfolios',
    'tutorials',
    'faqs',
    'panel-questions',
    'site-content',
    'features',
    'trusted-brands',
    'partners',
    'release-notes',
    'social-links',
    'billing',
    'packages',
    'plans',
    'subscriptions',
    'payments',
    'payment-gateways',
    'advertising',
    'advertisements',
    'ad-placements',
    'ad-settings',
    'configuration',
    'reference-data',
    'frontend-menu',
    'seo-metas',
    'message-templates',
    'feedback',
    'subscribers',
  ];

  const cmsNodeKeys = new Set([
    'dashboard',
    'content-management',
    'videos',
    'video-categories',
    'events',
    'news',
    'portfolios',
    'tutorials',
    'faqs',
    'panel-questions',
    'site-content',
    'features',
    'trusted-brands',
    'partners',
    'release-notes',
    'social-links',
    'configuration',
    'reference-data',
    'frontend-menu',
    'seo-metas',
    'message-templates',
    'feedback',
    'subscribers',
  ]);
  const opsNodeKeys = new Set([
    'dashboard',
    'user-management',
    'users',
    'registrations',
    'agent-advertiser',
    'billing',
    'subscriptions',
    'payments',
    'advertising',
    'advertisements',
  ]);
  const moderatorNodeKeys = new Set([
    'dashboard',
    'property-management',
    'properties',
    'content-management',
    'videos',
    'advertising',
    'advertisements',
  ]);

  await prisma.adminRolePermission.deleteMany({
    where: {
      roleId: {
        in: [
          administratorRole.id,
          cmsManagerRole.id,
          opsReviewerRole.id,
          listingModeratorRole.id,
        ],
      },
    },
  });
  await prisma.adminRolePermission.createMany({
    data: [
      ...adminPermissionNodeKeys.map((nodeKey) => ({
        roleId: administratorRole.id,
        nodeKey,
        canView: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
      })),
      ...adminPermissionNodeKeys
        .filter((nodeKey) => cmsNodeKeys.has(nodeKey))
        .map((nodeKey) => ({
          roleId: cmsManagerRole.id,
          nodeKey,
          canView: true,
          canAdd: true,
          canEdit: true,
          canDelete: true,
        })),
      ...adminPermissionNodeKeys
        .filter((nodeKey) => opsNodeKeys.has(nodeKey))
        .map((nodeKey) => ({
          roleId: opsReviewerRole.id,
          nodeKey,
          canView: true,
          canAdd: false,
          canEdit: true,
          canDelete: false,
        })),
      ...adminPermissionNodeKeys
        .filter((nodeKey) => moderatorNodeKeys.has(nodeKey))
        .map((nodeKey) => ({
          roleId: listingModeratorRole.id,
          nodeKey,
          canView: true,
          canAdd: true,
          canEdit: true,
          canDelete: false,
        })),
    ],
  });

  // 3. Users across ALL roles (preserving all 6 canonical reviewer accounts + E2E invariants!)
  const genderNeutral = optionId(CmsOptionType.GENDER, 'Prefer not to say');
  const genderFemale = optionId(CmsOptionType.GENDER, 'Female');
  const genderMale = optionId(CmsOptionType.GENDER, 'Male');
  const religionNeutral = optionId(CmsOptionType.RELIGION, 'Prefer not to say');

  const admin = await ensureUser({
    email: 'admin.reviewer@heyhomex.local',
    firstName: 'Morgan',
    lastName: 'Admin',
    currentRole: RoleSlug.ADMIN,
    roles: [RoleSlug.ADMIN, RoleSlug.CMS_MANAGER],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0101',
    avatarUrl: '/images/avatars/morgan-admin.png',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    profession: 'Platform operations director',
    bio: 'Oversees HeyHomex marketplace governance, verified agent onboarding, and advertising compliance across Hawaii.',
    adminRoleId: administratorRole.id,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
  });

  await ensureUser({
    email: 'cms.client@heyhomex.local',
    firstName: 'Taylor',
    lastName: 'Content',
    currentRole: RoleSlug.CMS_MANAGER,
    roles: [RoleSlug.CMS_MANAGER],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0114',
    avatarUrl: '/images/avatars/taylor-content.jpg',
    coverImageUrl: '/images/covers/hawaii-coast-cover.jpg',
    profession: 'CMS content manager',
    bio: 'Curates Oahu market briefings, buyer guides, compliance reviews, and neighborhood video libraries.',
    adminRoleId: cmsManagerRole.id,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
  });

  await ensureUser({
    email: 'daniel.cms@heyhomex.local',
    firstName: 'Daniel',
    lastName: 'Sato',
    currentRole: RoleSlug.CMS_MANAGER,
    roles: [RoleSlug.CMS_MANAGER],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0119',
    avatarUrl: '/images/avatars/david-agent.jpg',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    profession: 'Editorial & SEO specialist',
    bio: 'Maintains regional event schedules, release notes, and Hawaii neighborhood SEO metadata.',
    adminRoleId: cmsManagerRole.id,
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
  });

  const citizen = await ensureUser({
    email: 'citizen.reviewer@heyhomex.local',
    firstName: 'Avery',
    lastName: 'Reed',
    currentRole: RoleSlug.KAMAINA,
    roles: [
      RoleSlug.KAMAINA,
      RoleSlug.MILITARY,
      RoleSlug.INVESTOR,
      RoleSlug.AGENT,
    ],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0142',
    avatarUrl: '/images/avatars/avery-reed.jpg',
    profession: 'HeyHomex residential advisor',
    bio: 'Avery helps island residents compare neighborhoods, understand the buying process, and choose homes that fit their everyday lifestyle. Every recommendation is grounded in practical local context and clear next steps.',
    coverImageUrl: '/images/covers/hawaii-coast-cover.jpg',
    otherPictures: [
      '/images/properties/ocean-view-modern-retreat.jpg',
      '/images/interiors/living-ocean.jpg',
      '/images/properties/quiet-kailua-family-home.jpg',
    ],
    profileVideos: [
      {
        id: 'avery-island-introduction',
        title: 'Meet Avery and explore island living',
        url: '/video/HomeVideo.mp4',
        thumbnail: '/images/videos/oahu-market-guide.jpg',
        duration: '0:22',
      },
    ],
    licenseNumber: 'HHX-RE-1024',
    isRegisteredAgent: true,
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
    presentCity: 'Honolulu',
    presentStreet: '4180 Black Point Road',
    presentPostalCode: '96816',
  });

  // NOTE: Leilani Park keeps avatarUrl '/images/agents/2.jpg', licenseNumber 'HI-MLS-2841',
  // isRegisteredAgent: false, and NO active subscription to satisfy app.e2e-spec.ts invariants.
  const mlsAgent = await ensureUser({
    email: 'leilani.agent@heyhomex.local',
    firstName: 'Leilani',
    lastName: 'Park',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0186',
    avatarUrl: '/images/agents/2.jpg',
    profession: 'MLS buyer representative',
    bio: 'Leilani specializes in clear, data-informed property searches for first-time buyers and relocating families across Windward and Metro Oahu.',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    otherPictures: [
      '/images/properties/quiet-kailua-family-home.jpg',
      '/images/interiors/kitchen-island.jpg',
      '/images/interiors/lanai-pool.jpg',
    ],
    profileVideos: [
      {
        id: 'leilani-kailua-guide',
        title: 'Kailua and Waikiki buyer walk-through with Leilani',
        url: '/video/HomePageVideo.mp4',
        thumbnail: '/images/videos/kailua-neighborhood.jpg',
        duration: '0:34',
      },
    ],
    licenseNumber: 'HI-MLS-2841',
    isRegisteredAgent: false,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Kailua',
    presentStreet: '624 Kuulei Road',
    presentPostalCode: '96734',
  });

  const homexAgent = await ensureUser({
    email: 'kai.agent@heyhomex.local',
    firstName: 'Kai',
    lastName: 'Morgan',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0197',
    avatarUrl: '/images/avatars/kai-morgan.png',
    profession: 'HeyHomex investment property advisor',
    bio: 'Kai works with local and remote investors to evaluate practical rental opportunities, HOA health, neighborhood demand, and long-term ownership goals across Oahu.',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    otherPictures: [
      '/images/properties/downtown-investment-condo.jpg',
      '/images/interiors/condo-balcony.jpg',
      '/images/properties/north-shore-island-home.jpg',
    ],
    profileVideos: [
      {
        id: 'kai-investor-brief',
        title: 'Honolulu condo yield checklist with Kai Morgan',
        url: '/video/HomePageVideo.mp4',
        thumbnail: '/images/videos/investor-condo-roi.jpg',
        duration: '0:28',
      },
    ],
    licenseNumber: 'HHX-RE-3118',
    isRegisteredAgent: true,
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
    presentCity: 'Honolulu',
    presentStreet: '888 Kapiolani Boulevard',
    presentPostalCode: '96813',
  });

  const noelaniAgent = await ensureUser({
    email: 'noelani.agent@heyhomex.local',
    firstName: 'Noelani',
    lastName: 'Kahananui',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0214',
    avatarUrl: '/images/avatars/noelani-agent.jpg',
    profession: 'HeyHomex Windward & Luxury specialist',
    bio: 'Born and raised on Windward Oahu, Noelani advises Kamaʻaina families and coastal estate buyers from Kaneohe Bay to Kahala.',
    coverImageUrl: '/images/covers/hawaii-coast-cover.jpg',
    otherPictures: [
      '/images/properties/kahala-luxury-estate.jpg',
      '/images/properties/kaneohe-bayview-home.jpg',
      '/images/interiors/spa-bathroom.jpg',
    ],
    profileVideos: [
      {
        id: 'noelani-windward-welcome',
        title: 'Touring Windward Oahu estates with Noelani',
        url: '/video/HomeVideo.mp4',
        thumbnail: '/images/properties/kaneohe-bayview-home.jpg',
        duration: '0:25',
      },
    ],
    licenseNumber: 'HHX-RE-4092',
    isRegisteredAgent: true,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Kaneohe',
    presentStreet: '45-618 Luluku Road',
    presentPostalCode: '96744',
  });

  const davidAgent = await ensureUser({
    email: 'david.agent@heyhomex.local',
    firstName: 'David',
    lastName: 'Nakamura',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0238',
    avatarUrl: '/images/avatars/david-agent.jpg',
    profession: 'MLS Military Relocation Specialist (MRP)',
    bio: 'Former Navy officer specializing in West Oahu VA loan transactions, Kapolei solar homes, and seamless PCS arrivals.',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    otherPictures: [
      '/images/properties/kapolei-modern-suburban.jpg',
      '/images/properties/pearl-city-townhome.jpg',
      '/images/interiors/kitchen-island.jpg',
    ],
    licenseNumber: 'HI-MLS-5190',
    isRegisteredAgent: false,
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
    presentCity: 'Kapolei',
    presentStreet: '91-1284 Keaunui Drive',
    presentPostalCode: '96707',
  });

  const hannahAgent = await ensureUser({
    email: 'hannah.agent@heyhomex.local',
    firstName: 'Hannah',
    lastName: 'Kaleo',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0251',
    avatarUrl: '/images/avatars/taylor-content.jpg',
    profession: 'MLS East Oahu & Manoa advisor',
    bio: 'Guides families and professionals through Manoa Valley, Hawaii Kai, and East Honolulu single-family listings and executive leases.',
    coverImageUrl: '/images/covers/hawaii-coast-cover.jpg',
    otherPictures: [
      '/images/properties/manoa-valley-modern.jpg',
      '/images/properties/hawaii-kai-marina-villa.jpg',
      '/images/interiors/primary-bedroom.jpg',
    ],
    licenseNumber: 'HI-MLS-6074',
    isRegisteredAgent: false,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Honolulu',
    presentStreet: '2918 East Manoa Road',
    presentPostalCode: '96822',
  });

  const maliaAgent = await ensureUser({
    email: 'malia.agent@heyhomex.local',
    firstName: 'Malia',
    lastName: 'Kealoha',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0264',
    avatarUrl: '/images/avatars/elena-investor.png',
    profession: 'HeyHomex Luxury & Neighbor Island broker',
    bio: 'Represents architectural oceanfront properties across Diamond Head, South Maui, and Oahu’s premier residential enclaves.',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    otherPictures: [
      '/images/properties/diamond-head-cliffside.jpg',
      '/images/properties/kihei-maui-ocean-condo.jpg',
      '/images/interiors/living-ocean.jpg',
    ],
    licenseNumber: 'HHX-RE-7215',
    isRegisteredAgent: true,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Kihei',
    presentStreet: '2481 South Kihei Road',
    presentPostalCode: '96753',
  });

  const advertiser = await ensureUser({
    email: 'advertiser.reviewer@heyhomex.local',
    firstName: 'Jordan',
    lastName: 'Blake',
    currentRole: RoleSlug.ADVERTISER,
    roles: [RoleSlug.ADVERTISER],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0310',
    avatarUrl: '/images/avatars/jordan-blake.png',
    coverImageUrl: '/images/covers/hawaii-coast-cover.jpg',
    profession: 'Regional mortgage marketing lead',
    bio: 'Manages island home-financing and buyer-education media campaigns on HeyHomex.',
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
    presentCity: 'Honolulu',
    presentStreet: '737 Bishop Street',
    presentPostalCode: '96813',
  });

  const sarahAdvertiser = await ensureUser({
    email: 'sarah.advertiser@heyhomex.local',
    firstName: 'Sarah',
    lastName: 'Akana',
    currentRole: RoleSlug.ADVERTISER,
    roles: [RoleSlug.ADVERTISER],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0344',
    avatarUrl: '/images/avatars/noelani-agent.jpg',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    profession: 'Clean energy & staging partner lead',
    bio: 'Promotes residential solar upgrades and coastal home staging partnerships for Oahu sellers and buyers.',
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Kapolei',
    presentStreet: '563 Farrington Highway',
    presentPostalCode: '96707',
  });

  const keoniKamaina = await ensureUser({
    email: 'keoni.kamaina@heyhomex.local',
    firstName: 'Keoni',
    lastName: 'Aloha',
    currentRole: RoleSlug.KAMAINA,
    roles: [RoleSlug.KAMAINA],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0412',
    avatarUrl: '/images/avatars/avery-reed.jpg',
    coverImageUrl: '/images/covers/hawaii-coast-cover.jpg',
    profession: 'Software engineer',
    bio: 'Looking for a quiet three-bedroom Windward Oahu home with mountain views and good school access.',
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
    presentCity: 'Kailua',
    presentStreet: '142 Oneawa Street',
    presentPostalCode: '96734',
  });

  const marcusMilitary = await ensureUser({
    email: 'marcus.military@heyhomex.local',
    firstName: 'Marcus',
    lastName: 'Thompson',
    currentRole: RoleSlug.MILITARY,
    roles: [RoleSlug.MILITARY],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0458',
    avatarUrl: '/images/avatars/marcus-military.png',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    profession: 'Active-duty military',
    bio: 'Relocating to Joint Base Pearl Harbor-Hickam; comparing solar-ready West Oahu homes within BAH budget.',
    countryId: usCountryId,
    genderId: genderMale,
    religionId: religionNeutral,
    presentCity: 'Pearl City',
    presentStreet: '850 Kamehameha Highway',
    presentPostalCode: '96782',
  });

  const elenaInvestor = await ensureUser({
    email: 'elena.investor@heyhomex.local',
    firstName: 'Elena',
    lastName: 'Rodriguez',
    currentRole: RoleSlug.INVESTOR,
    roles: [RoleSlug.INVESTOR],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0493',
    avatarUrl: '/images/avatars/elena-investor.png',
    coverImageUrl: '/images/covers/honolulu-skyline-cover.jpg',
    profession: 'Real estate investor',
    bio: 'Evaluating fee-simple Honolulu condominiums and long-term Oahu rental assets with resilient occupancy.',
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Honolulu',
    presentStreet: '1100 Ala Moana Boulevard',
    presentPostalCode: '96814',
  });

  await ensureUser({
    email: 'pending.buyer@heyhomex.local',
    firstName: 'Chloe',
    lastName: 'Morales',
    currentRole: RoleSlug.KAMAINA,
    roles: [RoleSlug.KAMAINA],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0520',
    avatarUrl: '/images/avatars/taylor-content.jpg',
    profession: 'Healthcare specialist',
    status: UserStatus.PENDING,
    onboardingComplete: false,
    verified: false,
    countryId: usCountryId,
    genderId: genderFemale,
    religionId: religionNeutral,
    presentCity: 'Mililani',
    presentStreet: '95-390 Kuahelani Avenue',
    presentPostalCode: '96789',
  });

  await ensureUser({
    email: 'suspended.account@heyhomex.local',
    firstName: 'Derek',
    lastName: 'Cho',
    currentRole: RoleSlug.INVESTOR,
    roles: [RoleSlug.INVESTOR],
    passwordHash: reviewerPasswordHash,
    phone: '+1 808 555 0577',
    avatarUrl: '/images/avatars/jordan-blake.png',
    profession: 'Real estate investor',
    status: UserStatus.SUSPENDED,
    onboardingComplete: true,
    verified: true,
    countryId: usCountryId,
    genderId: genderNeutral,
    religionId: religionNeutral,
    presentCity: 'Waikiki',
    presentStreet: '2222 Kalakaua Avenue',
    presentPostalCode: '96815',
  });

  const usersByEmail = new Map([
    [admin.email, admin],
    [citizen.email, citizen],
    [mlsAgent.email, mlsAgent],
    [homexAgent.email, homexAgent],
    [noelaniAgent.email, noelaniAgent],
    [davidAgent.email, davidAgent],
    [hannahAgent.email, hannahAgent],
    [maliaAgent.email, maliaAgent],
    [advertiser.email, advertiser],
    [sarahAdvertiser.email, sarahAdvertiser],
    [keoniKamaina.email, keoniKamaina],
    [marcusMilitary.email, marcusMilitary],
    [elenaInvestor.email, elenaInvestor],
  ]);

  // 4. Properties (16 distinct Hawaii listings, 64 verified exterior + interior photos!)
  const propertyBySlug = new Map<string, { id: string; slug: string; name: string }>();
  for (const [index, prop] of SEED_PROPERTIES.entries()) {
    const listingAgent = usersByEmail.get(prop.agentEmail) ?? citizen;
    const saved = await prisma.property.upsert({
      where: { slug: prop.slug },
      update: {
        name: prop.name,
        description: prop.description,
        address: prop.address,
        city: prop.city,
        state: prop.state,
        postalCode: prop.postalCode,
        price: prop.price,
        beds: prop.beds,
        baths: prop.baths,
        squareFeet: prop.squareFeet,
        category: prop.category,
        homeType: prop.homeType,
        listingType: prop.listingType,
        status: prop.status,
        latitude: prop.latitude,
        longitude: prop.longitude,
        featured: prop.featured,
        publishedAt:
          prop.status === ListingStatus.PUBLISHED
            ? daysFromNow(-(18 - index))
            : null,
        agentId: listingAgent.id,
      },
      create: {
        slug: prop.slug,
        name: prop.name,
        description: prop.description,
        address: prop.address,
        city: prop.city,
        state: prop.state,
        postalCode: prop.postalCode,
        price: prop.price,
        beds: prop.beds,
        baths: prop.baths,
        squareFeet: prop.squareFeet,
        category: prop.category,
        homeType: prop.homeType,
        listingType: prop.listingType,
        status: prop.status,
        latitude: prop.latitude,
        longitude: prop.longitude,
        featured: prop.featured,
        publishedAt:
          prop.status === ListingStatus.PUBLISHED
            ? daysFromNow(-(18 - index))
            : null,
        agentId: listingAgent.id,
      },
    });
    await prisma.propertyImage.deleteMany({ where: { propertyId: saved.id } });
    await prisma.propertyImage.createMany({
      data: prop.images.map((image, sortOrder) => ({
        propertyId: saved.id,
        url: image.url,
        altText: image.altText,
        sortOrder,
      })),
    });
    propertyBySlug.set(saved.slug, saved);
  }

  const firstProperty = propertyBySlug.get('ocean-view-modern-retreat')!;
  const kailuaProperty = propertyBySlug.get('quiet-kailua-family-home')!;
  const condoProperty = propertyBySlug.get('downtown-investment-condo')!;
  const kapoleiProperty = propertyBySlug.get('kapolei-solar-family-home')!;
  const kahalaProperty = propertyBySlug.get('kahala-resort-pool-estate')!;
  const waikikiProperty = propertyBySlug.get('waikiki-rental-opportunity')!;
  const kaneoheProperty = propertyBySlug.get('kaneohe-bayview-retreat')!;
  const pearlCityProperty = propertyBySlug.get('pearl-city-modern-townhome')!;

  // Favorite properties across multiple personas
  const favoritePropertyPairs: Array<[string, string]> = [
    [citizen.id, firstProperty.id],
    [citizen.id, kailuaProperty.id],
    [citizen.id, kahalaProperty.id],
    [citizen.id, kaneoheProperty.id],
    [keoniKamaina.id, kailuaProperty.id],
    [keoniKamaina.id, kaneoheProperty.id],
    [marcusMilitary.id, kapoleiProperty.id],
    [marcusMilitary.id, pearlCityProperty.id],
    [elenaInvestor.id, condoProperty.id],
    [elenaInvestor.id, waikikiProperty.id],
  ];
  for (const [userId, propertyId] of favoritePropertyPairs) {
    await prisma.favoriteProperty.upsert({
      where: { userId_propertyId: { userId, propertyId } },
      update: {},
      create: { userId, propertyId },
    });
  }

  // 5. Video Categories, Videos, Category Assignments, Tags & Favorites
  const videoCategoryBySlug = new Map<string, string>();
  for (const cat of SEED_VIDEO_CATEGORIES) {
    const saved = await prisma.videoCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        image: cat.image,
        active: true,
        deletedAt: null,
      },
      create: { ...cat, active: true },
    });
    videoCategoryBySlug.set(saved.slug, saved.id);
  }

  for (const video of SEED_VIDEOS) {
    await prisma.video.upsert({
      where: { id: video.id },
      update: {
        title: video.title,
        description: video.description,
        channelName: video.channelName,
        thumbnailUrl: video.thumbnailUrl,
        playbackUrl: video.playbackUrl,
        duration: video.duration,
        address: video.address,
        latitude: video.latitude,
        longitude: video.longitude,
        userTypes: video.userTypes,
        published: true,
        deletedAt: null,
      },
      create: {
        id: video.id,
        title: video.title,
        description: video.description,
        channelName: video.channelName,
        thumbnailUrl: video.thumbnailUrl,
        playbackUrl: video.playbackUrl,
        duration: video.duration,
        address: video.address,
        latitude: video.latitude,
        longitude: video.longitude,
        userTypes: video.userTypes,
        published: true,
      },
    });
    for (const catSlug of video.categorySlugs) {
      const categoryId = videoCategoryBySlug.get(catSlug);
      if (!categoryId) continue;
      await prisma.videoCategoryAssignment.upsert({
        where: { videoId_categoryId: { videoId: video.id, categoryId } },
        update: {},
        create: { videoId: video.id, categoryId },
      });
    }
    for (const tagValue of video.tagValues) {
      const tagId = optionId(CmsOptionType.TAG, tagValue);
      await prisma.videoTag.upsert({
        where: { videoId_tagId: { videoId: video.id, tagId } },
        update: {},
        create: { videoId: video.id, tagId },
      });
    }
  }

  const favoriteVideoPairs: Array<[string, string]> = [
    [citizen.id, 'video-market-guide'],
    [citizen.id, 'video-neighborhood-tour'],
    [citizen.id, 'video-north-shore-lifestyle'],
    [keoniKamaina.id, 'video-kaneohe-windward-tour'],
    [marcusMilitary.id, 'video-military-pcs-oahu'],
    [marcusMilitary.id, 'video-va-loan-hawaii'],
    [elenaInvestor.id, 'video-waikiki-condo-roi'],
  ];
  for (const [userId, videoId] of favoriteVideoPairs) {
    await prisma.favoriteVideo.upsert({
      where: { userId_videoId: { userId, videoId } },
      update: {},
      create: { userId, videoId },
    });
  }

  // 6. Subscription Plans (Monthly + Annual) & CMS Plans / Reviews
  const kamainaPlan = await prisma.subscriptionPlan.upsert({
    where: { slug: 'citizen-plus-monthly' },
    update: {
      availableRoles: [RoleSlug.KAMAINA],
      productType: 'recurring',
      durationDays: 30,
      deletedAt: null,
    },
    create: {
      name: 'Citizen Plus',
      slug: 'citizen-plus-monthly',
      description:
        'Lifestyle reports, saved searches, and premium market videos.',
      role: RoleSlug.KAMAINA,
      availableRoles: [RoleSlug.KAMAINA],
      price: 19,
      interval: BillingInterval.MONTHLY,
      productType: 'recurring',
      durationDays: 30,
      trialDays: 14,
      features: ['Lifestyle reports', 'Saved properties', 'Premium videos'],
    },
  });

  const extraSubscriptionPlans = [
    {
      slug: 'military-plus-monthly',
      name: 'Military Plus',
      role: RoleSlug.MILITARY,
      price: 15,
      interval: BillingInterval.MONTHLY,
      durationDays: 30,
      description:
        'Relocation resources, VA loan guides, saved homes, and commute fit reports.',
      features: ['PCS relocation guides', 'Lifestyle fit reports', 'Saved homes'],
    },
    {
      slug: 'investor-pro-monthly',
      name: 'Investor Pro',
      role: RoleSlug.INVESTOR,
      price: 39,
      interval: BillingInterval.MONTHLY,
      durationDays: 30,
      description:
        'Property comparisons, market intelligence, and opportunity tracking.',
      features: [
        'Condo ROI briefings',
        'Lifestyle & rental fit reports',
        'Saved shortlists',
      ],
    },
    {
      slug: 'agent-growth-monthly',
      name: 'Agent Growth',
      role: RoleSlug.AGENT,
      price: 49,
      interval: BillingInterval.MONTHLY,
      durationDays: 30,
      description:
        'Lead pipeline, listing management, and appointment workflows.',
      features: [
        'Verified HeyHomex badge',
        'Lead & calendar pipeline',
        'Listing analytics',
      ],
    },
    {
      slug: 'advertiser-growth-monthly',
      name: 'Advertiser Growth',
      role: RoleSlug.ADVERTISER,
      price: 79,
      interval: BillingInterval.MONTHLY,
      durationDays: 30,
      description:
        'Campaign placements, engagement analytics, and performance reporting.',
      features: [
        'Multi-placement campaigns',
        'Video ad attachments',
        'Real-time CPC/CPM ledger',
      ],
    },
    {
      slug: 'citizen-plus-annual',
      name: 'Citizen Plus Annual',
      role: RoleSlug.KAMAINA,
      price: 190,
      interval: BillingInterval.ANNUAL,
      durationDays: 365,
      description:
        'Full-year Kamaʻaina access with two months free on lifestyle reports and video guides.',
      features: ['3 daily lifestyle reports', 'Unlimited favorites', '2 months free'],
    },
    {
      slug: 'investor-pro-annual',
      name: 'Investor Pro Annual',
      role: RoleSlug.INVESTOR,
      price: 390,
      interval: BillingInterval.ANNUAL,
      durationDays: 365,
      description:
        'Annual Honolulu and neighbor-island investment analytics and priority agent introductions.',
      features: ['Annual savings', 'Priority advisor access', 'Full video library'],
    },
    {
      slug: 'agent-growth-annual',
      name: 'Agent Growth Annual',
      role: RoleSlug.AGENT,
      price: 490,
      interval: BillingInterval.ANNUAL,
      durationDays: 365,
      description:
        'Year-round verified HeyHomex agent profile, featured listings, and calendar integrations.',
      features: ['Verified profile badge', 'Unlimited leads', 'Google Calendar sync'],
    },
  ];
  const subPlanBySlug = new Map<string, string>([
    [kamainaPlan.slug, kamainaPlan.id],
  ]);
  for (const sp of extraSubscriptionPlans) {
    const saved = await prisma.subscriptionPlan.upsert({
      where: { slug: sp.slug },
      update: {
        name: sp.name,
        role: sp.role,
        availableRoles: [sp.role],
        price: sp.price,
        interval: sp.interval,
        durationDays: sp.durationDays,
        description: sp.description,
        features: sp.features,
        productType: 'recurring',
        active: true,
        deletedAt: null,
      },
      create: {
        slug: sp.slug,
        name: sp.name,
        role: sp.role,
        availableRoles: [sp.role],
        price: sp.price,
        interval: sp.interval,
        durationDays: sp.durationDays,
        trialDays: 14,
        description: sp.description,
        features: sp.features,
        productType: 'recurring',
        active: true,
      },
    });
    subPlanBySlug.set(saved.slug, saved.id);
  }

  // CMS Plans, Features, Prices, and Customer Reviews
  const cmsPlansData = [
    {
      slug: 'homebuyer-essentials',
      name: 'Homebuyer Essentials',
      description:
        'Flexible access to guided searches, property comparisons, and buying resources.',
      features: [
        {
          feature: 'Saved property comparisons',
          description: 'Compare shortlisted homes from a single workspace.',
          isIncluded: true,
        },
        {
          feature: 'Priority agent introductions',
          description: 'Request guided help from verified local agents.',
          isIncluded: true,
        },
        {
          feature: 'Daily Lifestyle Fit Reports',
          description: 'Generate explainable neighborhood & budget match scores.',
          isIncluded: true,
        },
      ],
      prices: [
        {
          billingCycle: BillingInterval.MONTHLY,
          price: 24,
          discount: 4,
          finalPrice: 20,
        },
        {
          billingCycle: BillingInterval.ANNUAL,
          price: 240,
          discount: 40,
          finalPrice: 200,
        },
      ],
      reviews: [
        {
          id: 'reviewer-customer-review',
          name: 'Maya Thompson',
          rating: 5,
          review:
            'The guided search and comparison tools made every next step clear.',
        },
        {
          id: 'seed-review-homebuyer-2',
          name: 'Koa Fernandez',
          rating: 5,
          review:
            'Comparing Kailua and Mililani homes side by side saved our family weeks of open houses.',
        },
        {
          id: 'seed-review-homebuyer-3',
          name: 'Rachel Chun',
          rating: 4,
          review:
            'Loved the local neighborhood video tours and straightforward escrow readiness checklist.',
        },
      ],
    },
    {
      slug: 'military-relocation-pack',
      name: 'Military Relocation Pack',
      description:
        'Built for Oahu PCS families with BAH-friendly filters, base commute scoring, and VA loan advisors.',
      features: [
        {
          feature: 'Base commute mapping',
          description: 'Filter homes near Joint Base Pearl Harbor-Hickam and Schofield.',
          isIncluded: true,
        },
        {
          feature: 'VA-ready agent directory',
          description: 'Connect directly with MRP-certified Oahu specialists.',
          isIncluded: true,
        },
        {
          feature: 'Remote walkthrough coordination',
          description: 'Schedule live virtual property tours across time zones.',
          isIncluded: true,
        },
      ],
      prices: [
        {
          billingCycle: BillingInterval.MONTHLY,
          price: 19,
          discount: 4,
          finalPrice: 15,
        },
        {
          billingCycle: BillingInterval.ANNUAL,
          price: 180,
          discount: 30,
          finalPrice: 150,
        },
      ],
      reviews: [
        {
          id: 'seed-review-military-1',
          name: 'Lt. Cmdr. Marcus Vance',
          rating: 5,
          review:
            'We narrowed down Kapolei and Pearl City listings before even flying in from San Diego.',
        },
        {
          id: 'seed-review-military-2',
          name: 'Brianna Delgado',
          rating: 5,
          review:
            'The PCS video guides and BAH budget ranges took the stress out of our Oahu move.',
        },
        {
          id: 'seed-review-military-3',
          name: 'Sgt. Trevor Kim',
          rating: 4,
          review:
            'Fast responses from our military relocation agent and clear tour scheduling.',
        },
      ],
    },
    {
      slug: 'investor-intelligence-suite',
      name: 'Investor Intelligence Suite',
      description:
        'Market-driven workspace for evaluating Honolulu condos, rental yields, and long-term appreciation.',
      features: [
        {
          feature: 'Condo & rental market briefings',
          description: 'Track Kakaʻako, Waikiki, and Neighbor Island yield trends.',
          isIncluded: true,
        },
        {
          feature: 'Portfolio comparison watchlists',
          description: 'Organize acquisition candidates with instant price updates.',
          isIncluded: true,
        },
        {
          feature: 'Advisor introductions',
          description: 'Work with investment-focused licensed Hawaii brokers.',
          isIncluded: true,
        },
      ],
      prices: [
        {
          billingCycle: BillingInterval.MONTHLY,
          price: 49,
          discount: 10,
          finalPrice: 39,
        },
        {
          billingCycle: BillingInterval.ANNUAL,
          price: 468,
          discount: 78,
          finalPrice: 390,
        },
      ],
      reviews: [
        {
          id: 'seed-review-investor-1',
          name: 'Kenji Watanabe',
          rating: 5,
          review:
            'Clear fee-simple filtering and Kakaʻako yield briefings helped us close on two units.',
        },
        {
          id: 'seed-review-investor-2',
          name: 'Elena Morales',
          rating: 5,
          review:
            'Having market videos, lifestyle scores, and verified agent listings in one dashboard is huge.',
        },
        {
          id: 'seed-review-investor-3',
          name: 'Grant Hollis',
          rating: 5,
          review:
            'Best Hawaii-focused discovery workflow I have used for evaluating rental potential.',
        },
      ],
    },
  ];
  for (const cmsPlanItem of cmsPlansData) {
    const savedPlan = await prisma.plan.upsert({
      where: { slug: cmsPlanItem.slug },
      update: {
        name: cmsPlanItem.name,
        description: cmsPlanItem.description,
        active: true,
        deletedAt: null,
      },
      create: {
        slug: cmsPlanItem.slug,
        name: cmsPlanItem.name,
        description: cmsPlanItem.description,
        active: true,
      },
    });
    await prisma.planFeature.deleteMany({ where: { planId: savedPlan.id } });
    await prisma.planPrice.deleteMany({ where: { planId: savedPlan.id } });
    await prisma.planFeature.createMany({
      data: cmsPlanItem.features.map((f, sortOrder) => ({
        planId: savedPlan.id,
        feature: f.feature,
        description: f.description,
        isIncluded: f.isIncluded,
        sortOrder,
      })),
    });
    await prisma.planPrice.createMany({
      data: cmsPlanItem.prices.map((p, sortOrder) => ({
        planId: savedPlan.id,
        billingCycle: p.billingCycle,
        price: p.price,
        discount: p.discount,
        finalPrice: p.finalPrice,
        sortOrder,
      })),
    });
    for (const review of cmsPlanItem.reviews) {
      await prisma.customerReview.upsert({
        where: { id: review.id },
        update: {
          planId: savedPlan.id,
          name: review.name,
          rating: review.rating,
          review: review.review,
          deletedAt: null,
        },
        create: {
          id: review.id,
          planId: savedPlan.id,
          name: review.name,
          rating: review.rating,
          review: review.review,
        },
      });
    }
  }

  // 7. Lead Status Options, Question Groups, Question Bank, QuestionBankOrder (STRICT [1, 2] E2E invariant!) & UserOnboardingAnswer
  for (const [index, name] of [
    'New',
    'Contacted',
    'Qualified',
    'Tour Scheduled',
    'Closed Won',
    'Closed Lost',
  ].entries()) {
    const normalizedName = name.toLocaleLowerCase('en-US');
    await prisma.leadStatusOption.upsert({
      where: { normalizedName },
      update: { name, active: true, deletedAt: null },
      create: {
        id: `reviewer-lead-status-${index + 1}`,
        name,
        normalizedName,
        active: true,
      },
    });
  }

  const questionGroupIds = new Map<string, string>();
  for (const [index, name] of [
    'Property Goals',
    'Financing Readiness',
    'Neighborhood Preferences',
    'user-type',
    'price-range',
    'area',
  ].entries()) {
    const normalizedName = name.toLocaleLowerCase('en-US');
    const group = await prisma.questionGroup.upsert({
      where: { normalizedName },
      update: { name, active: true, deletedAt: null },
      create: {
        id: `reviewer-question-group-${index + 1}`,
        name,
        normalizedName,
        active: true,
      },
    });
    questionGroupIds.set(normalizedName, group.id);
  }
  const qGroupId = (name: string) =>
    questionGroupIds.get(name.toLocaleLowerCase('en-US'))!;

  const questionBankDefinitions: Array<{
    id: string;
    group: string;
    text: string;
    answers: Array<{
      id: string;
      text: string;
      userTypeId?: number;
      minimumAmount?: number;
      maximumAmount?: number;
      area?: string;
    }>;
  }> = [
    {
      id: 'reviewer-question-user-type',
      group: 'user-type',
      text: 'Which buyer profile best matches you?',
      answers: [
        { id: 'reviewer-answer-user-type-1', text: 'Kamaina', userTypeId: 1 },
        { id: 'reviewer-answer-user-type-2', text: 'Investor', userTypeId: 2 },
        { id: 'reviewer-answer-user-type-3', text: 'Military', userTypeId: 3 },
      ],
    },
    {
      id: 'reviewer-question-price-range',
      group: 'price-range',
      text: 'What is your preferred home price range?',
      answers: [
        {
          id: 'reviewer-answer-price-1',
          text: 'Under $500K',
          minimumAmount: 0,
          maximumAmount: 500000,
        },
        {
          id: 'reviewer-answer-price-2',
          text: '$500K to $900K',
          minimumAmount: 500000,
          maximumAmount: 900000,
        },
        {
          id: 'reviewer-answer-price-3',
          text: '$900K and above',
          minimumAmount: 900000,
          maximumAmount: 5000000,
        },
      ],
    },
    {
      id: 'reviewer-question-area',
      group: 'area',
      text: 'Which Oahu area are you most interested in?',
      answers: [
        { id: 'reviewer-answer-area-1', text: 'Honolulu', area: 'Honolulu' },
        { id: 'reviewer-answer-area-2', text: 'Kapolei', area: 'Kapolei' },
        { id: 'reviewer-answer-area-3', text: 'Kailua', area: 'Kailua' },
        { id: 'reviewer-answer-area-4', text: 'Kaneohe', area: 'Kaneohe' },
      ],
    },
    {
      id: 'seed-question-property-style',
      group: 'Property Goals',
      text: 'Which home style fits your household best?',
      answers: [
        { id: 'seed-answer-style-1', text: 'Single Family Home' },
        { id: 'seed-answer-style-2', text: 'High-Rise Condo' },
        { id: 'seed-answer-style-3', text: 'Townhome or Duplex' },
      ],
    },
    {
      id: 'seed-question-financing',
      group: 'Financing Readiness',
      text: 'Where are you in the financing process?',
      answers: [
        { id: 'seed-answer-fin-1', text: 'Pre-approved with lender' },
        { id: 'seed-answer-fin-2', text: 'Planning to use VA Loan' },
        { id: 'seed-answer-fin-3', text: 'Cash buyer / Investor' },
        { id: 'seed-answer-fin-4', text: 'Just researching options' },
      ],
    },
    {
      id: 'seed-question-commute',
      group: 'Neighborhood Preferences',
      text: 'What matters most in your daily neighborhood?',
      answers: [
        { id: 'seed-answer-pref-1', text: 'Walkable beaches & dining' },
        { id: 'seed-answer-pref-2', text: 'Top-rated local schools' },
        { id: 'seed-answer-pref-3', text: 'Short commute to Pearl Harbor / Honolulu' },
      ],
    },
  ];

  for (const question of questionBankDefinitions) {
    await prisma.questionBank.upsert({
      where: { id: question.id },
      update: {
        questionGroupId: qGroupId(question.group),
        questionText: question.text,
        active: true,
        deletedAt: null,
      },
      create: {
        id: question.id,
        questionGroupId: qGroupId(question.group),
        questionText: question.text,
        active: true,
      },
    });
    const answerIds = question.answers.map(({ id }) => id);
    await prisma.questionBankAnswer.deleteMany({
      where: { questionId: question.id, id: { notIn: answerIds } },
    });
    for (const [sortOrder, answer] of question.answers.entries()) {
      await prisma.questionBankAnswer.upsert({
        where: { id: answer.id },
        update: {
          questionId: question.id,
          answerText: answer.text,
          userTypeId: 'userTypeId' in answer ? answer.userTypeId : null,
          minimumAmount: 'minimumAmount' in answer ? answer.minimumAmount : null,
          maximumAmount: 'maximumAmount' in answer ? answer.maximumAmount : null,
          area: 'area' in answer ? answer.area : null,
          active: true,
          sortOrder,
        },
        create: {
          id: answer.id,
          questionId: question.id,
          answerText: answer.text,
          userTypeId: 'userTypeId' in answer ? answer.userTypeId : null,
          minimumAmount: 'minimumAmount' in answer ? answer.minimumAmount : null,
          maximumAmount: 'maximumAmount' in answer ? answer.maximumAmount : null,
          area: 'area' in answer ? answer.area : null,
          active: true,
          sortOrder,
        },
      });
    }
  }

  // Keep ONLY show_order [1, 2] active in QuestionBankOrder (required by admin-question-bank.e2e-spec.ts!)
  for (const order of [
    {
      id: 'reviewer-question-order-1',
      questionBankId: 'reviewer-question-user-type',
      showOrder: 1,
    },
    {
      id: 'reviewer-question-order-2',
      questionBankId: 'reviewer-question-price-range',
      showOrder: 2,
    },
  ]) {
    await prisma.questionBankOrder.upsert({
      where: { questionBankId: order.questionBankId },
      update: { showOrder: order.showOrder, active: true },
      create: { ...order, active: true },
    });
  }
  await prisma.questionBankOrder.deleteMany({
    where: {
      questionBankId: {
        notIn: ['reviewer-question-user-type', 'reviewer-question-price-range'],
      },
    },
  });

  // Populate UserOnboardingAnswer (previously 0 rows!)
  const onboardingAnswers: Array<{
    userId: string;
    questionId: string;
    answerId: string;
    answerText: string;
  }> = [
    {
      userId: citizen.id,
      questionId: 'reviewer-question-user-type',
      answerId: 'reviewer-answer-user-type-1',
      answerText: 'Kamaina',
    },
    {
      userId: citizen.id,
      questionId: 'reviewer-question-price-range',
      answerId: 'reviewer-answer-price-3',
      answerText: '$900K and above',
    },
    {
      userId: citizen.id,
      questionId: 'reviewer-question-area',
      answerId: 'reviewer-answer-area-1',
      answerText: 'Honolulu',
    },
    {
      userId: keoniKamaina.id,
      questionId: 'reviewer-question-user-type',
      answerId: 'reviewer-answer-user-type-1',
      answerText: 'Kamaina',
    },
    {
      userId: keoniKamaina.id,
      questionId: 'reviewer-question-price-range',
      answerId: 'reviewer-answer-price-2',
      answerText: '$500K to $900K',
    },
    {
      userId: keoniKamaina.id,
      questionId: 'reviewer-question-area',
      answerId: 'reviewer-answer-area-3',
      answerText: 'Kailua',
    },
    {
      userId: marcusMilitary.id,
      questionId: 'reviewer-question-user-type',
      answerId: 'reviewer-answer-user-type-3',
      answerText: 'Military',
    },
    {
      userId: marcusMilitary.id,
      questionId: 'reviewer-question-price-range',
      answerId: 'reviewer-answer-price-2',
      answerText: '$500K to $900K',
    },
    {
      userId: marcusMilitary.id,
      questionId: 'reviewer-question-area',
      answerId: 'reviewer-answer-area-2',
      answerText: 'Kapolei',
    },
    {
      userId: elenaInvestor.id,
      questionId: 'reviewer-question-user-type',
      answerId: 'reviewer-answer-user-type-2',
      answerText: 'Investor',
    },
    {
      userId: elenaInvestor.id,
      questionId: 'reviewer-question-price-range',
      answerId: 'reviewer-answer-price-2',
      answerText: '$500K to $900K',
    },
    {
      userId: elenaInvestor.id,
      questionId: 'reviewer-question-area',
      answerId: 'reviewer-answer-area-1',
      answerText: 'Honolulu',
    },
  ];
  for (const row of onboardingAnswers) {
    await prisma.userOnboardingAnswer.upsert({
      where: {
        userId_questionId: { userId: row.userId, questionId: row.questionId },
      },
      update: { answerId: row.answerId, answerText: row.answerText },
      create: row,
    });
  }

  // 8. Site Features, Social Links, Trusted Brands, Partners, Release Notes, Message Templates, Payment Gateways
  for (const feature of [
    {
      id: 'reviewer-site-feature-1',
      name: 'Personalized Search',
      description: 'Match properties to lifestyle, budget, and location goals.',
      icon: 'fas fa-magnifying-glass',
      color: '7b61ff',
    },
    {
      id: 'reviewer-site-feature-2',
      name: 'Verified Professionals',
      description: 'Connect with trusted local agents and service providers.',
      icon: 'fas fa-user-check',
      color: '0f9f74',
    },
    {
      id: 'seed-site-feature-3',
      name: 'Lifestyle Fit Scoring',
      description:
        'Explainable 5-factor compatibility reports tailored to Kamaʻaina, Military, and Investor profiles.',
      icon: 'fas fa-sparkles',
      color: 'ff6666',
    },
    {
      id: 'seed-site-feature-4',
      name: 'Interactive Oahu Map Search',
      description:
        'Explore live listing markers, price tags, and neighborhood boundaries across every island corridor.',
      icon: 'fas fa-map-location-dot',
      color: '2563eb',
    },
    {
      id: 'seed-site-feature-5',
      name: 'Local Video Intelligence',
      description:
        'Watch curated market updates, neighborhood walkthroughs, and VA loan guides on demand.',
      icon: 'fas fa-circle-play',
      color: 'd97706',
    },
    {
      id: 'seed-site-feature-6',
      name: 'Direct Tour Scheduling',
      description:
        'Book property walkthroughs and sync appointments directly into agent calendars.',
      icon: 'fas fa-calendar-check',
      color: '0891b2',
    },
  ]) {
    const normalizedName = feature.name.toLocaleLowerCase('en-US');
    await prisma.siteFeature.upsert({
      where: { normalizedName },
      update: { ...feature, active: true, deletedAt: null },
      create: { ...feature, normalizedName, active: true },
    });
  }

  for (const socialLink of [
    {
      id: 'reviewer-social-link-1',
      socialTitle: 'Facebook',
      url: 'https://www.facebook.com/heyhomex',
      hierarchy: 1,
      icon: 'fab fa-facebook',
      display: 3,
      color: '1877f2',
      size: '20px',
    },
    {
      id: 'reviewer-social-link-2',
      socialTitle: 'Instagram',
      url: 'https://www.instagram.com/heyhomex',
      hierarchy: 2,
      icon: 'fab fa-instagram',
      display: 3,
      color: 'e4405f',
      size: '20px',
    },
    {
      id: 'seed-social-link-3',
      socialTitle: 'YouTube',
      url: 'https://www.youtube.com/@heyhomex',
      hierarchy: 3,
      icon: 'fab fa-youtube',
      display: 3,
      color: 'ff0000',
      size: '20px',
    },
    {
      id: 'seed-social-link-4',
      socialTitle: 'LinkedIn',
      url: 'https://www.linkedin.com/company/heyhomex',
      hierarchy: 4,
      icon: 'fab fa-linkedin',
      display: 3,
      color: '0a66c2',
      size: '20px',
    },
    {
      id: 'seed-social-link-5',
      socialTitle: 'X',
      url: 'https://x.com/heyhomex',
      hierarchy: 5,
      icon: 'fab fa-x-twitter',
      display: 3,
      color: '18222c',
      size: '20px',
    },
  ]) {
    await prisma.socialLink.upsert({
      where: { id: socialLink.id },
      update: {
        ...socialLink,
        normalizedTitle: socialLink.socialTitle.toLocaleLowerCase('en-US'),
        active: true,
        deletedAt: null,
      },
      create: {
        ...socialLink,
        normalizedTitle: socialLink.socialTitle.toLocaleLowerCase('en-US'),
        active: true,
      },
    });
  }

  for (const brand of [
    {
      id: 'reviewer-trusted-brand-1',
      slug: 'hawaii-home-trust',
      title: 'Hawaii Home Trust',
      photo: '/images/home/home_logo.png',
    },
    {
      id: 'seed-trusted-brand-2',
      slug: 'aloha-mortgage-lending',
      title: 'Aloha Mortgage Lending',
      photo: '/images/brands/aloha-mortgage.svg',
    },
    {
      id: 'seed-trusted-brand-3',
      slug: 'pacific-escrow-trust',
      title: 'Pacific Escrow & Title',
      photo: '/images/brands/pacific-escrow.svg',
    },
    {
      id: 'seed-trusted-brand-4',
      slug: 'oahu-certified-inspect',
      title: 'Oahu Certified Home Inspect',
      photo: '/images/brands/oahu-home-inspect.svg',
    },
    {
      id: 'seed-trusted-brand-5',
      slug: 'island-title-company',
      title: 'Island Title Co.',
      photo: '/images/brands/island-title-co.svg',
    },
  ]) {
    await prisma.trustedBrand.upsert({
      where: { slug: brand.slug },
      update: {
        title: brand.title,
        photo: brand.photo,
        active: true,
        deletedAt: null,
      },
      create: { ...brand, active: true },
    });
  }

  for (const partner of [
    {
      id: 'reviewer-partner-1',
      name: 'Island Property Network',
      shortDesc:
        'A fictional reviewer partner supporting local property discovery.',
      logo: '/images/logo.png',
    },
    {
      id: 'seed-partner-2',
      name: 'Oahu Relocation Group',
      shortDesc:
        'Full-service military PCS and island family relocation coordination across Oahu.',
      logo: '/images/partners/oahu-relocation-group.svg',
    },
    {
      id: 'seed-partner-3',
      name: 'Pacific Coastal Lending',
      shortDesc:
        'VA, FHA, and Kamaʻaina residential mortgage specialists serving all Hawaiian islands.',
      logo: '/images/partners/pacific-coastal-lending.svg',
    },
    {
      id: 'seed-partner-4',
      name: 'Aloha Staging Studio',
      shortDesc:
        'Coastal architectural staging and interior styling for Honolulu luxury and residential listings.',
      logo: '/images/partners/aloha-staging-studio.svg',
    },
    {
      id: 'seed-partner-5',
      name: 'Hawaii Solar Homes',
      shortDesc:
        'Rooftop photovoltaic and whole-home battery consultants for Oahu property owners.',
      logo: '/images/partners/hawaii-solar-homes.svg',
    },
  ]) {
    const normalizedName = partner.name.toLocaleLowerCase('en-US');
    await prisma.partner.upsert({
      where: { normalizedName },
      update: {
        name: partner.name,
        shortDesc: partner.shortDesc,
        logo: partner.logo,
        active: true,
        deletedAt: null,
      },
      create: { ...partner, normalizedName, active: true },
    });
  }

  for (const note of [
    {
      id: 'reviewer-release-note-1',
      slug: 'reviewer-release-1-0-0',
      versionName: 'v1.0.0',
      title: 'Reviewer workspace launch',
      details:
        'Introduced role workspaces, persisted CMS workflows, responsive dashboards, and reviewer-safe fictional data.',
    },
    {
      id: 'seed-release-note-2',
      slug: 'release-1-1-0-lifestyle-scoring',
      versionName: 'v1.1.0',
      title: 'Explainable Lifestyle Fit Reports',
      details:
        'Added transparent 5-dimension property scoring, comparable listings, and daily allowance tracking for citizen workspaces.',
    },
    {
      id: 'seed-release-note-3',
      slug: 'release-1-2-0-advertiser-ledger',
      versionName: 'v1.2.0',
      title: 'Advertiser Campaigns & CPC/CPM Ledger',
      details:
        'Launched self-serve campaign placements, video ad attachments, real-time click/impression ledgers, and admin moderation.',
    },
    {
      id: 'seed-release-note-4',
      slug: 'release-1-3-0-agent-calendar',
      versionName: 'v1.3.0',
      title: 'Agent Lead Pipeline & Google Calendar Sync',
      details:
        'Enabled structured lead stages, scheduled property tour reminders, and optional Google Calendar OAuth synchronization.',
    },
    {
      id: 'seed-release-note-5',
      slug: 'release-1-4-0-oahu-discovery-polish',
      versionName: 'v1.4.0',
      title: 'Expanded Hawaii Property Gallery & Video Discovery',
      details:
        'Added multi-photo property galleries, accurate Oahu map coordinates, video category/tag filtering, and richer role analytics.',
    },
  ]) {
    await prisma.releaseNote.upsert({
      where: { slug: note.slug },
      update: {
        title: note.title,
        versionName: note.versionName,
        details: note.details,
        active: true,
        deletedAt: null,
      },
      create: { ...note, active: true },
    });
  }

  for (const tpl of SEED_MESSAGE_TEMPLATES) {
    await prisma.messageTemplate.upsert({
      where: { type_slug: { type: tpl.type, slug: tpl.slug } },
      update: {
        name: tpl.name,
        emailSubject: tpl.emailSubject,
        body: tpl.body,
        active: true,
        deletedAt: null,
      },
      create: { ...tpl, active: true },
    });
  }

  await prisma.paymentGateway.upsert({
    where: { name: 'Stripe' },
    update: {
      params: {
        publishable_key: 'pk_test_reviewer',
        mode: 'test',
        supported_currencies: 'USD',
      },
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'Stripe',
      params: {
        publishable_key: 'pk_test_reviewer',
        mode: 'test',
        supported_currencies: 'USD',
      },
      active: true,
    },
  });
  await prisma.paymentGateway.upsert({
    where: { name: 'SSLCOMMERZ' },
    update: {
      params: { mode: 'test', supported_currencies: 'BDT' },
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'SSLCOMMERZ',
      params: { mode: 'test', supported_currencies: 'BDT' },
      active: true,
    },
  });

  // 9. Subscriptions & Payments (NOTE: citizen.reviewer keeps ONLY KAMAINA + AGENT active — NO MILITARY sub per lifestyle-reports.e2e-spec.ts!)
  const subscriptionsData = [
    {
      id: 'reviewer-active-subscription',
      userId: citizen.id,
      planSlug: 'citizen-plus-monthly',
      status: SubscriptionStatus.ACTIVE,
      provider: 'reviewer-demo',
      startOffset: -10,
      endOffset: 20,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'reviewer-agent-active-subscription',
      userId: citizen.id,
      planSlug: 'agent-growth-monthly',
      status: SubscriptionStatus.ACTIVE,
      provider: 'reviewer-demo',
      startOffset: -8,
      endOffset: 22,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-keoni-kamaina',
      userId: keoniKamaina.id,
      planSlug: 'citizen-plus-annual',
      status: SubscriptionStatus.ACTIVE,
      provider: 'stripe',
      startOffset: -45,
      endOffset: 320,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-marcus-military',
      userId: marcusMilitary.id,
      planSlug: 'military-plus-monthly',
      status: SubscriptionStatus.ACTIVE,
      provider: 'stripe',
      startOffset: -12,
      endOffset: 18,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-elena-investor',
      userId: elenaInvestor.id,
      planSlug: 'investor-pro-monthly',
      status: SubscriptionStatus.ACTIVE,
      provider: 'stripe',
      startOffset: -15,
      endOffset: 15,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-kai-agent',
      userId: homexAgent.id,
      planSlug: 'agent-growth-monthly',
      status: SubscriptionStatus.ACTIVE,
      provider: 'stripe',
      startOffset: -20,
      endOffset: 10,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-noelani-agent',
      userId: noelaniAgent.id,
      planSlug: 'agent-growth-annual',
      status: SubscriptionStatus.ACTIVE,
      provider: 'stripe',
      startOffset: -60,
      endOffset: 305,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-malia-agent',
      userId: maliaAgent.id,
      planSlug: 'agent-growth-monthly',
      status: SubscriptionStatus.TRIALING,
      provider: 'stripe',
      startOffset: -3,
      endOffset: 11,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-jordan-advertiser',
      userId: advertiser.id,
      planSlug: 'advertiser-growth-monthly',
      status: SubscriptionStatus.ACTIVE,
      provider: 'reviewer-demo',
      startOffset: -14,
      endOffset: 16,
      cancelAtPeriodEnd: false,
    },
    {
      id: 'seed-sub-sarah-advertiser',
      userId: sarahAdvertiser.id,
      planSlug: 'advertiser-growth-monthly',
      status: SubscriptionStatus.EXPIRED,
      provider: 'stripe',
      startOffset: -65,
      endOffset: -5,
      cancelAtPeriodEnd: true,
    },
  ];
  for (const sub of subscriptionsData) {
    const planId = subPlanBySlug.get(sub.planSlug)!;
    await prisma.subscription.upsert({
      where: { id: sub.id },
      update: {
        userId: sub.userId,
        planId,
        status: sub.status,
        provider: sub.provider,
        currentPeriodStart: daysFromNow(sub.startOffset),
        currentPeriodEnd: daysFromNow(sub.endOffset),
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      },
      create: {
        id: sub.id,
        userId: sub.userId,
        planId,
        status: sub.status,
        provider: sub.provider,
        providerReference: `sub_${sub.id.replace(/-/g, '_')}`,
        currentPeriodStart: daysFromNow(sub.startOffset),
        currentPeriodEnd: daysFromNow(sub.endOffset),
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      },
    });
  }

  const paymentsData = [
    {
      id: 'reviewer-citizen-payment',
      userId: citizen.id,
      email: citizen.email,
      subscriptionId: 'reviewer-active-subscription',
      amount: 19,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0001',
      provider: 'reviewer-demo',
      daysAgo: 10,
    },
    {
      id: 'seed-payment-0002',
      userId: citizen.id,
      email: citizen.email,
      subscriptionId: 'reviewer-agent-active-subscription',
      amount: 49,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0002',
      provider: 'reviewer-demo',
      daysAgo: 8,
    },
    {
      id: 'seed-payment-0003',
      userId: citizen.id,
      email: citizen.email,
      subscriptionId: 'reviewer-active-subscription',
      amount: 19,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0003',
      provider: 'reviewer-demo',
      daysAgo: 40,
    },
    {
      id: 'seed-payment-0004',
      userId: keoniKamaina.id,
      email: keoniKamaina.email,
      subscriptionId: 'seed-sub-keoni-kamaina',
      amount: 190,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0004',
      provider: 'stripe',
      daysAgo: 45,
    },
    {
      id: 'seed-payment-0005',
      userId: marcusMilitary.id,
      email: marcusMilitary.email,
      subscriptionId: 'seed-sub-marcus-military',
      amount: 15,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0005',
      provider: 'stripe',
      daysAgo: 12,
    },
    {
      id: 'seed-payment-0006',
      userId: elenaInvestor.id,
      email: elenaInvestor.email,
      subscriptionId: 'seed-sub-elena-investor',
      amount: 39,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0006',
      provider: 'stripe',
      daysAgo: 15,
    },
    {
      id: 'seed-payment-0007',
      userId: homexAgent.id,
      email: homexAgent.email,
      subscriptionId: 'seed-sub-kai-agent',
      amount: 49,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0007',
      provider: 'stripe',
      daysAgo: 20,
    },
    {
      id: 'seed-payment-0008',
      userId: noelaniAgent.id,
      email: noelaniAgent.email,
      subscriptionId: 'seed-sub-noelani-agent',
      amount: 490,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0008',
      provider: 'stripe',
      daysAgo: 60,
    },
    {
      id: 'seed-payment-0009',
      userId: advertiser.id,
      email: advertiser.email,
      subscriptionId: 'seed-sub-jordan-advertiser',
      amount: 79,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0009',
      provider: 'reviewer-demo',
      daysAgo: 14,
    },
    {
      id: 'seed-payment-0010',
      userId: advertiser.id,
      email: advertiser.email,
      subscriptionId: null,
      amount: 600,
      status: PaymentStatus.PAID,
      invoiceNumber: 'HHX-2026-0010',
      provider: 'reviewer-demo',
      daysAgo: 9,
    },
    {
      id: 'seed-payment-0011',
      userId: sarahAdvertiser.id,
      email: sarahAdvertiser.email,
      subscriptionId: 'seed-sub-sarah-advertiser',
      amount: 79,
      status: PaymentStatus.FAILED,
      invoiceNumber: 'HHX-2026-0011',
      provider: 'stripe',
      daysAgo: 4,
    },
    {
      id: 'seed-payment-0012',
      userId: elenaInvestor.id,
      email: elenaInvestor.email,
      subscriptionId: 'seed-sub-elena-investor',
      amount: 39,
      status: PaymentStatus.REFUNDED,
      invoiceNumber: 'HHX-2026-0012',
      provider: 'stripe',
      daysAgo: 32,
    },
  ];
  for (const pay of paymentsData) {
    const createdAt = daysFromNow(-pay.daysAgo);
    await prisma.payment.upsert({
      where: { id: pay.id },
      update: {
        userId: pay.userId,
        subscriptionId: pay.subscriptionId,
        amount: pay.amount,
        currency: 'USD',
        status: pay.status,
        provider: pay.provider,
        invoiceNumber: pay.invoiceNumber,
        customerEmail: pay.email,
        invoicePdfUrl: `https://heyhomex.example/invoices/${pay.invoiceNumber}.pdf`,
        hostedInvoiceUrl: `https://heyhomex.example/invoices/${pay.invoiceNumber}`,
        providerCreatedAt: createdAt,
        paidAt: pay.status === PaymentStatus.PAID ? createdAt : null,
      },
      create: {
        id: pay.id,
        userId: pay.userId,
        subscriptionId: pay.subscriptionId,
        amount: pay.amount,
        currency: 'USD',
        status: pay.status,
        provider: pay.provider,
        providerReference: `in_${pay.invoiceNumber.toLowerCase().replace(/-/g, '_')}`,
        invoiceNumber: pay.invoiceNumber,
        customerEmail: pay.email,
        invoicePdfUrl: `https://heyhomex.example/invoices/${pay.invoiceNumber}.pdf`,
        hostedInvoiceUrl: `https://heyhomex.example/invoices/${pay.invoiceNumber}`,
        providerCreatedAt: createdAt,
        paidAt: pay.status === PaymentStatus.PAID ? createdAt : null,
      },
    });
  }

  // 10. Lifestyle Reports & Usage (previously 0 rows! Using historical past dates so today's 3-report limit stays 0 for E2E!)
  const seedLifestyleReports = [
    {
      userId: citizen.id,
      property: firstProperty,
      role: RoleSlug.KAMAINA,
      reportDate: new Date('2026-12-10T00:00:00.000Z'),
      fitScore: 91,
      matchLabel: 'Strong lifestyle match',
      price: 1280000,
      location: '4180 Black Point Road, Honolulu, HI 96816',
      imageUrl: '/images/properties/ocean-view-modern-retreat.jpg',
    },
    {
      userId: keoniKamaina.id,
      property: kailuaProperty,
      role: RoleSlug.KAMAINA,
      reportDate: new Date('2026-12-12T00:00:00.000Z'),
      fitScore: 94,
      matchLabel: 'Exceptional Kamaʻaina match',
      price: 895000,
      location: '624 Kuulei Road, Kailua, HI 96734',
      imageUrl: '/images/properties/quiet-kailua-family-home.jpg',
    },
    {
      userId: marcusMilitary.id,
      property: kapoleiProperty,
      role: RoleSlug.MILITARY,
      reportDate: new Date('2026-12-14T00:00:00.000Z'),
      fitScore: 89,
      matchLabel: 'PCS-ready family match',
      price: 845000,
      location: '91-1284 Keaunui Drive, Kapolei, HI 96707',
      imageUrl: '/images/properties/kapolei-modern-suburban.jpg',
    },
    {
      userId: elenaInvestor.id,
      property: condoProperty,
      role: RoleSlug.INVESTOR,
      reportDate: new Date('2026-12-15T00:00:00.000Z'),
      fitScore: 87,
      matchLabel: 'Strong rental yield match',
      price: 625000,
      location: '888 Kapiolani Boulevard #2406, Honolulu, HI 96813',
      imageUrl: '/images/properties/downtown-investment-condo.jpg',
    },
  ];
  for (const lr of seedLifestyleReports) {
    const payload = {
      property_id: lr.property.id,
      property_name: lr.property.name,
      property_location: lr.location,
      price: lr.price,
      price_display: `$${lr.price.toLocaleString('en-US')}`,
      beds: 3,
      baths: 2,
      square_feet: 1850,
      property_type: 'Single Family',
      image_url: lr.imageUrl,
      fit_score: lr.fitScore,
      lifestyle_match: lr.matchLabel,
      conversational_summary: `${lr.property.name} aligns strongly with your saved budget range, preferred Oahu neighborhood corridor, and household priorities.`,
      life_style_text: `Evaluated against your ${lr.role} workspace preferences using deterministic property and onboarding data.`,
      score_breakdown: {
        budget: 90,
        home_type: 92,
        location: 94,
        bedrooms: 88,
        lifestyle: lr.fitScore,
      },
      why_fits: [
        {
          title: 'Budget alignment',
          description: 'Asking price sits comfortably inside your saved target tier.',
          icon: 'circle-check',
        },
        {
          title: 'Preferred island corridor',
          description: 'Matches your selected Oahu neighborhood preference.',
          icon: 'map-pin',
        },
        {
          title: 'Space & layout fit',
          description: 'Bedroom count and indoor-outdoor living meet household needs.',
          icon: 'why-home-fit-lifestyle',
        },
        {
          title: 'Daily convenience',
          description: 'Practical highway, school, and coastal access nearby.',
          icon: 'navigation-2',
        },
      ],
      neighborhood_snapshot: {
        corridor: lr.location,
        ownership: 'Fee Simple',
        commute_profile: 'Balanced Oahu highway & coastal access',
      },
      commute_family_living_heading: 'Commute & daily island living',
      commute_family_living: [
        {
          icon: 'navigation-2',
          description: 'Direct corridor access to Honolulu employment and retail hubs.',
        },
        {
          icon: 'coffee',
          description: 'Neighborhood dining, parks, and beaches within 10 minutes.',
        },
      ],
      tags: ['Island living', 'Verified listing'],
      banner_tags: [lr.matchLabel, 'Fee Simple'],
      similar_homes: [],
      recommended_videos: [],
      nearby_places: [],
      nearby_provider: {
        enabled: false,
        message: 'Live external nearby-places provider is disabled in local demo mode.',
      },
      scoring_method:
        'Deterministic HeyHomex compatibility scoring from PostgreSQL records (no external AI calls).',
    };
    await prisma.lifestyleReport.upsert({
      where: {
        userId_propertyId_role_reportDate: {
          userId: lr.userId,
          propertyId: lr.property.id,
          role: lr.role,
          reportDate: lr.reportDate,
        },
      },
      update: { payload },
      create: {
        userId: lr.userId,
        propertyId: lr.property.id,
        role: lr.role,
        reportDate: lr.reportDate,
        payload,
      },
    });
    await prisma.lifestyleReportUsage.upsert({
      where: {
        userId_role_reportDate: {
          userId: lr.userId,
          role: lr.role,
          reportDate: lr.reportDate,
        },
      },
      update: { reportCount: 1 },
      create: {
        userId: lr.userId,
        role: lr.role,
        reportDate: lr.reportDate,
        reportCount: 1,
      },
    });
  }

  // 11. Leads & Calendar Appointments (12 rich leads across every LeadStatus & Agent!)
  const reviewerAppointmentAt = new Date(Date.now() + 3 * DAY_MS);
  reviewerAppointmentAt.setHours(10, 0, 0, 0);
  await prisma.lead.upsert({
    where: { id: 'reviewer-tour-lead' },
    update: {
      status: LeadStatus.NEW,
      scheduledAt: reviewerAppointmentAt,
      addToCalendar: false,
      googleEventId: null,
      closedAt: null,
    },
    create: {
      id: 'reviewer-tour-lead',
      requesterId: advertiser.id,
      agentId: citizen.id,
      propertyId: firstProperty.id,
      subject: 'Tour request for Ocean View Modern Retreat',
      message: 'I would like to review this property on Saturday morning.',
      source: 'property-detail',
      scheduledAt: reviewerAppointmentAt,
    },
  });

  const extraLeads = [
    {
      id: 'seed-lead-02',
      requesterId: keoniKamaina.id,
      agentId: citizen.id,
      propertyId: propertyBySlug.get('mililani-garden-residence')!.id,
      status: LeadStatus.TOUR_SCHEDULED,
      subject: 'Mililani Garden Residence private walkthrough',
      message:
        'Can we tour around 2:00 PM HST and review HOA recreation center membership details?',
      source: 'property-detail',
      scheduledAt: daysFromNow(2, 20),
      addToCalendar: true,
      closedAt: null,
    },
    {
      id: 'seed-lead-03',
      requesterId: elenaInvestor.id,
      agentId: citizen.id,
      propertyId: firstProperty.id,
      status: LeadStatus.QUALIFIED,
      subject: 'Black Point architectural disclosures & inspection report',
      message:
        'Pre-approved cash buyer requesting seller disclosures and pool maintenance records.',
      source: 'agent-profile',
      scheduledAt: daysFromNow(5, 19),
      addToCalendar: true,
      closedAt: null,
    },
    {
      id: 'seed-lead-04',
      requesterId: marcusMilitary.id,
      agentId: citizen.id,
      propertyId: propertyBySlug.get('mililani-garden-residence')!.id,
      status: LeadStatus.CONTACTED,
      subject: 'VA loan eligibility & Schofield commute question',
      message:
        'Checking whether the seller is open to a 35-day VA loan closing timeline.',
      source: 'property-detail',
      scheduledAt: daysFromNow(6, 18),
      addToCalendar: false,
      closedAt: null,
    },
    {
      id: 'seed-lead-05',
      requesterId: keoniKamaina.id,
      agentId: citizen.id,
      propertyId: firstProperty.id,
      status: LeadStatus.CLOSED_WON,
      subject: 'Buyer consultation & neighborhood comparison',
      message: 'Completed Oahu comparison session and finalized offer strategy.',
      source: 'lifestyle-report',
      scheduledAt: daysFromNow(-6, 18),
      addToCalendar: true,
      closedAt: daysFromNow(-4, 21),
    },
    {
      id: 'seed-lead-06',
      requesterId: sarahAdvertiser.id,
      agentId: citizen.id,
      propertyId: propertyBySlug.get('kakaako-skyline-condo-loft')!.id,
      status: LeadStatus.CLOSED_LOST,
      subject: 'Short-term corporate lease inquiry',
      message: 'Looking for a 3-month stay; minimum lease term is 12 months.',
      source: 'agent-profile',
      scheduledAt: daysFromNow(-9, 17),
      addToCalendar: false,
      closedAt: daysFromNow(-8, 19),
    },
    {
      id: 'seed-lead-07',
      requesterId: keoniKamaina.id,
      agentId: mlsAgent.id,
      propertyId: kailuaProperty.id,
      status: LeadStatus.TOUR_SCHEDULED,
      subject: 'Kailua Family Home weekend tour',
      message: 'Would love to see the backyard lanai and nearby Kailua Beach access.',
      source: 'property-detail',
      scheduledAt: daysFromNow(4, 19),
      addToCalendar: true,
      closedAt: null,
    },
    {
      id: 'seed-lead-08',
      requesterId: elenaInvestor.id,
      agentId: mlsAgent.id,
      propertyId: waikikiProperty.id,
      status: LeadStatus.CONTACTED,
      subject: 'Waikiki 2BR lease terms and parking stall',
      message: 'Confirming covered parking stall inclusion and move-in date.',
      source: 'property-detail',
      scheduledAt: daysFromNow(7, 20),
      addToCalendar: false,
      closedAt: null,
    },
    {
      id: 'seed-lead-09',
      requesterId: elenaInvestor.id,
      agentId: homexAgent.id,
      propertyId: condoProperty.id,
      status: LeadStatus.QUALIFIED,
      subject: 'Downtown Investment Condo reserve study & HOA sheet',
      message:
        'Interested in reviewing the last two years of HOA statements and rental comps.',
      source: 'lifestyle-report',
      scheduledAt: daysFromNow(3, 21),
      addToCalendar: true,
      closedAt: null,
    },
    {
      id: 'seed-lead-10',
      requesterId: marcusMilitary.id,
      agentId: davidAgent.id,
      propertyId: kapoleiProperty.id,
      status: LeadStatus.TOUR_SCHEDULED,
      subject: 'Virtual FaceTime walkthrough for Kapolei Solar Home',
      message:
        'Arriving on Oahu next month; can we inspect the owned PV system and AC units live?',
      source: 'property-detail',
      scheduledAt: daysFromNow(1, 20),
      addToCalendar: true,
      closedAt: null,
    },
    {
      id: 'seed-lead-11',
      requesterId: keoniKamaina.id,
      agentId: noelaniAgent.id,
      propertyId: kaneoheProperty.id,
      status: LeadStatus.NEW,
      subject: 'Kaneohe Bayview Retreat open house RSVP',
      message: 'Planning to attend with my spouse this Sunday afternoon.',
      source: 'property-detail',
      scheduledAt: daysFromNow(5, 22),
      addToCalendar: false,
      closedAt: null,
    },
    {
      id: 'seed-lead-12',
      requesterId: elenaInvestor.id,
      agentId: maliaAgent.id,
      propertyId: propertyBySlug.get('kihei-maui-oceanfront-condo')!.id,
      status: LeadStatus.QUALIFIED,
      subject: 'South Maui oceanfront condo HOA & zoning details',
      message: 'Please share current Maui property tax tier and rental rules.',
      source: 'agent-profile',
      scheduledAt: daysFromNow(8, 19),
      addToCalendar: true,
      closedAt: null,
    },
  ];
  for (const lead of extraLeads) {
    await prisma.lead.upsert({
      where: { id: lead.id },
      update: {
        requesterId: lead.requesterId,
        agentId: lead.agentId,
        propertyId: lead.propertyId,
        status: lead.status,
        subject: lead.subject,
        message: lead.message,
        source: lead.source,
        scheduledAt: lead.scheduledAt,
        addToCalendar: lead.addToCalendar,
        closedAt: lead.closedAt,
      },
      create: lead,
    });
  }

  // 12. Ad Placements, Ad Settings, Advertisements, Placements, Videos, Ledgers & Multi-Day Events!
  const placementDefs = [
    {
      slug: 'citizen-dashboard-feature',
      name: 'Citizen dashboard feature',
      width: 1200,
      height: 320,
    },
    {
      slug: 'property-search-sidebar',
      name: 'Property search sidebar',
      width: 360,
      height: 600,
    },
    {
      slug: 'video-preroll-overlay',
      name: 'Video pre-roll showcase',
      width: 1280,
      height: 720,
    },
    {
      slug: 'agent-directory-banner',
      name: 'Agent directory banner',
      width: 970,
      height: 250,
    },
  ] as const;
  const placementBySlug = new Map<string, string>();
  for (const p of placementDefs) {
    const saved = await prisma.adPlacement.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        width: p.width,
        height: p.height,
        active: true,
        deletedAt: null,
      },
      create: { ...p, active: true },
    });
    placementBySlug.set(saved.slug, saved.id);
  }
  const primaryPlacementId = placementBySlug.get('citizen-dashboard-feature')!;
  const sidebarPlacementId = placementBySlug.get('property-search-sidebar')!;
  const videoPlacementId = placementBySlug.get('video-preroll-overlay')!;
  const directoryPlacementId = placementBySlug.get('agent-directory-banner')!;

  await prisma.adSetting.upsert({
    where: { id: 'global' },
    update: {},
    create: { id: 'global', cpcValue: 0.75, cpmValue: 8 },
  });

  const campaignsData = [
    {
      id: 'reviewer-dashboard-ad',
      advertiserId: advertiser.id,
      placementIds: [primaryPlacementId, sidebarPlacementId],
      videoIds: ['video-market-guide', 'video-home-buying'],
      title: 'Island home financing consultation',
      description:
        'Compare local Hawaii conventional, jumbo, and VA mortgage options with same-day pre-approval letters.',
      destinationUrl: 'https://heyhomex.example/financing',
      imageUrl: '/images/ads/mortgage-financing.jpg',
      mediaType: 1,
      status: AdvertisementStatus.ACTIVE,
      startsAt: daysFromNow(-12),
      endsAt: daysFromNow(30),
      budget: 1200,
      deposits: [
        { id: 'seed-ledger-ad1-1', amount: 600, daysAgo: 12 },
        { id: 'seed-ledger-ad1-2', amount: 600, daysAgo: 4 },
      ],
      impressions: 42,
      clicks: 11,
    },
    {
      id: 'seed-ad-military-relocation',
      advertiserId: advertiser.id,
      placementIds: [sidebarPlacementId, directoryPlacementId],
      videoIds: ['video-military-pcs-oahu', 'video-va-loan-hawaii'],
      title: 'Oahu Military PCS Relocation Concierge',
      description:
        'Zero-down VA loan specialists and island moving partners supporting families bound for Pearl Harbor-Hickam.',
      destinationUrl: 'https://heyhomex.example/partners/oahu-relocation',
      imageUrl: '/images/ads/island-relocation.jpg',
      mediaType: 1,
      status: AdvertisementStatus.ACTIVE,
      startsAt: daysFromNow(-9),
      endsAt: daysFromNow(45),
      budget: 950,
      deposits: [
        { id: 'seed-ledger-ad2-1', amount: 500, daysAgo: 9 },
        { id: 'seed-ledger-ad2-2', amount: 450, daysAgo: 2 },
      ],
      impressions: 34,
      clicks: 9,
    },
    {
      id: 'seed-ad-home-staging',
      advertiserId: advertiser.id,
      placementIds: [primaryPlacementId],
      videoIds: ['video-neighborhood-tour'],
      title: 'Aloha Coastal Home Staging Studio',
      description:
        'Elevate listing photography and shorten days on market with curated island furnishings for Honolulu homes.',
      destinationUrl: 'https://heyhomex.example/partners/aloha-staging',
      imageUrl: '/images/ads/home-staging-design.jpg',
      mediaType: 1,
      status: AdvertisementStatus.PENDING_REVIEW,
      startsAt: daysFromNow(2),
      endsAt: daysFromNow(35),
      budget: 500,
      deposits: [{ id: 'seed-ledger-ad3-1', amount: 500, daysAgo: 1 }],
      impressions: 0,
      clicks: 0,
    },
    {
      id: 'seed-ad-condo-insurance',
      advertiserId: advertiser.id,
      placementIds: [directoryPlacementId],
      videoIds: [],
      title: 'Pacific Condo & Hurricane Coverage Review',
      description:
        'Fast HO-6 condo insurance quotes designed specifically for Honolulu high-rises and coastal residences.',
      destinationUrl: 'https://heyhomex.example/partners/pacific-coverage',
      imageUrl: '/images/properties/downtown-investment-condo.jpg',
      mediaType: 1,
      status: AdvertisementStatus.PAUSED,
      startsAt: daysFromNow(-18),
      endsAt: daysFromNow(20),
      budget: 400,
      deposits: [{ id: 'seed-ledger-ad4-1', amount: 400, daysAgo: 18 }],
      impressions: 18,
      clicks: 4,
    },
    {
      id: 'seed-ad-hawaii-solar',
      advertiserId: sarahAdvertiser.id,
      placementIds: [primaryPlacementId, videoPlacementId],
      videoIds: ['video-waikiki-condo-roi'],
      title: 'Hawaii Solar + Battery Backup Rebate Guide',
      description:
        'Cut Oahu electric bills with turnkey rooftop PV installation and Hawaii clean-energy tax incentives.',
      destinationUrl: 'https://heyhomex.example/partners/hawaii-solar',
      imageUrl: '/images/ads/solar-hawaii-homes.jpg',
      mediaType: 1,
      status: AdvertisementStatus.ACTIVE,
      startsAt: daysFromNow(-7),
      endsAt: daysFromNow(40),
      budget: 850,
      deposits: [
        { id: 'seed-ledger-ad5-1', amount: 450, daysAgo: 7 },
        { id: 'seed-ledger-ad5-2', amount: 400, daysAgo: 3 },
      ],
      impressions: 26,
      clicks: 7,
    },
    {
      id: 'seed-ad-escrow-spring-promo',
      advertiserId: sarahAdvertiser.id,
      placementIds: [sidebarPlacementId],
      videoIds: [],
      title: 'Pacific Escrow Fast-Close Title Review',
      description:
        'Streamlined Hawaii title search and digital closing coordination for residential and investment purchases.',
      destinationUrl: 'https://heyhomex.example/partners/pacific-escrow',
      imageUrl: '/images/cms/escrow-compliance-docs.jpg',
      mediaType: 1,
      status: AdvertisementStatus.EXPIRED,
      startsAt: daysFromNow(-45),
      endsAt: daysFromNow(-5),
      budget: 350,
      deposits: [{ id: 'seed-ledger-ad6-1', amount: 350, daysAgo: 45 }],
      impressions: 16,
      clicks: 3,
    },
  ];

  for (const camp of campaignsData) {
    const saved = await prisma.advertisement.upsert({
      where: { id: camp.id },
      update: {
        advertiserId: camp.advertiserId,
        placementId: camp.placementIds[0],
        title: camp.title,
        description: camp.description,
        destinationUrl: camp.destinationUrl,
        imageUrl: camp.imageUrl,
        mediaType: camp.mediaType,
        chargeForImpression: true,
        chargeForClick: true,
        status: camp.status,
        startsAt: camp.startsAt,
        endsAt: camp.endsAt,
        budget: camp.budget,
        deletedAt: null,
      },
      create: {
        id: camp.id,
        advertiserId: camp.advertiserId,
        placementId: camp.placementIds[0],
        title: camp.title,
        description: camp.description,
        destinationUrl: camp.destinationUrl,
        imageUrl: camp.imageUrl,
        mediaType: camp.mediaType,
        chargeForImpression: true,
        chargeForClick: true,
        status: camp.status,
        startsAt: camp.startsAt,
        endsAt: camp.endsAt,
        budget: camp.budget,
      },
    });
    for (const [idx, placementId] of camp.placementIds.entries()) {
      await prisma.advertisementPlacement.upsert({
        where: {
          advertisementId_placementId: { advertisementId: saved.id, placementId },
        },
        update: { displayOrder: idx + 1, active: true },
        create: {
          advertisementId: saved.id,
          placementId,
          displayOrder: idx + 1,
          active: true,
        },
      });
    }
    for (const [idx, videoId] of camp.videoIds.entries()) {
      await prisma.advertisementVideo.upsert({
        where: {
          advertisementId_videoId: { advertisementId: saved.id, videoId },
        },
        update: { displayTime: 10 + idx * 5, displayOrder: idx + 1, active: true },
        create: {
          advertisementId: saved.id,
          videoId,
          displayTime: 10 + idx * 5,
          displayOrder: idx + 1,
          active: true,
        },
      });
    }
    for (const dep of camp.deposits) {
      await prisma.advertisementLedger.upsert({
        where: { id: dep.id },
        update: {
          advertisementId: saved.id,
          type: 'credit',
          action: 'deposit',
          amount: dep.amount,
          providerReference: `ref_${dep.id}`,
          createdAt: daysFromNow(-dep.daysAgo),
        },
        create: {
          id: dep.id,
          advertisementId: saved.id,
          type: 'credit',
          action: 'deposit',
          amount: dep.amount,
          providerReference: `ref_${dep.id}`,
          createdAt: daysFromNow(-dep.daysAgo),
        },
      });
    }
    if (camp.impressions > 0 || camp.clicks > 0) {
      const eventPrefix =
        camp.id === 'reviewer-dashboard-ad' ? 'reviewer' : camp.id;
      const events = [
        ...Array.from({ length: camp.impressions }, (_, idx) => ({
          id: `${eventPrefix}-impression-${idx + 1}`,
          advertisementId: saved.id,
          type: 'impression',
          createdAt: new Date(
            Date.now() - Math.floor((idx * 7 * 24) / Math.max(camp.impressions, 1)) * 60 * 60 * 1000,
          ),
        })),
        ...Array.from({ length: camp.clicks }, (_, idx) => ({
          id: `${eventPrefix}-click-${idx + 1}`,
          advertisementId: saved.id,
          type: 'click',
          createdAt: new Date(
            Date.now() - Math.floor((idx * 6 * 24) / Math.max(camp.clicks, 1)) * 60 * 60 * 1000,
          ),
        })),
      ];
      await prisma.advertisementEvent.createMany({
        data: events,
        skipDuplicates: true,
      });
    }
  }

  // 13. Navigation Menus (Preserving exact IDs required by admin-menu-builders.e2e-spec.ts!)
  const primaryMenuPosition = await prisma.frontendMenuPosition.upsert({
    where: { slug: 'primary-navigation' },
    update: { name: 'Primary navigation', serials: 1, active: true, deletedAt: null },
    create: { name: 'Primary navigation', slug: 'primary-navigation', serials: 1, active: true },
  });
  const footerMenuPosition = await prisma.frontendMenuPosition.upsert({
    where: { slug: 'footer-navigation' },
    update: { name: 'Footer navigation', serials: 2, active: true, deletedAt: null },
    create: { name: 'Footer navigation', slug: 'footer-navigation', serials: 2, active: true },
  });

  const adminMenuNodes = [
    {
      id: 'admin-menu-dashboard',
      nodeName: 'Dashboard',
      routeName: '/admin-panel/user-analytics',
      routeLocation: 'user-analytics',
      parentId: null,
      icon: 'fas fa-chart-line',
      serials: 0,
    },
    {
      id: 'admin-menu-user-management',
      nodeName: 'User management',
      routeName: null,
      routeLocation: 'users',
      parentId: null,
      icon: 'fas fa-users',
      serials: 1,
    },
    {
      id: 'admin-menu-users',
      nodeName: 'Users',
      routeName: '/admin-panel/users',
      routeLocation: 'users',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-user-group',
      serials: 0,
    },
    {
      id: 'admin-menu-agent-advertiser',
      nodeName: 'Agent & Advertiser',
      routeName: '/admin-panel/agent-advertiser',
      routeLocation: 'panel-users',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-address-card',
      serials: 1,
    },
    {
      id: 'admin-menu-registrations',
      nodeName: 'Registrations',
      routeName: '/admin-panel/registrations',
      routeLocation: 'registrations',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-user-plus',
      serials: 2,
    },
    {
      id: 'admin-menu-marketplace',
      nodeName: 'Marketplace',
      routeName: null,
      routeLocation: 'properties',
      parentId: null,
      icon: 'fas fa-house-chimney',
      serials: 2,
    },
    {
      id: 'admin-menu-properties',
      nodeName: 'Properties',
      routeName: '/admin-panel/properties',
      routeLocation: 'properties',
      parentId: 'admin-menu-marketplace',
      icon: 'fas fa-building',
      serials: 0,
    },
    {
      id: 'admin-menu-videos',
      nodeName: 'Videos',
      routeName: '/admin-panel/videos',
      routeLocation: 'videos',
      parentId: 'admin-menu-marketplace',
      icon: 'fas fa-film',
      serials: 1,
    },
    {
      id: 'admin-menu-advertising',
      nodeName: 'Advertising',
      routeName: null,
      routeLocation: 'advertisements',
      parentId: null,
      icon: 'fas fa-bullhorn',
      serials: 3,
    },
    {
      id: 'admin-menu-campaigns',
      nodeName: 'Campaigns',
      routeName: '/admin-panel/advertisements',
      routeLocation: 'advertisements',
      parentId: 'admin-menu-advertising',
      icon: 'fas fa-rectangle-ad',
      serials: 0,
    },
    {
      id: 'admin-menu-ad-placements',
      nodeName: 'Ad Placements',
      routeName: '/admin-panel/ads-places',
      routeLocation: 'ads-places',
      parentId: 'admin-menu-advertising',
      icon: 'fas fa-table-columns',
      serials: 1,
    },
    {
      id: 'admin-menu-billing',
      nodeName: 'Billing & Plans',
      routeName: '/admin-panel/subscriptions',
      routeLocation: 'subscriptions',
      parentId: null,
      icon: 'fas fa-credit-card',
      serials: 4,
    },
  ];
  for (const node of adminMenuNodes) {
    await prisma.adminMenuItem.upsert({
      where: { id: node.id },
      update: { ...node, active: true },
      create: { ...node, active: true },
    });
  }

  const frontendMenuNodes = [
    {
      id: 'frontend-menu-home',
      positionId: primaryMenuPosition.id,
      menuName: 'Home',
      path: '/',
      svgIcon: '/svg/dashboard/home_logo.svg',
      linkType: 'internal',
      icon: 'fas fa-house',
      parentId: null,
      serials: 0,
    },
    {
      id: 'frontend-menu-discover',
      positionId: primaryMenuPosition.id,
      menuName: 'Discover',
      path: '/search',
      svgIcon: '/svg/dashboard/home_logo.svg',
      linkType: 'internal',
      icon: 'fas fa-compass',
      parentId: null,
      serials: 1,
    },
    {
      id: 'frontend-menu-privacy',
      positionId: primaryMenuPosition.id,
      menuName: 'Privacy',
      path: '/privacy-policy',
      svgIcon: '/svg/dashboard/home_logo.svg',
      linkType: 'internal',
      icon: 'fas fa-shield-halved',
      parentId: 'frontend-menu-discover',
      serials: 0,
    },
    {
      id: 'frontend-menu-agents',
      positionId: primaryMenuPosition.id,
      menuName: 'Agents',
      path: '/kamaina/agents',
      svgIcon: '/svg/dashboard/home_logo.svg',
      linkType: 'internal',
      icon: 'fas fa-user-tie',
      parentId: 'frontend-menu-discover',
      serials: 1,
    },
    {
      id: 'frontend-menu-videos',
      positionId: primaryMenuPosition.id,
      menuName: 'Videos',
      path: '/kamaina/videos',
      svgIcon: '/svg/dashboard/home_logo.svg',
      linkType: 'internal',
      icon: 'fas fa-circle-play',
      parentId: null,
      serials: 2,
    },
    {
      id: 'frontend-menu-footer-search',
      positionId: footerMenuPosition.id,
      menuName: 'Explore Listings',
      path: '/search',
      svgIcon: null,
      linkType: 'internal',
      icon: 'fas fa-magnifying-glass',
      parentId: null,
      serials: 0,
    },
    {
      id: 'frontend-menu-footer-privacy',
      positionId: footerMenuPosition.id,
      menuName: 'Privacy Policy',
      path: '/privacy-policy',
      svgIcon: null,
      linkType: 'internal',
      icon: 'fas fa-shield-halved',
      parentId: null,
      serials: 1,
    },
    {
      id: 'frontend-menu-footer-terms',
      positionId: footerMenuPosition.id,
      menuName: 'Terms & Conditions',
      path: '/terms-and-conditions',
      svgIcon: null,
      linkType: 'internal',
      icon: 'fas fa-file-contract',
      parentId: null,
      serials: 2,
    },
  ];
  for (const item of frontendMenuNodes) {
    await prisma.frontendMenuItem.upsert({
      where: { id: item.id },
      update: { ...item, externalUrl: null, image: null, active: true },
      create: { ...item, externalUrl: null, image: null, active: true },
    });
  }

  // 14. Profile Questions (4 rich profile questions)
  const profileQuestions = [
    {
      id: 'reviewer-profile-question-home-goal',
      title: 'What best describes your current home goal?',
      answers: ['Buy a home', 'Sell a property', 'Explore the market'],
    },
    {
      id: 'seed-profile-question-timeline',
      title: 'What is your ideal move-in or acquisition timeline?',
      answers: [
        'Within 30 days',
        '1 to 3 months',
        '3 to 6 months',
        '6+ months / Planning ahead',
      ],
    },
    {
      id: 'seed-profile-question-island',
      title: 'Which Hawaiian island are you focusing on?',
      answers: ['Oahu', 'Maui', 'Hawaii Island (Big Island)', 'Kauai'],
    },
    {
      id: 'seed-profile-question-must-have',
      title: 'Which feature matters most in your next property?',
      answers: [
        'Ocean or mountain views',
        'Owned rooftop solar & AC',
        'Walkable beaches and schools',
      ],
    },
  ];
  for (const pq of profileQuestions) {
    await prisma.profileQuestion.upsert({
      where: { id: pq.id },
      update: {
        title: pq.title,
        active: true,
        deletedAt: null,
        answers: {
          deleteMany: {},
          create: pq.answers.map((answerText, sortOrder) => ({
            answerText,
            sortOrder,
          })),
        },
      },
      create: {
        id: pq.id,
        title: pq.title,
        active: true,
        answers: {
          create: pq.answers.map((answerText, sortOrder) => ({
            answerText,
            sortOrder,
          })),
        },
      },
    });
  }

  // 15. SEO Metas, Email Subscribers, Feedbacks
  for (const meta of SEED_SEO_METAS) {
    await prisma.seoMeta.upsert({
      where: { slug: meta.slug },
      update: {
        title: meta.title,
        description: meta.description,
        ogTitle: meta.ogTitle,
        ogDescription: meta.ogDescription,
        ogImage: meta.ogImage,
        ogImageAlt: meta.ogImageAlt,
        ogUrl: meta.ogUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        twitterCard: 'summary_large_image',
        twitterTitle: meta.ogTitle,
        twitterSite: '@heyhomex',
        twitterDescription: meta.ogDescription,
        twitterImage: meta.ogImage,
        twitterImageAlt: meta.ogImageAlt,
        twitterCreator: '@heyhomex',
        keywords: meta.keywords,
        robots: 'index, follow',
        author: 'HeyHomex',
        publisher: 'HeyHomex',
        canonical: meta.ogUrl,
        active: true,
        deletedAt: null,
      },
      create: {
        slug: meta.slug,
        title: meta.title,
        description: meta.description,
        ogTitle: meta.ogTitle,
        ogDescription: meta.ogDescription,
        ogImage: meta.ogImage,
        ogImageAlt: meta.ogImageAlt,
        ogUrl: meta.ogUrl,
        ogType: 'website',
        ogLocale: 'en_US',
        twitterCard: 'summary_large_image',
        twitterTitle: meta.ogTitle,
        twitterSite: '@heyhomex',
        twitterDescription: meta.ogDescription,
        twitterImage: meta.ogImage,
        twitterImageAlt: meta.ogImageAlt,
        twitterCreator: '@heyhomex',
        keywords: meta.keywords,
        robots: 'index, follow',
        author: 'HeyHomex',
        publisher: 'HeyHomex',
        canonical: meta.ogUrl,
        active: true,
      },
    });
  }

  const subscribersData = [
    { email: 'reviewer@heyhomex.example', active: true, daysAgo: 90 },
    { email: 'aloha.family@heyhomex.example', active: true, daysAgo: 62 },
    { email: 'kailua.buyer@heyhomex.example', active: true, daysAgo: 48 },
    { email: 'pearlharbor.pcs@heyhomex.example', active: true, daysAgo: 35 },
    { email: 'honolulu.investor@heyhomex.example', active: true, daysAgo: 28 },
    { email: 'maui.coastal@heyhomex.example', active: true, daysAgo: 21 },
    { email: 'kapolei.solar@heyhomex.example', active: true, daysAgo: 15 },
    { email: 'waikiki.rentals@heyhomex.example', active: true, daysAgo: 9 },
    { email: 'northshore.living@heyhomex.example', active: true, daysAgo: 4 },
    { email: 'past.subscriber@heyhomex.example', active: false, daysAgo: 140 },
  ];
  for (const sub of subscribersData) {
    await prisma.emailSubscriber.upsert({
      where: { email: sub.email },
      update: {
        subscribedAt: daysFromNow(-sub.daysAgo),
        expiresAt: daysFromNow(sub.active ? 365 - sub.daysAgo : -15),
        active: sub.active,
      },
      create: {
        email: sub.email,
        subscribedAt: daysFromNow(-sub.daysAgo),
        expiresAt: daysFromNow(sub.active ? 365 - sub.daysAgo : -15),
        active: sub.active,
      },
    });
  }

  const feedbacksData = [
    {
      id: 'reviewer-feedback-island-search',
      name: 'Jordan Reviewer',
      email: 'jordan.reviewer@heyhomex.example',
      subject: 'Map search experience',
      message:
        'The neighborhood filters are clear and the map-to-card workflow is easy to follow.',
      images: [
        '/images/properties/ocean-view-modern-retreat.jpg',
        '/images/home/background.png',
      ],
    },
    {
      id: 'seed-feedback-kailua-gallery',
      name: 'Keoni Aloha',
      email: 'keoni.kamaina@heyhomex.local',
      subject: 'Property photo galleries look great',
      message:
        'Viewing interior photos alongside the Kailua exterior made shortlisting homes much faster.',
      images: [
        '/images/properties/quiet-kailua-family-home.jpg',
        '/images/interiors/living-ocean.jpg',
      ],
    },
    {
      id: 'seed-feedback-pcs-videos',
      name: 'Marcus Thompson',
      email: 'marcus.military@heyhomex.local',
      subject: 'Request for Schofield Barracks tour video',
      message:
        'The Pearl Harbor PCS video was super helpful—would love a similar breakdown for Wahiawa and Mililani.',
      images: ['/images/videos/military-pcs-hawaii.jpg'],
    },
    {
      id: 'seed-feedback-condo-roi',
      name: 'Elena Rodriguez',
      email: 'elena.investor@heyhomex.local',
      subject: 'HOA fee sorting suggestion',
      message:
        'Would be awesome to sort Honolulu condo search results by monthly HOA fee in a future release.',
      images: ['/images/properties/downtown-investment-condo.jpg'],
    },
    {
      id: 'seed-feedback-agent-calendar',
      name: 'Noelani Kahananui',
      email: 'noelani.agent@heyhomex.local',
      subject: 'Smooth lead-to-calendar workflow',
      message:
        'Tracking buyer tours from NEW through TOUR_SCHEDULED keeps our Windward team organized.',
      images: ['/images/properties/kaneohe-bayview-home.jpg'],
    },
    {
      id: 'seed-feedback-ad-ledger',
      name: 'Sarah Akana',
      email: 'sarah.advertiser@heyhomex.local',
      subject: 'Transparent campaign ledger',
      message:
        'Seeing every impression and click debit right next to deposits makes budget tracking effortless.',
      images: ['/images/ads/solar-hawaii-homes.jpg'],
    },
  ];
  for (const fb of feedbacksData) {
    await prisma.feedback.upsert({
      where: { id: fb.id },
      update: {
        name: fb.name,
        email: fb.email,
        subject: fb.subject,
        message: fb.message,
        images: {
          deleteMany: {},
          create: fb.images.map((url, sortOrder) => ({ url, sortOrder })),
        },
      },
      create: {
        id: fb.id,
        name: fb.name,
        email: fb.email,
        subject: fb.subject,
        message: fb.message,
        images: {
          create: fb.images.map((url, sortOrder) => ({ url, sortOrder })),
        },
      },
    });
  }

  // 16. CMS Categories & CMS Content (12 categories, 16 rich items across Event, News, Portfolio, Tutorial)
  const cmsCategoryIds = new Map<string, string>();
  for (const cat of SEED_CMS_CATEGORIES) {
    const saved = await prisma.cmsCategory.upsert({
      where: { type_slug: { type: cat.type, slug: cat.slug } },
      update: {
        title: cat.title,
        description: cat.description,
        active: true,
        deletedAt: null,
      },
      create: { ...cat, active: true },
    });
    cmsCategoryIds.set(`${cat.type}:${cat.slug}`, saved.id);
  }
  const cmsCatId = (type: CmsCategoryType, slug: string) =>
    cmsCategoryIds.get(`${type}:${slug}`)!;
  const year2026Id = optionId(CmsOptionType.YEAR, '2026');

  for (const ev of SEED_CMS_CONTENT.events) {
    const savedEvent = await prisma.cmsContent.upsert({
      where: { type_slug: { type: CmsContentType.EVENT, slug: ev.slug } },
      update: {
        title: ev.title,
        categoryId: cmsCatId(CmsCategoryType.EVENT, ev.categorySlug),
        photo: ev.photo,
        description: ev.description,
        active: true,
        deletedAt: null,
      },
      create: {
        type: CmsContentType.EVENT,
        title: ev.title,
        slug: ev.slug,
        categoryId: cmsCatId(CmsCategoryType.EVENT, ev.categorySlug),
        photo: ev.photo,
        description: ev.description,
        active: true,
      },
    });
    await prisma.cmsEventDetail.deleteMany({
      where: { contentId: savedEvent.id, id: { not: ev.sessionId } },
    });
    await prisma.cmsEventDetail.upsert({
      where: { id: ev.sessionId },
      update: {
        contentId: savedEvent.id,
        yearId: year2026Id,
        venue: ev.venue,
        startDate: new Date(ev.startDate),
        endDate: new Date(ev.endDate),
        active: true,
      },
      create: {
        id: ev.sessionId,
        contentId: savedEvent.id,
        yearId: year2026Id,
        venue: ev.venue,
        startDate: new Date(ev.startDate),
        endDate: new Date(ev.endDate),
        active: true,
      },
    });
  }

  for (const item of SEED_CMS_CONTENT.news) {
    await prisma.cmsContent.upsert({
      where: { type_slug: { type: CmsContentType.NEWS, slug: item.slug } },
      update: {
        title: item.title,
        categoryId: cmsCatId(CmsCategoryType.NEWS, item.categorySlug),
        photo: item.photo,
        thumbnailImage: item.thumbnailImage,
        body: item.body,
        active: true,
        onHeadline: item.onHeadline,
        seoEnabled: true,
        seo: item.seo,
        deletedAt: null,
      },
      create: {
        type: CmsContentType.NEWS,
        title: item.title,
        slug: item.slug,
        categoryId: cmsCatId(CmsCategoryType.NEWS, item.categorySlug),
        photo: item.photo,
        thumbnailImage: item.thumbnailImage,
        body: item.body,
        active: true,
        onHeadline: item.onHeadline,
        seoEnabled: true,
        seo: item.seo,
      },
    });
  }

  for (const item of SEED_CMS_CONTENT.portfolios) {
    await prisma.cmsContent.upsert({
      where: { type_slug: { type: CmsContentType.PORTFOLIO, slug: item.slug } },
      update: {
        title: item.title,
        categoryId: cmsCatId(CmsCategoryType.PORTFOLIO, item.categorySlug),
        photo: item.photo,
        description: item.description,
        clientName: item.clientName,
        projectUrl: item.projectUrl,
        completionDate: new Date(item.completionDate),
        technologies: item.technologies,
        active: true,
        deletedAt: null,
      },
      create: {
        type: CmsContentType.PORTFOLIO,
        title: item.title,
        slug: item.slug,
        categoryId: cmsCatId(CmsCategoryType.PORTFOLIO, item.categorySlug),
        photo: item.photo,
        description: item.description,
        clientName: item.clientName,
        projectUrl: item.projectUrl,
        completionDate: new Date(item.completionDate),
        technologies: item.technologies,
        active: true,
      },
    });
  }

  for (const item of SEED_CMS_CONTENT.tutorials) {
    await prisma.cmsContent.upsert({
      where: { type_slug: { type: CmsContentType.TUTORIAL, slug: item.slug } },
      update: {
        title: item.title,
        categoryId: cmsCatId(CmsCategoryType.TUTORIAL, item.categorySlug),
        coverPhoto: item.coverPhoto,
        embedCode: item.embedCode,
        active: true,
        deletedAt: null,
      },
      create: {
        type: CmsContentType.TUTORIAL,
        title: item.title,
        slug: item.slug,
        categoryId: cmsCatId(CmsCategoryType.TUTORIAL, item.categorySlug),
        coverPhoto: item.coverPhoto,
        embedCode: item.embedCode,
        active: true,
      },
    });
  }

  // 17. Compliances (preserving exact reviewer Compliance invariants for admin-compliances.e2e-spec.ts, fixing portrait image -> escrow docs!)
  const compliancesData = [
    {
      slug: 'property-buyer-readiness-review',
      title: 'Property Buyer Readiness Review',
      description:
        'A structured document, title, disclosure, and financing readiness review for Hawaii property buyers.',
      images: '/images/cms/escrow-compliance-docs.jpg',
      icon: 'fas fa-file-shield',
      color: '7b61ff',
      totalPrice: 349,
      details: [
        {
          id: 'reviewer-compliance-document-check',
          title: 'Buyer document check',
          details:
            'Review identity, financing, and proof-of-funds documents against the readiness checklist.',
          price: 149,
        },
        {
          id: 'reviewer-compliance-title-review',
          title: 'Title and disclosure review',
          details:
            'Organize title, seller-disclosure, and inspection records for specialist review.',
          price: 200,
        },
      ],
    },
    {
      slug: 'hawaii-condo-hoa-compliance-audit',
      title: 'Hawaii Condo HOA & Reserve Audit',
      description:
        'Deep-dive review of Honolulu condo association financials, reserve studies, house rules, and special assessments.',
      images: '/images/properties/downtown-investment-condo.jpg',
      icon: 'fas fa-building-shield',
      color: '2563eb',
      totalPrice: 425,
      details: [
        {
          id: 'seed-compliance-hoa-budget',
          title: 'Association reserve & budget audit',
          details:
            'Verify reserve funding levels, insurance deductibles, and upcoming capital projects.',
          price: 225,
        },
        {
          id: 'seed-compliance-hoa-rules',
          title: 'Rental & pet bylaw verification',
          details:
            'Confirm minimum lease durations, VA approval status, and owner-occupancy policies.',
          price: 200,
        },
      ],
    },
    {
      slug: 'va-loan-pcs-closing-package',
      title: 'VA Loan & PCS Closing Verification',
      description:
        'Tailored verification bundle for active-duty military buyers purchasing fee-simple homes on Oahu.',
      images: '/images/properties/kapolei-modern-suburban.jpg',
      icon: 'fas fa-shield-halved',
      color: '0f9f74',
      totalPrice: 295,
      details: [
        {
          id: 'seed-compliance-va-coe',
          title: 'COE & BAH budget alignment',
          details:
            'Cross-check Certificate of Eligibility and lender disclosures prior to offer submission.',
          price: 120,
        },
        {
          id: 'seed-compliance-va-termite',
          title: 'Termite & MPR inspection readiness',
          details:
            'Coordinate Hawaii termite inspection and VA Minimum Property Requirement sign-offs.',
          price: 175,
        },
      ],
    },
    {
      slug: 'island-seller-disclosure-prep',
      title: 'Island Seller Disclosure & Solar Prep',
      description:
        'Pre-listing compliance package organizing Hawaii seller disclosures, PV solar permits, and boundary staking.',
      images: '/images/ads/solar-hawaii-homes.jpg',
      icon: 'fas fa-clipboard-check',
      color: 'd97706',
      totalPrice: 480,
      details: [
        {
          id: 'seed-compliance-seller-permits',
          title: 'Permit & solar lien check',
          details:
            'Verify county building permits and owned-vs-leased PV system documentation.',
          price: 240,
        },
        {
          id: 'seed-compliance-seller-survey',
          title: 'Survey & disclosure binder',
          details:
            'Compile Hawaii Seller’s Real Property Disclosure Statement and shoreline/flood records.',
          price: 240,
        },
      ],
    },
  ];
  for (const comp of compliancesData) {
    const saved = await prisma.compliance.upsert({
      where: { slug: comp.slug },
      update: {
        title: comp.title,
        description: comp.description,
        images: comp.images,
        icon: comp.icon,
        color: comp.color,
        totalPrice: comp.totalPrice,
        active: true,
        deletedAt: null,
      },
      create: {
        slug: comp.slug,
        title: comp.title,
        description: comp.description,
        images: comp.images,
        icon: comp.icon,
        color: comp.color,
        totalPrice: comp.totalPrice,
        active: true,
      },
    });
    const detailIds = comp.details.map(({ id }) => id);
    await prisma.complianceDetail.deleteMany({
      where: { complianceId: saved.id, id: { notIn: detailIds } },
    });
    for (const [sortOrder, detail] of comp.details.entries()) {
      await prisma.complianceDetail.upsert({
        where: { id: detail.id },
        update: {
          complianceId: saved.id,
          title: detail.title,
          details: detail.details,
          price: detail.price,
          active: true,
          sortOrder,
        },
        create: {
          id: detail.id,
          complianceId: saved.id,
          title: detail.title,
          details: detail.details,
          price: detail.price,
          active: true,
          sortOrder,
        },
      });
    }
  }

  // 18. FAQs (4 categories, 12 Q&As)
  for (const faqCat of SEED_FAQS) {
    const savedCat = await prisma.faqCategory.upsert({
      where: { slug: faqCat.categorySlug },
      update: {
        name: faqCat.categoryName,
        sortOrder: faqCat.sortOrder,
        active: true,
        deletedAt: null,
      },
      create: {
        slug: faqCat.categorySlug,
        name: faqCat.categoryName,
        sortOrder: faqCat.sortOrder,
        active: true,
      },
    });
    for (const [sortOrder, item] of faqCat.items.entries()) {
      const existing = await prisma.faq.findFirst({
        where: { categoryId: savedCat.id, question: item.question },
      });
      if (existing) {
        await prisma.faq.update({
          where: { id: existing.id },
          data: { answer: item.answer, sortOrder, active: true, deletedAt: null },
        });
      } else {
        await prisma.faq.create({
          data: {
            categoryId: savedCat.id,
            question: item.question,
            answer: item.answer,
            sortOrder,
            active: true,
          },
        });
      }
    }
  }

  // 19. Notifications (18 rich notifications across every persona & status!)
  const notificationsData = [
    {
      id: 'reviewer-notification-citizen',
      userId: citizen.id,
      type: NotificationType.LISTING,
      title: 'A saved property changed price',
      message: 'Ocean View Modern Retreat has a new asking price.',
      link: '/kamaina/favorites',
      readAt: null,
    },
    {
      id: 'seed-notif-citizen-2',
      userId: citizen.id,
      type: NotificationType.LEAD,
      title: 'New tour inquiry on Ocean View Modern Retreat',
      message: 'Jordan Blake requested a Saturday morning walkthrough.',
      link: '/agent/leads/reviewer-tour-lead',
      readAt: null,
    },
    {
      id: 'seed-notif-citizen-3',
      userId: citizen.id,
      type: NotificationType.LEAD,
      title: 'Tour confirmed for Mililani Garden Residence',
      message: 'Keoni Aloha confirmed a 2:00 PM HST showing.',
      link: '/agent/leads/seed-lead-02',
      readAt: null,
    },
    {
      id: 'seed-notif-citizen-4',
      userId: citizen.id,
      type: NotificationType.SUBSCRIPTION,
      title: 'Citizen Plus membership active',
      message: 'Your monthly plan includes 3 daily Lifestyle Fit Reports.',
      link: '/kamaina/subscription',
      readAt: daysFromNow(-5),
    },
    {
      id: 'reviewer-notification-admin',
      userId: admin.id,
      type: NotificationType.LISTING,
      title: 'New listing awaiting review',
      message: 'Ewa Beach Coastal Residence is ready for moderation.',
      link: '/admin-panel/properties',
      readAt: null,
    },
    {
      id: 'seed-notif-admin-2',
      userId: admin.id,
      type: NotificationType.ADVERTISEMENT,
      title: 'Ad campaign awaiting approval',
      message: 'Aloha Coastal Home Staging Studio was submitted for review.',
      link: '/admin-panel/advertisements',
      readAt: null,
    },
    {
      id: 'seed-notif-admin-3',
      userId: admin.id,
      type: NotificationType.SYSTEM,
      title: 'New member registration pending',
      message: 'Chloe Morales registered as a Kamaʻaina buyer.',
      link: '/admin-panel/registrations',
      readAt: null,
    },
    {
      id: 'seed-notif-admin-4',
      userId: admin.id,
      type: NotificationType.SUBSCRIPTION,
      title: 'Payment failed on advertiser renewal',
      message: 'Invoice HHX-2026-0011 for Sarah Akana requires follow-up.',
      link: '/admin-panel/payments',
      readAt: daysFromNow(-2),
    },
    {
      id: 'seed-notif-advertiser-1',
      userId: advertiser.id,
      type: NotificationType.ADVERTISEMENT,
      title: 'Campaign milestone reached',
      message:
        'Island home financing consultation passed 40 impressions with an 26% CTR.',
      link: '/advertisers/advertisements',
      readAt: null,
    },
    {
      id: 'seed-notif-advertiser-2',
      userId: advertiser.id,
      type: NotificationType.ADVERTISEMENT,
      title: 'Campaign submitted for admin review',
      message: 'Aloha Coastal Home Staging Studio is queued for approval.',
      link: '/advertisers/advertisements',
      readAt: null,
    },
    {
      id: 'seed-notif-advertiser-3',
      userId: advertiser.id,
      type: NotificationType.SUBSCRIPTION,
      title: 'Ad budget deposit recorded',
      message: '$600.00 credit added to Island home financing consultation.',
      link: '/advertisers/subscription',
      readAt: daysFromNow(-4),
    },
    {
      id: 'seed-notif-leilani-1',
      userId: mlsAgent.id,
      type: NotificationType.LEAD,
      title: 'New Kailua open house request',
      message: 'Keoni Aloha requested a tour of Quiet Kailua Family Home.',
      link: '/agent/leads/seed-lead-07',
      readAt: null,
    },
    {
      id: 'seed-notif-kai-1',
      userId: homexAgent.id,
      type: NotificationType.LEAD,
      title: 'Investor requested HOA documents',
      message: 'Elena Rodriguez inquired about Downtown Investment Condo.',
      link: '/agent/leads/seed-lead-09',
      readAt: null,
    },
    {
      id: 'seed-notif-noelani-1',
      userId: noelaniAgent.id,
      type: NotificationType.LEAD,
      title: 'New Kaneohe Bayview RSVP',
      message: 'Keoni Aloha RSVP’d for your Kaneohe Bayview Retreat showing.',
      link: '/agent/leads/seed-lead-11',
      readAt: null,
    },
    {
      id: 'seed-notif-marcus-1',
      userId: marcusMilitary.id,
      type: NotificationType.LISTING,
      title: 'New solar-equipped listing in Kapolei',
      message: 'Kapolei Solar Family Home matches your Military PCS filters.',
      link: '/military/property/kapolei-solar-family-home',
      readAt: null,
    },
    {
      id: 'seed-notif-elena-1',
      userId: elenaInvestor.id,
      type: NotificationType.SYSTEM,
      title: 'New Honolulu condo ROI video published',
      message: 'Watch Waikiki & Kakaako Condo Cash-Flow Breakdown now.',
      link: '/investor/watch/video-waikiki-condo-roi',
      readAt: null,
    },
  ];
  for (const notif of notificationsData) {
    await prisma.notification.upsert({
      where: { id: notif.id },
      update: {
        userId: notif.userId,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        link: notif.link,
        readAt: notif.readAt,
      },
      create: notif,
    });
  }

  // 20. Seed Audit Logs (idempotent via fixed IDs)
  const auditLogsData = [
    {
      id: 'seed-audit-01',
      userId: admin.id,
      action: 'approve',
      entityType: 'Property',
      entityId: firstProperty.id,
      metadata: { status: 'PUBLISHED', city: 'Honolulu' },
    },
    {
      id: 'seed-audit-02',
      userId: admin.id,
      action: 'approve',
      entityType: 'Advertisement',
      entityId: 'reviewer-dashboard-ad',
      metadata: { status: 'ACTIVE' },
    },
    {
      id: 'seed-audit-03',
      userId: advertiser.id,
      action: 'deposit',
      entityType: 'Advertisement',
      entityId: 'reviewer-dashboard-ad',
      metadata: { amount: 600, provider: 'reviewer-demo' },
    },
    {
      id: 'seed-audit-04',
      userId: citizen.id,
      action: 'schedule',
      entityType: 'Lead',
      entityId: 'seed-lead-02',
      metadata: { status: 'TOUR_SCHEDULED' },
    },
    {
      id: 'seed-audit-05',
      userId: keoniKamaina.id,
      action: 'generate',
      entityType: 'LifestyleReport',
      entityId: kailuaProperty.id,
      metadata: { role: 'KAMAINA', fitScore: 94 },
    },
    {
      id: 'seed-audit-06',
      userId: marcusMilitary.id,
      action: 'generate',
      entityType: 'LifestyleReport',
      entityId: kapoleiProperty.id,
      metadata: { role: 'MILITARY', fitScore: 89 },
    },
  ];
  for (const log of auditLogsData) {
    await prisma.auditLog.upsert({
      where: { id: log.id },
      update: {
        userId: log.userId,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadata: log.metadata,
      },
      create: log,
    });
  }

  console.info(
    'Seeded HeyHomex rich Hawaii dataset (16 properties, 64 images, 17 users, 9 videos, 6 ad campaigns, full CMS & analytics).',
  );
};

main()
  .finally(async () => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
