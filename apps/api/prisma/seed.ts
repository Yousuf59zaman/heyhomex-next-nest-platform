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
  ListingType,
  MessageTemplateType,
  Prisma,
  PrismaClient,
  RoleSlug,
  SubscriptionStatus,
  UserStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required to seed');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const ensureUser = async ({
  email,
  firstName,
  lastName,
  currentRole,
  roles,
  phone,
  avatarUrl,
  profession = 'Real estate professional',
  bio,
  coverImageUrl,
  otherPictures,
  profileVideos,
  licenseNumber,
  isRegisteredAgent = false,
  adminRoleId,
}: {
  email: string;
  firstName: string;
  lastName: string;
  currentRole: RoleSlug;
  roles: RoleSlug[];
  phone?: string;
  avatarUrl?: string;
  profession?: string;
  bio?: string;
  coverImageUrl?: string;
  otherPictures?: Prisma.InputJsonValue;
  profileVideos?: Prisma.InputJsonValue;
  licenseNumber?: string;
  isRegisteredAgent?: boolean;
  adminRoleId?: string;
}) => {
  const passwordHash = await hash('Reviewer123!', 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      firstName,
      lastName,
      currentRole,
      passwordHash,
      onboardingComplete: true,
      emailVerifiedAt: new Date(),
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
      status: UserStatus.ACTIVE,
      deletedAt: null,
    },
    create: {
      email,
      firstName,
      lastName,
      currentRole,
      passwordHash,
      onboardingComplete: true,
      emailVerifiedAt: new Date(),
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
  const administratorRole = await prisma.adminRole.upsert({
    where: { normalizedName: 'administrator' },
    update: {
      roleName: 'Administrator',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-admin-role',
      roleName: 'Administrator',
      normalizedName: 'administrator',
      active: true,
    },
  });
  const cmsManagerRole = await prisma.adminRole.upsert({
    where: { normalizedName: 'cms manager' },
    update: {
      roleName: 'CMS Manager',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-cms-manager-role',
      roleName: 'CMS Manager',
      normalizedName: 'cms manager',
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
  await prisma.adminRolePermission.deleteMany({
    where: { roleId: { in: [administratorRole.id, cmsManagerRole.id] } },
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
        .filter((nodeKey) =>
          [
            'dashboard',
            'content-management',
            'site-content',
            'configuration',
          ].some(
            (prefix) =>
              nodeKey === prefix ||
              (prefix === 'content-management' &&
                [
                  'videos',
                  'video-categories',
                  'events',
                  'news',
                  'portfolios',
                  'tutorials',
                  'faqs',
                  'panel-questions',
                ].includes(nodeKey)) ||
              (prefix === 'site-content' &&
                [
                  'features',
                  'trusted-brands',
                  'partners',
                  'release-notes',
                  'social-links',
                ].includes(nodeKey)) ||
              (prefix === 'configuration' &&
                [
                  'reference-data',
                  'frontend-menu',
                  'seo-metas',
                  'message-templates',
                  'feedback',
                  'subscribers',
                ].includes(nodeKey)),
          ),
        )
        .map((nodeKey) => ({
          roleId: cmsManagerRole.id,
          nodeKey,
          canView: true,
          canAdd: true,
          canEdit: true,
          canDelete: true,
        })),
    ],
  });
  const admin = await ensureUser({
    email: 'admin.reviewer@heyhomex.local',
    firstName: 'Morgan',
    lastName: 'Admin',
    currentRole: RoleSlug.ADMIN,
    roles: [RoleSlug.ADMIN, RoleSlug.CMS_MANAGER],
    adminRoleId: administratorRole.id,
  });
  await ensureUser({
    email: 'cms.client@heyhomex.local',
    firstName: 'Taylor',
    lastName: 'Content',
    currentRole: RoleSlug.CMS_MANAGER,
    roles: [RoleSlug.CMS_MANAGER],
    profession: 'CMS content manager',
    adminRoleId: cmsManagerRole.id,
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
    phone: '+1 808 555 0142',
    avatarUrl: '/images/agents/1.png',
    profession: 'HeyHomex residential advisor',
    bio: 'Avery helps island residents compare neighborhoods, understand the buying process, and choose homes that fit their everyday lifestyle. Every recommendation is grounded in practical local context and clear next steps.',
    coverImageUrl: '/images/agents/cover-placeholder.jpg',
    otherPictures: [
      '/images/agents/demo1.jpg',
      '/images/agents/demo2.jpg',
      '/images/agents/demo3.jpg',
    ],
    profileVideos: [
      {
        id: 'avery-island-introduction',
        title: 'Meet Avery and explore island living',
        url: '/video/HomeVideo.mp4',
        thumbnail: '/images/agents/demo2.jpg',
        duration: '0:22',
      },
    ],
    licenseNumber: 'HHX-RE-1024',
    isRegisteredAgent: true,
  });
  const mlsAgent = await ensureUser({
    email: 'leilani.agent@heyhomex.local',
    firstName: 'Leilani',
    lastName: 'Park',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    phone: '+1 808 555 0186',
    avatarUrl: '/images/agents/2.jpg',
    profession: 'MLS buyer representative',
    bio: 'Leilani specializes in clear, data-informed property searches for first-time buyers and relocating families across Oahu.',
    coverImageUrl: '/images/agents/cover-placeholder.jpg',
    otherPictures: ['/images/agents/demo2.jpg', '/images/agents/demo1.jpg'],
    licenseNumber: 'HI-MLS-2841',
    isRegisteredAgent: false,
  });
  const homexAgent = await ensureUser({
    email: 'kai.agent@heyhomex.local',
    firstName: 'Kai',
    lastName: 'Morgan',
    currentRole: RoleSlug.AGENT,
    roles: [RoleSlug.AGENT],
    phone: '+1 808 555 0197',
    avatarUrl: '/images/agents/demo1.jpg',
    profession: 'HeyHomex investment property advisor',
    bio: 'Kai works with local and remote investors to evaluate practical rental opportunities, neighborhood demand, and long-term ownership goals.',
    coverImageUrl: '/images/agents/cover-placeholder.jpg',
    otherPictures: ['/images/agents/demo3.jpg', '/images/agents/demo1.jpg'],
    licenseNumber: 'HHX-RE-3118',
    isRegisteredAgent: true,
  });
  const advertiser = await ensureUser({
    email: 'advertiser.reviewer@heyhomex.local',
    firstName: 'Jordan',
    lastName: 'Blake',
    currentRole: RoleSlug.ADVERTISER,
    roles: [RoleSlug.ADVERTISER],
  });

  const properties = [
    [
      'ocean-view-modern-retreat',
      'Ocean View Modern Retreat',
      'Honolulu',
      1280000,
      4,
      3,
      2460,
      '/images/dashboard/property1.jpg',
    ],
    [
      'quiet-kailua-family-home',
      'Quiet Kailua Family Home',
      'Kailua',
      895000,
      3,
      2,
      1780,
      '/images/dashboard/Rectangle_image.jpg',
    ],
    [
      'downtown-investment-condo',
      'Downtown Investment Condo',
      'Honolulu',
      625000,
      2,
      2,
      1100,
      '/images/dashboard/1.png',
    ],
    [
      'mililani-garden-residence',
      'Mililani Garden Residence',
      'Mililani',
      760000,
      3,
      2,
      1640,
      '/images/dashboard/2.png',
    ],
    [
      'waikiki-rental-opportunity',
      'Waikiki Rental Opportunity',
      'Waikiki',
      710000,
      2,
      1,
      920,
      '/images/dashboard/3.png',
    ],
    [
      'north-shore-island-home',
      'North Shore Island Home',
      'Haleiwa',
      1495000,
      4,
      3,
      2700,
      '/images/home/neighborhood1.jpg',
    ],
  ] as const;

  const listingAgents = [citizen, mlsAgent, homexAgent];

  for (const [
    slug,
    name,
    city,
    price,
    beds,
    baths,
    squareFeet,
    imageUrl,
  ] of properties) {
    const propertyIndex = properties.findIndex((item) => item[0] === slug);
    const listingAgent = listingAgents[propertyIndex % listingAgents.length];
    const property = await prisma.property.upsert({
      where: { slug },
      update: {
        name,
        city,
        price,
        beds,
        baths,
        squareFeet,
        status: ListingStatus.PUBLISHED,
        agentId: listingAgent.id,
      },
      create: {
        slug,
        name,
        description: `${name} combines practical island living with convenient access to neighborhood essentials.`,
        address: `${100 + properties.findIndex((item) => item[0] === slug)} Aloha Avenue`,
        city,
        state: 'HI',
        postalCode: '96815',
        price,
        beds,
        baths,
        squareFeet,
        category: price > 1000000 ? 'Luxury' : 'Residential',
        homeType: beds > 2 ? 'Single Family' : 'Condo',
        listingType: slug.includes('rental')
          ? ListingType.RENT
          : ListingType.SALE,
        status: ListingStatus.PUBLISHED,
        latitude:
          21.3069 + properties.findIndex((item) => item[0] === slug) * 0.02,
        longitude:
          -157.8583 - properties.findIndex((item) => item[0] === slug) * 0.015,
        featured: properties.findIndex((item) => item[0] === slug) < 2,
        publishedAt: new Date(),
        agentId: listingAgent.id,
      },
    });
    await prisma.propertyImage.deleteMany({
      where: { propertyId: property.id },
    });
    await prisma.propertyImage.create({
      data: {
        propertyId: property.id,
        url: imageUrl,
        altText: name,
        sortOrder: 0,
      },
    });
  }

  const firstProperty = await prisma.property.findUniqueOrThrow({
    where: { slug: properties[0][0] },
  });
  await prisma.favoriteProperty.upsert({
    where: {
      userId_propertyId: { userId: citizen.id, propertyId: firstProperty.id },
    },
    update: {},
    create: { userId: citizen.id, propertyId: firstProperty.id },
  });

  const videos = [
    [
      'video-market-guide',
      '2026 Oahu Market Guide',
      '/images/dashboard/video/1.png',
      '/video/HomePageVideo.mp4',
      '08:42',
      'Downtown Honolulu, HI',
      21.307,
      -157.858,
    ],
    [
      'video-neighborhood-tour',
      'Kailua Neighborhood Tour',
      '/images/dashboard/video/2.png',
      '/video/HomeVideo.mp4',
      '06:18',
      'Kailua, HI',
      21.402,
      -157.739,
    ],
    [
      'video-home-buying',
      'Home Buying Checklist',
      '/images/dashboard/video/3.png',
      '/video/HomePageVideo.mp4',
      '10:05',
      'Mililani, HI',
      21.451,
      -158.015,
    ],
  ] as const;
  for (const [id, title, thumbnailUrl, playbackUrl, duration, address, latitude, longitude] of videos) {
    await prisma.video.upsert({
      where: { id },
      update: { title, thumbnailUrl, playbackUrl, duration, address, latitude, longitude },
      create: {
        id,
        title,
        description: `A practical HeyHomex guide: ${title}.`,
        channelName: 'HeyHomex Insights',
        thumbnailUrl,
        playbackUrl,
        duration,
        address,
        latitude,
        longitude,
        userTypes: [RoleSlug.KAMAINA, RoleSlug.MILITARY, RoleSlug.INVESTOR],
      },
    });
  }
  await prisma.favoriteVideo.upsert({
    where: { userId_videoId: { userId: citizen.id, videoId: videos[0][0] } },
    update: {},
    create: { userId: citizen.id, videoId: videos[0][0] },
  });

  const plan = await prisma.subscriptionPlan.upsert({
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
  const rolePlans = [
    {
      slug: 'military-plus-monthly',
      name: 'Military Plus',
      role: RoleSlug.MILITARY,
      price: 15,
      description:
        'Relocation resources, saved homes, and premium market guides.',
    },
    {
      slug: 'investor-pro-monthly',
      name: 'Investor Pro',
      role: RoleSlug.INVESTOR,
      price: 39,
      description:
        'Property comparisons, market intelligence, and opportunity tracking.',
    },
    {
      slug: 'agent-growth-monthly',
      name: 'Agent Growth',
      role: RoleSlug.AGENT,
      price: 49,
      description:
        'Lead pipeline, listing management, and appointment workflows.',
    },
    {
      slug: 'advertiser-growth-monthly',
      name: 'Advertiser Growth',
      role: RoleSlug.ADVERTISER,
      price: 79,
      description:
        'Campaign placements, engagement analytics, and performance reporting.',
    },
  ];
  for (const rolePlan of rolePlans) {
    await prisma.subscriptionPlan.upsert({
      where: { slug: rolePlan.slug },
      update: {
        ...rolePlan,
        availableRoles: [rolePlan.role],
        productType: 'recurring',
        durationDays: 30,
        deletedAt: null,
      },
      create: {
        ...rolePlan,
        availableRoles: [rolePlan.role],
        interval: BillingInterval.MONTHLY,
        productType: 'recurring',
        durationDays: 30,
        trialDays: 14,
        features: [
          'Role dashboard',
          'Saved workflows',
          'Analytics and reporting',
        ],
      },
    });
  }
  const agentPlan = await prisma.subscriptionPlan.findUniqueOrThrow({
    where: { slug: 'agent-growth-monthly' },
  });

  const cmsPlan = await prisma.plan.upsert({
    where: { slug: 'homebuyer-essentials' },
    update: {
      name: 'Homebuyer Essentials',
      description:
        'Flexible access to guided searches, property comparisons, and buying resources.',
      active: true,
      deletedAt: null,
    },
    create: {
      slug: 'homebuyer-essentials',
      name: 'Homebuyer Essentials',
      description:
        'Flexible access to guided searches, property comparisons, and buying resources.',
      active: true,
    },
  });
  await prisma.planFeature.deleteMany({ where: { planId: cmsPlan.id } });
  await prisma.planPrice.deleteMany({ where: { planId: cmsPlan.id } });
  await prisma.planFeature.createMany({
    data: [
      {
        planId: cmsPlan.id,
        feature: 'Saved property comparisons',
        description: 'Compare shortlisted homes from a single workspace.',
        isIncluded: true,
        sortOrder: 0,
      },
      {
        planId: cmsPlan.id,
        feature: 'Priority agent introductions',
        description: 'Request guided help from verified local agents.',
        isIncluded: true,
        sortOrder: 1,
      },
    ],
  });
  await prisma.planPrice.createMany({
    data: [
      {
        planId: cmsPlan.id,
        billingCycle: BillingInterval.MONTHLY,
        price: 24,
        discount: 4,
        finalPrice: 20,
        sortOrder: 0,
      },
      {
        planId: cmsPlan.id,
        billingCycle: BillingInterval.ANNUAL,
        price: 240,
        discount: 40,
        finalPrice: 200,
        sortOrder: 1,
      },
    ],
  });
  await prisma.customerReview.upsert({
    where: { id: 'reviewer-customer-review' },
    update: {
      planId: cmsPlan.id,
      name: 'Maya Thompson',
      rating: 5,
      review:
        'The guided search and comparison tools made every next step clear.',
      deletedAt: null,
    },
    create: {
      id: 'reviewer-customer-review',
      planId: cmsPlan.id,
      name: 'Maya Thompson',
      rating: 5,
      review:
        'The guided search and comparison tools made every next step clear.',
    },
  });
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
  const reviewerQuestionGroupIds = new Map<string, string>();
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
    reviewerQuestionGroupIds.set(normalizedName, group.id);
  }
  const questionGroupId = (normalizedName: string) => {
    const id = reviewerQuestionGroupIds.get(normalizedName);
    if (!id) throw new Error(`Question group ${normalizedName} was not seeded`);
    return id;
  };
  const reviewerQuestions = [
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
      ],
    },
  ];
  for (const question of reviewerQuestions) {
    await prisma.questionBank.upsert({
      where: { id: question.id },
      update: {
        questionGroupId: questionGroupId(question.group),
        questionText: question.text,
        active: true,
        deletedAt: null,
      },
      create: {
        id: question.id,
        questionGroupId: questionGroupId(question.group),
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
          minimumAmount:
            'minimumAmount' in answer ? answer.minimumAmount : null,
          maximumAmount:
            'maximumAmount' in answer ? answer.maximumAmount : null,
          area: 'area' in answer ? answer.area : null,
          active: true,
          sortOrder,
        },
        create: {
          id: answer.id,
          questionId: question.id,
          answerText: answer.text,
          userTypeId: 'userTypeId' in answer ? answer.userTypeId : null,
          minimumAmount:
            'minimumAmount' in answer ? answer.minimumAmount : null,
          maximumAmount:
            'maximumAmount' in answer ? answer.maximumAmount : null,
          area: 'area' in answer ? answer.area : null,
          active: true,
          sortOrder,
        },
      });
    }
  }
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
    where: { questionBankId: 'reviewer-question-area' },
  });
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
  await prisma.trustedBrand.upsert({
    where: { slug: 'hawaii-home-trust' },
    update: {
      title: 'Hawaii Home Trust',
      photo: '/images/home/home_logo.png',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-trusted-brand-1',
      title: 'Hawaii Home Trust',
      slug: 'hawaii-home-trust',
      photo: '/images/home/home_logo.png',
      active: true,
    },
  });
  await prisma.partner.upsert({
    where: { normalizedName: 'island property network' },
    update: {
      name: 'Island Property Network',
      shortDesc:
        'A fictional reviewer partner supporting local property discovery.',
      logo: '/images/logo.png',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-partner-1',
      name: 'Island Property Network',
      normalizedName: 'island property network',
      shortDesc:
        'A fictional reviewer partner supporting local property discovery.',
      logo: '/images/logo.png',
      active: true,
    },
  });
  await prisma.releaseNote.upsert({
    where: { slug: 'reviewer-release-1-0-0' },
    update: {
      title: 'Reviewer workspace launch',
      versionName: 'v1.0.0',
      details:
        'Introduced role workspaces, persisted CMS workflows, responsive dashboards, and reviewer-safe fictional data.',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-release-note-1',
      title: 'Reviewer workspace launch',
      versionName: 'v1.0.0',
      slug: 'reviewer-release-1-0-0',
      details:
        'Introduced role workspaces, persisted CMS workflows, responsive dashboards, and reviewer-safe fictional data.',
      active: true,
    },
  });
  await prisma.messageTemplate.upsert({
    where: {
      type_slug: {
        type: MessageTemplateType.EMAIL,
        slug: 'welcome-to-heyhomex',
      },
    },
    update: {
      name: 'Welcome to HeyHomex',
      emailSubject: 'Welcome to your HeyHomex workspace',
      body: 'Hi {{first_name}}, your reviewer-safe HeyHomex workspace is ready.',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-email-template-1',
      type: MessageTemplateType.EMAIL,
      name: 'Welcome to HeyHomex',
      slug: 'welcome-to-heyhomex',
      emailSubject: 'Welcome to your HeyHomex workspace',
      body: 'Hi {{first_name}}, your reviewer-safe HeyHomex workspace is ready.',
      active: true,
    },
  });
  await prisma.messageTemplate.upsert({
    where: {
      type_slug: {
        type: MessageTemplateType.SMS,
        slug: 'tour-reminder',
      },
    },
    update: {
      name: 'Tour reminder',
      emailSubject: null,
      body: 'HeyHomex reminder: your property tour is scheduled for {{tour_time}}.',
      active: true,
      deletedAt: null,
    },
    create: {
      id: 'reviewer-sms-template-1',
      type: MessageTemplateType.SMS,
      name: 'Tour reminder',
      slug: 'tour-reminder',
      body: 'HeyHomex reminder: your property tour is scheduled for {{tour_time}}.',
      active: true,
    },
  });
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
      params: {
        mode: 'test',
        supported_currencies: 'BDT',
      },
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'SSLCOMMERZ',
      params: {
        mode: 'test',
        supported_currencies: 'BDT',
      },
      active: true,
    },
  });

  await prisma.subscription.upsert({
    where: { id: 'reviewer-active-subscription' },
    update: { status: SubscriptionStatus.ACTIVE },
    create: {
      id: 'reviewer-active-subscription',
      userId: citizen.id,
      planId: plan.id,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.subscription.upsert({
    where: { id: 'reviewer-agent-active-subscription' },
    update: {
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
    },
    create: {
      id: 'reviewer-agent-active-subscription',
      userId: citizen.id,
      planId: agentPlan.id,
      status: SubscriptionStatus.ACTIVE,
      provider: 'reviewer-demo',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.payment.upsert({
    where: { id: 'reviewer-citizen-payment' },
    update: {
      invoiceNumber: 'HHX-2026-0001',
      customerEmail: citizen.email,
      invoicePdfUrl:
        'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      hostedInvoiceUrl: 'https://example.com/invoices/reviewer-citizen-payment',
      providerCreatedAt: new Date(),
    },
    create: {
      id: 'reviewer-citizen-payment',
      userId: citizen.id,
      subscriptionId: 'reviewer-active-subscription',
      amount: 19,
      currency: 'USD',
      status: 'PAID',
      provider: 'reviewer-demo',
      providerReference: 'in_reviewer_2026_0001',
      invoiceNumber: 'HHX-2026-0001',
      customerEmail: citizen.email,
      invoicePdfUrl:
        'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      hostedInvoiceUrl: 'https://example.com/invoices/reviewer-citizen-payment',
      providerCreatedAt: new Date(),
      paidAt: new Date(),
    },
  });

  const reviewerAppointmentAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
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

  const placement = await prisma.adPlacement.upsert({
    where: { slug: 'citizen-dashboard-feature' },
    update: {
      name: 'Citizen dashboard feature',
      width: 1200,
      height: 320,
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'Citizen dashboard feature',
      slug: 'citizen-dashboard-feature',
      width: 1200,
      height: 320,
    },
  });
  await prisma.adSetting.upsert({
    where: { id: 'global' },
    update: {},
    create: { id: 'global', cpcValue: 0.75, cpmValue: 8 },
  });
  const primaryMenuPosition = await prisma.frontendMenuPosition.upsert({
    where: { slug: 'primary-navigation' },
    update: {
      name: 'Primary navigation',
      serials: 1,
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'Primary navigation',
      slug: 'primary-navigation',
      serials: 1,
      active: true,
    },
  });
  await prisma.adminMenuItem.upsert({
    where: { id: 'admin-menu-dashboard' },
    update: {
      nodeName: 'Dashboard',
      routeName: '/admin-panel/user-analytics',
      routeLocation: 'user-analytics',
      parentId: null,
      icon: 'fas fa-chart-line',
      serials: 0,
      active: true,
    },
    create: {
      id: 'admin-menu-dashboard',
      nodeName: 'Dashboard',
      routeName: '/admin-panel/user-analytics',
      routeLocation: 'user-analytics',
      icon: 'fas fa-chart-line',
      serials: 0,
      active: true,
    },
  });
  await prisma.adminMenuItem.upsert({
    where: { id: 'admin-menu-user-management' },
    update: {
      nodeName: 'User management',
      routeName: null,
      routeLocation: 'users',
      parentId: null,
      icon: 'fas fa-users',
      serials: 1,
      active: true,
    },
    create: {
      id: 'admin-menu-user-management',
      nodeName: 'User management',
      routeLocation: 'users',
      icon: 'fas fa-users',
      serials: 1,
      active: true,
    },
  });
  await prisma.adminMenuItem.upsert({
    where: { id: 'admin-menu-users' },
    update: {
      nodeName: 'Users',
      routeName: '/admin-panel/users',
      routeLocation: 'users',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-user-group',
      serials: 0,
      active: true,
    },
    create: {
      id: 'admin-menu-users',
      nodeName: 'Users',
      routeName: '/admin-panel/users',
      routeLocation: 'users',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-user-group',
      serials: 0,
      active: true,
    },
  });
  await prisma.adminMenuItem.upsert({
    where: { id: 'admin-menu-agent-advertiser' },
    update: {
      nodeName: 'Agent & Advertiser',
      routeName: '/admin-panel/agent-advertiser',
      routeLocation: 'panel-users',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-address-card',
      serials: 1,
      active: true,
    },
    create: {
      id: 'admin-menu-agent-advertiser',
      nodeName: 'Agent & Advertiser',
      routeName: '/admin-panel/agent-advertiser',
      routeLocation: 'panel-users',
      parentId: 'admin-menu-user-management',
      icon: 'fas fa-address-card',
      serials: 1,
      active: true,
    },
  });
  await prisma.frontendMenuItem.upsert({
    where: { id: 'frontend-menu-home' },
    update: {
      positionId: primaryMenuPosition.id,
      menuName: 'Home',
      path: '/',
      externalUrl: null,
      svgIcon: '/svg/menu/home.svg',
      linkType: 'internal',
      icon: 'fas fa-house',
      image: null,
      parentId: null,
      serials: 0,
      active: true,
    },
    create: {
      id: 'frontend-menu-home',
      positionId: primaryMenuPosition.id,
      menuName: 'Home',
      path: '/',
      svgIcon: '/svg/menu/home.svg',
      linkType: 'internal',
      icon: 'fas fa-house',
      serials: 0,
      active: true,
    },
  });
  await prisma.frontendMenuItem.upsert({
    where: { id: 'frontend-menu-discover' },
    update: {
      positionId: primaryMenuPosition.id,
      menuName: 'Discover',
      path: '/search',
      externalUrl: null,
      svgIcon: '/svg/menu/search.svg',
      linkType: 'internal',
      icon: 'fas fa-compass',
      image: null,
      parentId: null,
      serials: 1,
      active: true,
    },
    create: {
      id: 'frontend-menu-discover',
      positionId: primaryMenuPosition.id,
      menuName: 'Discover',
      path: '/search',
      svgIcon: '/svg/menu/search.svg',
      linkType: 'internal',
      icon: 'fas fa-compass',
      serials: 1,
      active: true,
    },
  });
  await prisma.frontendMenuItem.upsert({
    where: { id: 'frontend-menu-privacy' },
    update: {
      positionId: primaryMenuPosition.id,
      menuName: 'Privacy',
      path: '/privacy-policy',
      externalUrl: null,
      svgIcon: '/svg/menu/privacy.svg',
      linkType: 'internal',
      icon: 'fas fa-shield-halved',
      image: null,
      parentId: 'frontend-menu-discover',
      serials: 0,
      active: true,
    },
    create: {
      id: 'frontend-menu-privacy',
      positionId: primaryMenuPosition.id,
      menuName: 'Privacy',
      path: '/privacy-policy',
      svgIcon: '/svg/menu/privacy.svg',
      linkType: 'internal',
      icon: 'fas fa-shield-halved',
      parentId: 'frontend-menu-discover',
      serials: 0,
      active: true,
    },
  });
  await prisma.profileQuestion.upsert({
    where: { id: 'reviewer-profile-question-home-goal' },
    update: {
      title: 'What best describes your current home goal?',
      active: true,
      deletedAt: null,
      answers: {
        deleteMany: {},
        create: [
          { answerText: 'Buy a home', sortOrder: 0 },
          { answerText: 'Sell a property', sortOrder: 1 },
          { answerText: 'Explore the market', sortOrder: 2 },
        ],
      },
    },
    create: {
      id: 'reviewer-profile-question-home-goal',
      title: 'What best describes your current home goal?',
      active: true,
      answers: {
        create: [
          { answerText: 'Buy a home', sortOrder: 0 },
          { answerText: 'Sell a property', sortOrder: 1 },
          { answerText: 'Explore the market', sortOrder: 2 },
        ],
      },
    },
  });
  await prisma.videoCategory.upsert({
    where: { slug: 'market-guides' },
    update: {
      name: 'Market guides',
      description: 'Practical island housing and neighborhood video guides.',
      image: '/images/home/background.png',
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'Market guides',
      slug: 'market-guides',
      description: 'Practical island housing and neighborhood video guides.',
      image: '/images/home/background.png',
      active: true,
    },
  });
  await prisma.seoMeta.upsert({
    where: { slug: 'home' },
    update: {
      title: 'HeyHomex — Home Starts Here',
      description:
        'Explore island homes, neighborhood insights, and trusted real-estate professionals with HeyHomex.',
      ogTitle: 'Find your next island home with HeyHomex',
      ogDescription:
        'Search homes, compare neighborhoods, and connect with trusted local agents.',
      ogImage: '/images/home/background.png',
      ogImageAlt: 'HeyHomex island home discovery experience',
      ogUrl: 'https://heyhomex.example/',
      ogType: 'website',
      ogLocale: 'en_US',
      twitterCard: 'summary_large_image',
      twitterTitle: 'Find your next island home with HeyHomex',
      twitterSite: '@heyhomex',
      twitterDescription:
        'Search homes, compare neighborhoods, and connect with trusted local agents.',
      twitterImage: '/images/home/background.png',
      twitterImageAlt: 'HeyHomex island home discovery experience',
      twitterCreator: '@heyhomex',
      keywords: 'island homes, real estate, neighborhoods, local agents',
      robots: 'index, follow',
      author: 'HeyHomex',
      publisher: 'HeyHomex',
      canonical: 'https://heyhomex.example/',
      active: true,
      deletedAt: null,
    },
    create: {
      title: 'HeyHomex — Home Starts Here',
      description:
        'Explore island homes, neighborhood insights, and trusted real-estate professionals with HeyHomex.',
      ogTitle: 'Find your next island home with HeyHomex',
      ogDescription:
        'Search homes, compare neighborhoods, and connect with trusted local agents.',
      ogImage: '/images/home/background.png',
      ogImageAlt: 'HeyHomex island home discovery experience',
      ogUrl: 'https://heyhomex.example/',
      ogType: 'website',
      ogLocale: 'en_US',
      twitterCard: 'summary_large_image',
      twitterTitle: 'Find your next island home with HeyHomex',
      twitterSite: '@heyhomex',
      twitterDescription:
        'Search homes, compare neighborhoods, and connect with trusted local agents.',
      twitterImage: '/images/home/background.png',
      twitterImageAlt: 'HeyHomex island home discovery experience',
      twitterCreator: '@heyhomex',
      keywords: 'island homes, real estate, neighborhoods, local agents',
      robots: 'index, follow',
      author: 'HeyHomex',
      publisher: 'HeyHomex',
      canonical: 'https://heyhomex.example/',
      slug: 'home',
      active: true,
    },
  });
  await prisma.emailSubscriber.upsert({
    where: { email: 'reviewer@heyhomex.example' },
    update: {
      subscribedAt: new Date('2026-07-01T12:00:00.000Z'),
      expiresAt: new Date('2027-07-01T12:00:00.000Z'),
      active: true,
    },
    create: {
      email: 'reviewer@heyhomex.example',
      subscribedAt: new Date('2026-07-01T12:00:00.000Z'),
      expiresAt: new Date('2027-07-01T12:00:00.000Z'),
      active: true,
    },
  });
  await prisma.feedback.upsert({
    where: { id: 'reviewer-feedback-island-search' },
    update: {
      name: 'Jordan Reviewer',
      email: 'jordan.reviewer@heyhomex.example',
      subject: 'Map search experience',
      message:
        'The neighborhood filters are clear and the map-to-card workflow is easy to follow.',
      images: {
        deleteMany: {},
        create: [
          { url: '/images/logo.png', sortOrder: 0 },
          { url: '/images/home/background.png', sortOrder: 1 },
        ],
      },
    },
    create: {
      id: 'reviewer-feedback-island-search',
      name: 'Jordan Reviewer',
      email: 'jordan.reviewer@heyhomex.example',
      subject: 'Map search experience',
      message:
        'The neighborhood filters are clear and the map-to-card workflow is easy to follow.',
      images: {
        create: [
          { url: '/images/logo.png', sortOrder: 0 },
          { url: '/images/home/background.png', sortOrder: 1 },
        ],
      },
    },
  });
  const reviewerAdvertisement = await prisma.advertisement.upsert({
    where: { id: 'reviewer-dashboard-ad' },
    update: {
      status: AdvertisementStatus.ACTIVE,
      deletedAt: null,
      description:
        'A locally seeded reviewer campaign for island home financing.',
      mediaType: 1,
      chargeForClick: true,
      chargeForImpression: true,
    },
    create: {
      id: 'reviewer-dashboard-ad',
      advertiserId: advertiser.id,
      placementId: placement.id,
      title: 'Island home financing consultation',
      description:
        'A locally seeded reviewer campaign for island home financing.',
      destinationUrl: 'https://example.com/financing',
      imageUrl: '/images/home/background.png',
      status: AdvertisementStatus.ACTIVE,
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      budget: 1200,
    },
  });
  await prisma.advertisementPlacement.upsert({
    where: {
      advertisementId_placementId: {
        advertisementId: reviewerAdvertisement.id,
        placementId: placement.id,
      },
    },
    update: { displayOrder: 1, active: true },
    create: {
      advertisementId: reviewerAdvertisement.id,
      placementId: placement.id,
      displayOrder: 1,
      active: true,
    },
  });
  await prisma.advertisementEvent.createMany({
    data: [
      ...Array.from({ length: 24 }, (_, index) => ({
        id: `reviewer-impression-${index + 1}`,
        advertisementId: 'reviewer-dashboard-ad',
        type: 'impression',
        createdAt: new Date(Date.now() - (23 - index) * 60 * 60 * 1000),
      })),
      ...Array.from({ length: 6 }, (_, index) => ({
        id: `reviewer-click-${index + 1}`,
        advertisementId: 'reviewer-dashboard-ad',
        type: 'click',
        createdAt: new Date(Date.now() - (20 - index * 3) * 60 * 60 * 1000),
      })),
    ],
    skipDuplicates: true,
  });

  await prisma.language.upsert({
    where: { code: 'en' },
    update: { active: true },
    create: { name: 'English', code: 'en' },
  });
  const reviewerCmsOptions = [
    [CmsOptionType.GENDER, 'Prefer not to say'],
    [CmsOptionType.RELIGION, 'Prefer not to say'],
    [CmsOptionType.TAG, 'Island living'],
    [CmsOptionType.YEAR, '2026'],
    [CmsOptionType.PROFESSION, 'Real estate professional'],
  ] as const;
  for (const [type, value] of reviewerCmsOptions) {
    const normalizedValue = value.toLocaleLowerCase('en-US');
    await prisma.cmsOption.upsert({
      where: { type_normalizedValue: { type, normalizedValue } },
      update: { value, active: true, deletedAt: null },
      create: { type, value, normalizedValue, active: true },
    });
  }
  const reviewerCmsCategories = [
    {
      type: CmsCategoryType.EVENT,
      title: 'Open houses',
      slug: 'open-houses',
      description: null,
    },
    {
      type: CmsCategoryType.NEWS,
      title: 'Market updates',
      slug: 'market-updates',
      description: null,
    },
    {
      type: CmsCategoryType.PORTFOLIO,
      title: 'Residential highlights',
      slug: 'residential-highlights',
      description: 'Selected residential property stories and case studies.',
    },
    {
      type: CmsCategoryType.TUTORIAL,
      title: 'Buying guides',
      slug: 'buying-guides',
      description: null,
    },
  ];
  const reviewerCmsCategoryIds = new Map<CmsCategoryType, string>();
  for (const category of reviewerCmsCategories) {
    const savedCategory = await prisma.cmsCategory.upsert({
      where: {
        type_slug: { type: category.type, slug: category.slug },
      },
      update: {
        title: category.title,
        description: category.description,
        active: true,
        deletedAt: null,
      },
      create: { ...category, active: true },
    });
    reviewerCmsCategoryIds.set(category.type, savedCategory.id);
  }
  const reviewerYear = await prisma.cmsOption.findUniqueOrThrow({
    where: {
      type_normalizedValue: {
        type: CmsOptionType.YEAR,
        normalizedValue: '2026',
      },
    },
  });
  const categoryId = (type: CmsCategoryType) => {
    const id = reviewerCmsCategoryIds.get(type);
    if (!id) throw new Error(`Reviewer CMS category ${type} was not seeded`);
    return id;
  };
  const reviewerEvent = await prisma.cmsContent.upsert({
    where: {
      type_slug: {
        type: CmsContentType.EVENT,
        slug: 'hawaii-homebuyer-workshop',
      },
    },
    update: {
      title: 'Hawaii Homebuyer Workshop',
      categoryId: categoryId(CmsCategoryType.EVENT),
      photo: '/images/home/background.png',
      description:
        'Meet local specialists and learn how financing, escrow, inspections, and closing work in Hawaii.',
      active: true,
      deletedAt: null,
    },
    create: {
      type: CmsContentType.EVENT,
      title: 'Hawaii Homebuyer Workshop',
      slug: 'hawaii-homebuyer-workshop',
      categoryId: categoryId(CmsCategoryType.EVENT),
      photo: '/images/home/background.png',
      description:
        'Meet local specialists and learn how financing, escrow, inspections, and closing work in Hawaii.',
      active: true,
    },
  });
  await prisma.cmsEventDetail.deleteMany({
    where: {
      contentId: reviewerEvent.id,
      id: { not: 'reviewer-homebuyer-workshop-session' },
    },
  });
  await prisma.cmsEventDetail.upsert({
    where: { id: 'reviewer-homebuyer-workshop-session' },
    update: {
      contentId: reviewerEvent.id,
      yearId: reviewerYear.id,
      venue: 'Kapolei Community Center, Oahu',
      startDate: new Date('2026-09-12T18:00:00.000Z'),
      endDate: new Date('2026-09-12T20:00:00.000Z'),
      active: true,
    },
    create: {
      id: 'reviewer-homebuyer-workshop-session',
      contentId: reviewerEvent.id,
      yearId: reviewerYear.id,
      venue: 'Kapolei Community Center, Oahu',
      startDate: new Date('2026-09-12T18:00:00.000Z'),
      endDate: new Date('2026-09-12T20:00:00.000Z'),
      active: true,
    },
  });
  await prisma.cmsContent.upsert({
    where: {
      type_slug: {
        type: CmsContentType.NEWS,
        slug: 'oahu-market-momentum',
      },
    },
    update: {
      title: 'Oahu Market Momentum: What Buyers Should Watch',
      categoryId: categoryId(CmsCategoryType.NEWS),
      photo: '/images/home/background.png',
      thumbnailImage: '/images/logo.png',
      body: 'A concise local-market briefing covering inventory, negotiation windows, and the signals buyers can use when planning their next move.',
      active: true,
      onHeadline: true,
      seoEnabled: true,
      seo: {
        description: 'A practical Oahu housing-market update for buyers.',
        og_title: 'Oahu Market Momentum',
        keywords: 'Oahu real estate, Hawaii homebuyers, market update',
        robots: 'index,follow',
      },
      deletedAt: null,
    },
    create: {
      type: CmsContentType.NEWS,
      title: 'Oahu Market Momentum: What Buyers Should Watch',
      slug: 'oahu-market-momentum',
      categoryId: categoryId(CmsCategoryType.NEWS),
      photo: '/images/home/background.png',
      thumbnailImage: '/images/logo.png',
      body: 'A concise local-market briefing covering inventory, negotiation windows, and the signals buyers can use when planning their next move.',
      active: true,
      onHeadline: true,
      seoEnabled: true,
      seo: {
        description: 'A practical Oahu housing-market update for buyers.',
        og_title: 'Oahu Market Momentum',
        keywords: 'Oahu real estate, Hawaii homebuyers, market update',
        robots: 'index,follow',
      },
    },
  });
  await prisma.cmsContent.upsert({
    where: {
      type_slug: {
        type: CmsContentType.PORTFOLIO,
        slug: 'island-family-relocation',
      },
    },
    update: {
      title: 'Island Family Relocation',
      categoryId: categoryId(CmsCategoryType.PORTFOLIO),
      photo: '/images/home/background.png',
      description:
        'A guided search and relocation plan that helped a family compare communities, shortlist homes, and prepare for closing.',
      clientName: 'Reviewer Family',
      projectUrl: 'https://example.com/island-family-relocation',
      completionDate: new Date('2026-06-30T00:00:00.000Z'),
      technologies:
        'Neighborhood matching, property comparisons, relocation planning',
      active: true,
      deletedAt: null,
    },
    create: {
      type: CmsContentType.PORTFOLIO,
      title: 'Island Family Relocation',
      slug: 'island-family-relocation',
      categoryId: categoryId(CmsCategoryType.PORTFOLIO),
      photo: '/images/home/background.png',
      description:
        'A guided search and relocation plan that helped a family compare communities, shortlist homes, and prepare for closing.',
      clientName: 'Reviewer Family',
      projectUrl: 'https://example.com/island-family-relocation',
      completionDate: new Date('2026-06-30T00:00:00.000Z'),
      technologies:
        'Neighborhood matching, property comparisons, relocation planning',
      active: true,
    },
  });
  await prisma.cmsContent.upsert({
    where: {
      type_slug: {
        type: CmsContentType.TUTORIAL,
        slug: 'understanding-hawaii-escrow',
      },
    },
    update: {
      title: 'Understanding Hawaii Escrow',
      categoryId: categoryId(CmsCategoryType.TUTORIAL),
      coverPhoto: '/images/dashboard/video/1.png',
      embedCode: '/video/HomePageVideo.mp4',
      active: true,
      deletedAt: null,
    },
    create: {
      type: CmsContentType.TUTORIAL,
      title: 'Understanding Hawaii Escrow',
      slug: 'understanding-hawaii-escrow',
      categoryId: categoryId(CmsCategoryType.TUTORIAL),
      coverPhoto: '/images/dashboard/video/1.png',
      embedCode: '/video/HomePageVideo.mp4',
      active: true,
    },
  });
  const reviewerCompliance = await prisma.compliance.upsert({
    where: { slug: 'property-buyer-readiness-review' },
    update: {
      title: 'Property Buyer Readiness Review',
      description:
        'A structured document, title, disclosure, and financing readiness review for Hawaii property buyers.',
      images: '/images/home/neighborhood2.jpg',
      icon: 'fas fa-file-shield',
      color: '7b61ff',
      totalPrice: 349,
      active: true,
      deletedAt: null,
    },
    create: {
      title: 'Property Buyer Readiness Review',
      slug: 'property-buyer-readiness-review',
      description:
        'A structured document, title, disclosure, and financing readiness review for Hawaii property buyers.',
      images: '/images/home/neighborhood2.jpg',
      icon: 'fas fa-file-shield',
      color: '7b61ff',
      totalPrice: 349,
      active: true,
    },
  });
  const reviewerComplianceDetailIds = [
    'reviewer-compliance-document-check',
    'reviewer-compliance-title-review',
  ];
  await prisma.complianceDetail.deleteMany({
    where: {
      complianceId: reviewerCompliance.id,
      id: { notIn: reviewerComplianceDetailIds },
    },
  });
  await prisma.complianceDetail.upsert({
    where: { id: reviewerComplianceDetailIds[0] },
    update: {
      complianceId: reviewerCompliance.id,
      title: 'Buyer document check',
      details:
        'Review identity, financing, and proof-of-funds documents against the readiness checklist.',
      price: 149,
      active: true,
      sortOrder: 0,
    },
    create: {
      id: reviewerComplianceDetailIds[0],
      complianceId: reviewerCompliance.id,
      title: 'Buyer document check',
      details:
        'Review identity, financing, and proof-of-funds documents against the readiness checklist.',
      price: 149,
      active: true,
      sortOrder: 0,
    },
  });
  await prisma.complianceDetail.upsert({
    where: { id: reviewerComplianceDetailIds[1] },
    update: {
      complianceId: reviewerCompliance.id,
      title: 'Title and disclosure review',
      details:
        'Organize title, seller-disclosure, and inspection records for specialist review.',
      price: 200,
      active: true,
      sortOrder: 1,
    },
    create: {
      id: reviewerComplianceDetailIds[1],
      complianceId: reviewerCompliance.id,
      title: 'Title and disclosure review',
      details:
        'Organize title, seller-disclosure, and inspection records for specialist review.',
      price: 200,
      active: true,
      sortOrder: 1,
    },
  });
  await prisma.country.upsert({
    where: { alpha2Code: 'US' },
    update: {
      numCode: 840,
      alpha3Code: 'USA',
      enShortName: 'United States',
      nationality: 'American',
      active: true,
      deletedAt: null,
    },
    create: {
      numCode: 840,
      alpha2Code: 'US',
      alpha3Code: 'USA',
      enShortName: 'United States',
      nationality: 'American',
      active: true,
    },
  });
  await prisma.currency.upsert({
    where: { code: 'USD' },
    update: {
      name: 'US Dollar',
      exchangeRate: 1,
      active: true,
      deletedAt: null,
    },
    create: {
      name: 'US Dollar',
      code: 'USD',
      exchangeRate: 1,
      active: true,
    },
  });
  const faqCategory = await prisma.faqCategory.upsert({
    where: { slug: 'getting-started' },
    update: {},
    create: { name: 'Getting started', slug: 'getting-started' },
  });
  const faqCount = await prisma.faq.count({
    where: { categoryId: faqCategory.id },
  });
  if (faqCount === 0) {
    await prisma.faq.create({
      data: {
        categoryId: faqCategory.id,
        question: 'How do I save a property?',
        answer:
          'Sign in to a citizen persona and select the heart on a property card.',
      },
    });
  }

  await prisma.notification.createMany({
    data: [
      {
        id: 'reviewer-notification-citizen',
        userId: citizen.id,
        title: 'A saved property changed price',
        message: 'Ocean View Modern Retreat has a new asking price.',
        link: '/kamaina/favorites',
      },
      {
        id: 'reviewer-notification-admin',
        userId: admin.id,
        title: 'New listing awaiting review',
        message: 'A new agent listing is ready for moderation.',
        link: '/admin-panel/properties',
      },
    ],
    skipDuplicates: true,
  });

  console.info('Seeded HeyHomex reviewer data');
};

main()
  .finally(async () => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
