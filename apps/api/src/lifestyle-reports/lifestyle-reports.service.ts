import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ListingStatus,
  Prisma,
  RoleSlug,
  SubscriptionStatus,
} from '@prisma/client';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';

const citizenRoles = [
  RoleSlug.KAMAINA,
  RoleSlug.MILITARY,
  RoleSlug.INVESTOR,
] as const;

const propertyInclude = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  agent: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.PropertyInclude;

type PropertyRecord = Prisma.PropertyGetPayload<{
  include: typeof propertyInclude;
}>;

interface ScorePoint {
  title: string;
  description: string;
  icon: string;
}

interface LifestyleReportPayload {
  property_id: string;
  property_name: string;
  property_location: string;
  price: number;
  price_display: string;
  beds: number;
  baths: number;
  square_feet: number;
  property_type: string;
  image_url: string | null;
  fit_score: number;
  lifestyle_match: string;
  conversational_summary: string;
  life_style_text: string;
  score_breakdown: Record<string, number>;
  why_fits: ScorePoint[];
  neighborhood_snapshot: Record<string, string>;
  commute_family_living_heading: string;
  commute_family_living: Array<{ icon: string; description: string }>;
  tags: string[];
  banner_tags: string[];
  similar_homes: Array<Record<string, unknown>>;
  recommended_videos: Array<Record<string, unknown>>;
  nearby_places: unknown[];
  nearby_provider: {
    enabled: boolean;
    message: string;
  };
  scoring_method: string;
}

@Injectable()
export class LifestyleReportsService {
  private readonly dailyLimit: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    const configured = Number(config.get('LIFESTYLE_REPORT_DAILY_LIMIT') ?? 3);
    this.dailyLimit =
      Number.isInteger(configured) && configured > 0 ? configured : 3;
  }

  async getOrGenerate(user: AuthenticatedUser, propertyId: string) {
    await this.assertReportAccess(user);
    const reportDate = this.utcDay(new Date());
    const cached = await this.prisma.lifestyleReport.findUnique({
      where: {
        userId_propertyId_role_reportDate: {
          userId: user.id,
          propertyId,
          role: user.currentRole,
          reportDate,
        },
      },
    });
    if (cached)
      return this.response(
        cached.payload,
        true,
        cached.createdAt,
        await this.used(user, reportDate),
      );

    const [property, profile, similarHomes, videos] = await Promise.all([
      this.prisma.property.findFirst({
        where: { id: propertyId, status: ListingStatus.PUBLISHED },
        include: propertyInclude,
      }),
      this.prisma.user.findUnique({
        where: { id: user.id },
        select: {
          firstName: true,
          onboardingAnswers: {
            include: { question: true, answer: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      this.prisma.property.findMany({
        where: { id: { not: propertyId }, status: ListingStatus.PUBLISHED },
        include: propertyInclude,
        orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }],
        take: 8,
      }),
      this.prisma.video.findMany({
        where: {
          published: true,
          deletedAt: null,
          ...(user.currentRole !== RoleSlug.ADVERTISER && {
            userTypes: { has: user.currentRole },
          }),
        },
        include: { categories: { include: { category: true } } },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
    ]);
    if (!property) throw new NotFoundException('Published property not found');

    const payload = this.buildPayload(
      property,
      profile?.firstName ?? 'Member',
      profile?.onboardingAnswers ?? [],
      similarHomes,
      videos,
      user.currentRole,
    );

    try {
      const created = await this.prisma.$transaction(
        async (transaction) => {
          const nowCached = await transaction.lifestyleReport.findUnique({
            where: {
              userId_propertyId_role_reportDate: {
                userId: user.id,
                propertyId,
                role: user.currentRole,
                reportDate,
              },
            },
          });
          if (nowCached) return { report: nowCached, cached: true };

          const usage = await transaction.lifestyleReportUsage.findUnique({
            where: {
              userId_role_reportDate: {
                userId: user.id,
                role: user.currentRole,
                reportDate,
              },
            },
          });
          if ((usage?.reportCount ?? 0) >= this.dailyLimit) {
            throw new HttpException(
              `You have reached today's ${this.dailyLimit}-report limit. Your allowance resets at 00:00 UTC.`,
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }
          await transaction.lifestyleReportUsage.upsert({
            where: {
              userId_role_reportDate: {
                userId: user.id,
                role: user.currentRole,
                reportDate,
              },
            },
            create: {
              userId: user.id,
              role: user.currentRole,
              reportDate,
              reportCount: 1,
            },
            update: { reportCount: { increment: 1 } },
          });
          const report = await transaction.lifestyleReport.create({
            data: {
              userId: user.id,
              propertyId,
              role: user.currentRole,
              reportDate,
              payload: payload as unknown as Prisma.InputJsonValue,
            },
          });
          await transaction.auditLog.create({
            data: {
              userId: user.id,
              action: 'generate',
              entityType: 'LifestyleReport',
              entityId: report.id,
              metadata: { propertyId, role: user.currentRole, reportDate },
            },
          });
          return { report, cached: false };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return this.response(
        created.report.payload,
        created.cached,
        created.report.createdAt,
        await this.used(user, reportDate),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.prisma.lifestyleReport.findUnique({
          where: {
            userId_propertyId_role_reportDate: {
              userId: user.id,
              propertyId,
              role: user.currentRole,
              reportDate,
            },
          },
        });
        if (raced)
          return this.response(
            raced.payload,
            true,
            raced.createdAt,
            await this.used(user, reportDate),
          );
      }
      throw error;
    }
  }

  private async assertReportAccess(user: AuthenticatedUser) {
    if (
      !citizenRoles.includes(user.currentRole as (typeof citizenRoles)[number])
    )
      return;
    const active = await this.prisma.subscription.count({
      where: {
        userId: user.id,
        plan: {
          OR: [
            { role: user.currentRole },
            { availableRoles: { has: user.currentRole } },
          ],
        },
        status: {
          in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
        },
        currentPeriodEnd: { gt: new Date() },
      },
    });
    if (!active)
      throw new ForbiddenException(
        'An active citizen subscription is required for lifestyle reports',
      );
  }

  private async used(user: AuthenticatedUser, reportDate: Date) {
    return (
      (
        await this.prisma.lifestyleReportUsage.findUnique({
          where: {
            userId_role_reportDate: {
              userId: user.id,
              role: user.currentRole,
              reportDate,
            },
          },
          select: { reportCount: true },
        })
      )?.reportCount ?? 0
    );
  }

  private response(
    payload: Prisma.JsonValue,
    cached: boolean,
    generatedAt: Date,
    used: number,
  ) {
    return {
      status: 'success',
      data: payload,
      meta: {
        cached,
        generated_at: generatedAt,
        daily_limit: this.dailyLimit,
        remaining: Math.max(0, this.dailyLimit - used),
        reset_at: this.nextUtcDay().toISOString(),
      },
    };
  }

  private buildPayload(
    property: PropertyRecord,
    firstName: string,
    answers: Array<{
      answerText: string | null;
      question: { questionText: string };
      answer: {
        answerText: string;
        minimumAmount: Prisma.Decimal | null;
        maximumAmount: Prisma.Decimal | null;
        area: string | null;
      } | null;
    }>,
    similarHomes: PropertyRecord[],
    videos: Array<{
      id: string;
      title: string;
      description: string | null;
      channelName: string;
      thumbnailUrl: string | null;
      playbackUrl: string;
      categories: Array<{ category: { name: string } }>;
    }>,
    role: RoleSlug,
  ): LifestyleReportPayload {
    const preferenceText = answers
      .flatMap(({ answerText, answer }) => [
        answerText,
        answer?.answerText,
        answer?.area,
      ])
      .filter((value): value is string => Boolean(value))
      .join(' ')
      .toLowerCase();
    const minimums = answers
      .map(({ answer }) => Number(answer?.minimumAmount))
      .filter((value) => value > 0);
    const maximums = answers
      .map(({ answer }) => Number(answer?.maximumAmount))
      .filter((value) => value > 0);
    const price = Number(property.price);
    const budgetMin = minimums.length ? Math.min(...minimums) : null;
    const budgetMax = maximums.length ? Math.max(...maximums) : null;
    const budgetScore = this.budgetScore(price, budgetMin, budgetMax);
    const propertyWords = `${property.homeType} ${property.category}`
      .toLowerCase()
      .split(/\s+/);
    const homeTypeScore =
      preferenceText &&
      propertyWords.some(
        (word) => word.length > 3 && preferenceText.includes(word),
      )
        ? 94
        : 80;
    const locationScore =
      preferenceText &&
      [property.city, property.state, property.address].some((value) =>
        preferenceText.includes(value.toLowerCase()),
      )
        ? 96
        : 82;
    const bedroomScore = Math.min(96, 70 + property.beds * 6);
    const roleScore =
      role === RoleSlug.INVESTOR
        ? property.listingType === 'SALE'
          ? 88
          : 80
        : role === RoleSlug.MILITARY
          ? 86
          : role === RoleSlug.ADVERTISER
            ? 84
            : 88;
    const breakdown = {
      budget: budgetScore,
      home_type: homeTypeScore,
      location: locationScore,
      bedrooms: bedroomScore,
      lifestyle: roleScore,
    };
    const fitScore = Math.round(
      Object.values(breakdown).reduce((sum, value) => sum + value, 0) /
        Object.keys(breakdown).length,
    );
    const location = `${property.address}, ${property.city}, ${property.state} ${property.postalCode}`;
    const roleLabel = this.roleLabel(role);
    const budgetCopy = budgetMax
      ? price <= budgetMax && (!budgetMin || price >= budgetMin)
        ? 'The listing falls inside your saved budget range.'
        : 'The listing price sits outside your saved range, so financing and trade-offs deserve a closer look.'
      : 'No numeric budget was saved, so the score treats price as a neutral factor.';
    const tags = [
      property.homeType,
      `${property.beds} bedrooms`,
      property.city,
      roleLabel,
    ];
    const rankedSimilar = similarHomes
      .map((home) => ({
        home,
        rank:
          (home.city === property.city ? 3 : 0) +
          (home.category === property.category ? 2 : 0) +
          (home.homeType === property.homeType ? 2 : 0),
      }))
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 3);
    return {
      property_id: property.id,
      property_name: property.name,
      property_location: location,
      price,
      price_display: this.currency(price),
      beds: property.beds,
      baths: Number(property.baths),
      square_feet: property.squareFeet,
      property_type: property.homeType,
      image_url: property.images[0]?.url ?? null,
      fit_score: fitScore,
      lifestyle_match: `${fitScore >= 85 ? 'Strong' : fitScore >= 70 ? 'Good' : 'Considered'} ${roleLabel.toLowerCase()} fit`,
      conversational_summary: `${firstName}, ${property.name} scores ${fitScore}/100 against your current ${roleLabel.toLowerCase()} profile. ${budgetCopy} Its ${property.beds}-bedroom ${property.homeType.toLowerCase()} layout and ${property.city} location are the strongest concrete signals in this comparison.`,
      life_style_text: `An explainable property-to-profile comparison using saved answers and live listing data.`,
      score_breakdown: breakdown,
      why_fits: [
        { title: 'Budget alignment', description: budgetCopy, icon: '💰' },
        {
          title: 'Home profile',
          description: `${property.beds} bedrooms, ${Number(property.baths)} baths and ${property.squareFeet.toLocaleString('en-US')} sq ft provide a clear space baseline.`,
          icon: '🛏',
        },
        {
          title: 'Location context',
          description: `${property.city}, ${property.state} is compared with the location information saved during onboarding.`,
          icon: '📍',
        },
        {
          title: `${roleLabel} lens`,
          description: this.roleInsight(role, property),
          icon: '🏘',
        },
      ],
      neighborhood_snapshot: {
        listing_area: `${property.city}, ${property.state}`,
        home_profile: `${property.homeType} · ${property.category}`,
        listing_readiness: property.featured
          ? 'Featured published listing'
          : 'Published listing',
      },
      commute_family_living_heading:
        'Practical details to verify before making a decision',
      commute_family_living: [
        {
          icon: '🚗',
          description:
            'Confirm commute times for your actual destinations and travel window.',
        },
        {
          icon: '🏫',
          description:
            'Verify schools, services and eligibility directly with the relevant providers.',
        },
        {
          icon: '🚶',
          description:
            'Visit the area at different times to assess noise, access and daily convenience.',
        },
      ],
      tags,
      banner_tags: tags,
      similar_homes: rankedSimilar.map(({ home, rank }) => ({
        id: home.id,
        slug: home.slug,
        name: home.name,
        address: `${home.address}, ${home.city}, ${home.state}`,
        city: home.city,
        price: Number(home.price),
        price_display: this.currency(Number(home.price)),
        beds: home.beds,
        baths: Number(home.baths),
        square_feet: home.squareFeet,
        image_url: home.images[0]?.url ?? null,
        match_pct: Math.min(96, 72 + rank * 3),
      })),
      recommended_videos: videos.map((video) => ({
        id: video.id,
        title: video.title,
        description: video.description,
        channel: { name: video.channelName },
        video_image: video.thumbnailUrl,
        video_url: video.playbackUrl,
        categories: video.categories.map(({ category }) => category.name),
      })),
      nearby_places: [],
      nearby_provider: {
        enabled: false,
        message:
          'Verified nearby-place travel times become available when a production maps provider is configured.',
      },
      scoring_method:
        'Deterministic profile/listing comparison; no external AI or maps data is represented as verified.',
    };
  }

  private budgetScore(
    price: number,
    minimum: number | null,
    maximum: number | null,
  ) {
    if (!minimum && !maximum) return 80;
    if ((!minimum || price >= minimum) && (!maximum || price <= maximum))
      return 96;
    const boundary = price < (minimum ?? 0) ? minimum! : maximum!;
    const difference = Math.abs(price - boundary) / Math.max(boundary, 1);
    return Math.max(35, Math.round(90 - difference * 100));
  }

  private roleLabel(role: RoleSlug) {
    return role === RoleSlug.KAMAINA
      ? "Kama'aina"
      : role.charAt(0) + role.slice(1).toLowerCase();
  }

  private roleInsight(role: RoleSlug, property: PropertyRecord) {
    if (role === RoleSlug.INVESTOR)
      return 'The report highlights price, property type and comparable listings; yield and appreciation still require independent financial analysis.';
    if (role === RoleSlug.MILITARY)
      return 'The report emphasizes relocation practicality while leaving commute and eligibility claims for direct verification.';
    if (role === RoleSlug.ADVERTISER)
      return 'The report converts listing facts into audience-ready positioning without inventing external engagement or demographic data.';
    return `${property.city} location and the home's space profile are compared with locally focused preferences.`;
  }

  private currency(value: number) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(value);
  }

  private utcDay(date: Date) {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  }

  private nextUtcDay() {
    const next = this.utcDay(new Date());
    next.setUTCDate(next.getUTCDate() + 1);
    return next;
  }
}
