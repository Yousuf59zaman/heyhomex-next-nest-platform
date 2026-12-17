import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdvertisementStatus, PaymentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AdvertisementLedgerQueryDto,
  AdvertisementListQueryDto,
  AdvertisementMutationDto,
  AdvertisementPlacementsDto,
  AdvertisementVideoQueryDto,
  AdvertisementVideosDto,
} from './dto/advertisement-workflow.dto';

const campaignInclude = {
  placement: true,
  events: { select: { id: true, type: true, createdAt: true } },
  placementAttachments: {
    include: { placement: true },
    orderBy: { displayOrder: 'asc' },
  },
  videoAttachments: {
    include: { video: true },
    orderBy: { displayOrder: 'asc' },
  },
} satisfies Prisma.AdvertisementInclude;

type CampaignRecord = Prisma.AdvertisementGetPayload<{
  include: typeof campaignInclude;
}>;

@Injectable()
export class AdvertisementsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(advertiserId: string, query: AdvertisementListQueryDto) {
    const perPage = query.length ?? query.limit ?? query.per_page;
    const where: Prisma.AdvertisementWhereInput = {
      advertiserId,
      deletedAt: null,
      ...(query.title?.trim() && {
        title: { contains: query.title.trim(), mode: 'insensitive' },
      }),
    };
    const [items, total, rates] = await Promise.all([
      this.prisma.advertisement.findMany({
        where,
        include: campaignInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.advertisement.count({ where }),
      this.rates(),
    ]);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.campaignDto(item, rates)),
        meta: paginationMeta(query.page, perPage, total),
        permissions: { add: true, edit: true, delete: true },
      },
    };
  }

  async show(advertiserId: string, id: string) {
    const [item, rates] = await Promise.all([
      this.ownedCampaign(advertiserId, id),
      this.rates(),
    ]);
    return { status: 'success', data: this.campaignDto(item, rates) };
  }

  async placements() {
    const items = await this.prisma.adPlacement.findMany({
      where: { active: true, deletedAt: null },
      orderBy: [{ createdAt: 'asc' }, { name: 'asc' }],
    });
    return {
      status: 'success',
      data: {
        data: items.map((item) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
          width: item.width,
          height: item.height,
          status: 1,
        })),
      },
    };
  }

  async videos(query: AdvertisementVideoQueryDto) {
    const items = await this.prisma.video.findMany({
      where: {
        published: true,
        deletedAt: null,
        ...(query.search?.trim() && {
          OR: [
            { title: { contains: query.search.trim(), mode: 'insensitive' } },
            { address: { contains: query.search.trim(), mode: 'insensitive' } },
          ],
        }),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const withDistance = items.map((item) => ({
      item,
      distance:
        query.latitude !== undefined &&
        query.longitude !== undefined &&
        item.latitude !== null &&
        item.longitude !== null
          ? this.distanceKm(
              query.latitude,
              query.longitude,
              item.latitude,
              item.longitude,
            )
          : null,
    }));
    if (query.latitude !== undefined && query.longitude !== undefined) {
      withDistance.sort(
        (left, right) =>
          (left.distance ?? Number.POSITIVE_INFINITY) -
          (right.distance ?? Number.POSITIVE_INFINITY),
      );
    }
    return {
      status: 'success',
      data: withDistance.map(({ item, distance }) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        video_image: item.thumbnailUrl,
        video_url: item.playbackUrl,
        duration: item.duration,
        address: item.address,
        location:
          item.latitude !== null && item.longitude !== null
            ? { latitude: item.latitude, longitude: item.longitude }
            : null,
        distance_km: distance === null ? null : Number(distance.toFixed(2)),
        user_types: item.userTypes,
        channel: { name: item.channelName },
        created_at: item.createdAt,
      })),
    };
  }

  async create(advertiserId: string, dto: AdvertisementMutationDto) {
    const { startsAt, endsAt } = this.campaignDates(dto);
    const placement = await this.activePlacement(dto.placement_id);
    const item = await this.prisma.advertisement.create({
      data: {
        advertiserId,
        placementId: placement.id,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        destinationUrl: dto.redirect_url.trim(),
        imageUrl: dto.media_url.trim(),
        mediaType: dto.type,
        chargeForImpression: dto.charge_for_impression,
        chargeForClick: dto.charge_for_click,
        status: AdvertisementStatus.PENDING_REVIEW,
        startsAt,
        endsAt,
        budget: 0,
        placementAttachments: {
          create: { placementId: placement.id, displayOrder: 1, active: true },
        },
      },
      include: campaignInclude,
    });
    await this.audit(advertiserId, 'create', item.id, {
      fields: [
        'title',
        'description',
        'type',
        'media_url',
        'redirect_url',
        'charge_for_impression',
        'charge_for_click',
        'starts_at',
        'ends_at',
        'placement_id',
      ],
    });
    return {
      status: 'success',
      message: 'Advertisement created and sent for admin approval.',
      data: this.campaignDto(item, await this.rates()),
    };
  }

  async update(
    advertiserId: string,
    id: string,
    dto: AdvertisementMutationDto,
  ) {
    const existing = await this.ownedCampaign(advertiserId, id);
    this.assertMutable(existing);
    const { startsAt, endsAt } = this.campaignDates(dto);
    const placement = await this.activePlacement(dto.placement_id);
    const item = await this.prisma.advertisement.update({
      where: { id },
      data: {
        placementId: placement.id,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        destinationUrl: dto.redirect_url.trim(),
        imageUrl: dto.media_url.trim(),
        mediaType: dto.type,
        chargeForImpression: dto.charge_for_impression,
        chargeForClick: dto.charge_for_click,
        status: AdvertisementStatus.PENDING_REVIEW,
        startsAt,
        endsAt,
        placementAttachments: {
          upsert: {
            where: {
              advertisementId_placementId: {
                advertisementId: id,
                placementId: placement.id,
              },
            },
            update: { active: true },
            create: {
              placementId: placement.id,
              displayOrder: 1,
              active: true,
            },
          },
        },
      },
      include: campaignInclude,
    });
    await this.audit(advertiserId, 'update', id, {
      reviewStatus: AdvertisementStatus.PENDING_REVIEW,
    });
    return {
      status: 'success',
      message: 'Advertisement updated and returned to admin review.',
      data: this.campaignDto(item, await this.rates()),
    };
  }

  async delete(advertiserId: string, id: string) {
    await this.ownedCampaign(advertiserId, id);
    await this.prisma.advertisement.update({
      where: { id },
      data: { deletedAt: new Date(), status: AdvertisementStatus.PAUSED },
    });
    await this.audit(advertiserId, 'delete', id);
    return { status: 'success', message: 'Advertisement deleted.' };
  }

  async toggleStatus(advertiserId: string, id: string) {
    const existing = await this.ownedCampaign(advertiserId, id);
    if (
      existing.status === AdvertisementStatus.REJECTED ||
      existing.status === AdvertisementStatus.PENDING_REVIEW ||
      existing.status === AdvertisementStatus.DRAFT
    ) {
      throw new ConflictException(
        'Only approved advertisements can be activated or paused',
      );
    }
    if (existing.status === AdvertisementStatus.EXPIRED) {
      throw new ConflictException('Expired advertisements cannot be activated');
    }
    const rates = await this.rates();
    const balance = this.remainingBalance(existing, rates);
    const nextStatus =
      existing.status === AdvertisementStatus.ACTIVE
        ? AdvertisementStatus.PAUSED
        : AdvertisementStatus.ACTIVE;
    if (nextStatus === AdvertisementStatus.ACTIVE && balance <= 0) {
      throw new HttpException(
        'Advertisement balance is insufficient. Add funds before activation.',
        402,
      );
    }
    if (
      nextStatus === AdvertisementStatus.ACTIVE &&
      existing.endsAt < new Date()
    ) {
      throw new ConflictException('Advertisement end date has passed');
    }
    const item = await this.prisma.advertisement.update({
      where: { id },
      data: { status: nextStatus },
      include: campaignInclude,
    });
    await this.audit(advertiserId, 'status-update', id, { status: nextStatus });
    return {
      status: 'success',
      message:
        nextStatus === AdvertisementStatus.ACTIVE
          ? 'Advertisement activated.'
          : 'Advertisement paused.',
      data: this.campaignDto(item, rates),
    };
  }

  async attachPlacements(
    advertiserId: string,
    id: string,
    dto: AdvertisementPlacementsDto,
  ) {
    const campaign = await this.ownedCampaign(advertiserId, id);
    this.assertMutable(campaign);
    const ids = dto.ads_places.map((item) => item.ads_place_id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Each placement can only be attached once');
    }
    const available = await this.prisma.adPlacement.findMany({
      where: { id: { in: ids }, active: true, deletedAt: null },
      select: { id: true },
    });
    if (available.length !== ids.length) {
      throw new BadRequestException('One or more placements are unavailable');
    }
    await this.prisma.$transaction(async (transaction) => {
      await transaction.advertisementPlacement.deleteMany({
        where: { advertisementId: id, placementId: { notIn: ids } },
      });
      for (const item of dto.ads_places) {
        await transaction.advertisementPlacement.upsert({
          where: {
            advertisementId_placementId: {
              advertisementId: id,
              placementId: item.ads_place_id,
            },
          },
          update: {
            displayOrder: item.display_order,
            active: item.is_active,
          },
          create: {
            advertisementId: id,
            placementId: item.ads_place_id,
            displayOrder: item.display_order,
            active: item.is_active,
          },
        });
      }
    });
    await this.audit(advertiserId, 'attach-placements', id, {
      placementIds: ids,
    });
    return this.show(advertiserId, id);
  }

  async detachPlacement(advertiserId: string, id: string, placementId: string) {
    const campaign = await this.ownedCampaign(advertiserId, id);
    this.assertMutable(campaign);
    const result = await this.prisma.advertisementPlacement.deleteMany({
      where: { advertisementId: id, placementId },
    });
    if (!result.count)
      throw new NotFoundException('Attached placement not found');
    await this.audit(advertiserId, 'detach-placement', id, { placementId });
    return this.show(advertiserId, id);
  }

  async attachVideos(
    advertiserId: string,
    id: string,
    dto: AdvertisementVideosDto,
  ) {
    const campaign = await this.ownedCampaign(advertiserId, id);
    this.assertMutable(campaign);
    const ids = dto.videos.map((item) => item.video_id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Each video can only be attached once');
    }
    const available = await this.prisma.video.count({
      where: { id: { in: ids }, published: true, deletedAt: null },
    });
    if (available !== ids.length) {
      throw new BadRequestException('One or more videos are unavailable');
    }
    await this.prisma.$transaction(async (transaction) => {
      await transaction.advertisementVideo.deleteMany({
        where: { advertisementId: id, videoId: { notIn: ids } },
      });
      for (const item of dto.videos) {
        await transaction.advertisementVideo.upsert({
          where: {
            advertisementId_videoId: {
              advertisementId: id,
              videoId: item.video_id,
            },
          },
          update: {
            displayTime: item.display_time,
            displayOrder: item.display_order,
            active: item.is_active,
          },
          create: {
            advertisementId: id,
            videoId: item.video_id,
            displayTime: item.display_time,
            displayOrder: item.display_order,
            active: item.is_active,
          },
        });
      }
    });
    await this.audit(advertiserId, 'attach-videos', id, { videoIds: ids });
    return this.show(advertiserId, id);
  }

  async detachVideo(advertiserId: string, id: string, videoId: string) {
    const campaign = await this.ownedCampaign(advertiserId, id);
    this.assertMutable(campaign);
    const result = await this.prisma.advertisementVideo.deleteMany({
      where: { advertisementId: id, videoId },
    });
    if (!result.count) throw new NotFoundException('Attached video not found');
    await this.audit(advertiserId, 'detach-video', id, { videoId });
    return this.show(advertiserId, id);
  }

  async deposit(advertiserId: string, id: string, amount: number) {
    await this.ownedCampaign(advertiserId, id);
    const providerReference = `reviewer-ad-${id}-${randomUUID()}`;
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.advertisement.update({
        where: { id },
        data: { budget: { increment: amount } },
      }),
      this.prisma.advertisementLedger.create({
        data: {
          advertisementId: id,
          type: 'credit',
          action: 'deposit',
          amount,
          providerReference,
        },
      }),
      this.prisma.payment.create({
        data: {
          userId: advertiserId,
          amount,
          currency: 'USD',
          status: PaymentStatus.PAID,
          provider: 'reviewer-demo',
          providerReference,
          invoiceNumber: `AD-${now.getTime()}`,
          providerCreatedAt: now,
          paidAt: now,
        },
      }),
    ]);
    await this.audit(advertiserId, 'deposit', id, {
      amount,
      provider: 'reviewer-demo',
    });
    const response = await this.show(advertiserId, id);
    return {
      ...response,
      message:
        'Reviewer-safe funds were recorded in PostgreSQL. No external card charge was made.',
    };
  }

  async ledgers(
    advertiserId: string,
    id: string,
    query: AdvertisementLedgerQueryDto,
  ) {
    const campaign = await this.ownedCampaign(advertiserId, id);
    const rates = await this.rates();
    const persisted = await this.prisma.advertisementLedger.findMany({
      where: { advertisementId: id },
      orderBy: { createdAt: 'desc' },
    });
    const rows = [
      ...persisted.map((entry) => ({
        id: entry.id,
        type: entry.type,
        action: entry.action,
        amount: Number(entry.amount),
        providerReference: entry.providerReference,
        createdAt: entry.createdAt,
      })),
      ...campaign.events.map((event) => ({
        id: `event-${event.id}`,
        type: 'debit',
        action: event.type === 'click' ? 'click' : 'impression',
        amount:
          event.type === 'click'
            ? campaign.chargeForClick
              ? rates.cpc
              : 0
            : campaign.chargeForImpression
              ? rates.cpm / 1000
              : 0,
        providerReference: null,
        createdAt: event.createdAt,
      })),
    ]
      .filter(
        (row) =>
          this.ledgerType(query.type) === null ||
          row.type === this.ledgerType(query.type),
      )
      .filter(
        (row) =>
          this.ledgerAction(query.action) === null ||
          row.action === this.ledgerAction(query.action),
      )
      .sort(
        (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
      );
    const perPage = query.length ?? query.limit ?? query.per_page;
    const pageRows = rows.slice(
      (query.page - 1) * perPage,
      query.page * perPage,
    );
    return {
      status: 'success',
      data: {
        data: pageRows.map((row) => ({
          id: row.id,
          type: row.type === 'credit' ? 1 : 2,
          type_label: row.type === 'credit' ? 'Credit' : 'Debit',
          action: row.action === 'deposit' ? 1 : row.action === 'click' ? 2 : 3,
          action_label:
            row.action === 'deposit'
              ? 'Deposit'
              : row.action === 'click'
                ? 'Click'
                : 'Impression',
          amount: Number(row.amount.toFixed(5)),
          stripe_invoice_id: row.providerReference,
          created_at: row.createdAt,
        })),
        meta: paginationMeta(query.page, perPage, rows.length),
      },
    };
  }

  async dashboard(advertiserId: string) {
    const [statusGroups, events, spend] = await this.prisma.$transaction([
      this.prisma.advertisement.groupBy({
        by: ['status'],
        where: { advertiserId, deletedAt: null },
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.advertisementEvent.groupBy({
        by: ['type'],
        where: { advertisement: { advertiserId, deletedAt: null } },
        orderBy: { type: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.advertisement.aggregate({
        where: {
          advertiserId,
          deletedAt: null,
          status: AdvertisementStatus.ACTIVE,
        },
        _sum: { budget: true },
      }),
    ]);
    const count = (type: string) =>
      this.groupCount(events.find((item) => item.type === type)?._count);
    const impressions = count('impression');
    const clicks = count('click');
    return {
      status: true,
      data: {
        total_campaigns: statusGroups.reduce(
          (sum, item) => sum + this.groupCount(item._count),
          0,
        ),
        active_campaigns: this.groupCount(
          statusGroups.find((item) => item.status === 'ACTIVE')?._count,
        ),
        impressions,
        clicks,
        click_through_rate:
          impressions > 0
            ? Number(((clicks / impressions) * 100).toFixed(2))
            : 0,
        active_budget: Number(spend._sum.budget ?? 0),
      },
    };
  }

  async pieChart(advertiserId: string) {
    const groups = await this.prisma.advertisement.groupBy({
      by: ['status'],
      where: { advertiserId, deletedAt: null },
      orderBy: { status: 'asc' },
      _count: { _all: true },
    });
    return {
      status: true,
      data: groups.map((group) => ({
        label: group.status,
        value: this.groupCount(group._count),
      })),
    };
  }

  async lineGraph(advertiserId: string) {
    const events = await this.prisma.advertisementEvent.findMany({
      where: { advertisement: { advertiserId, deletedAt: null } },
      select: { type: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    const byDate = new Map<string, { impressions: number; clicks: number }>();
    for (const event of events) {
      const date = event.createdAt.toISOString().slice(0, 10);
      const point = byDate.get(date) ?? { impressions: 0, clicks: 0 };
      if (event.type === 'impression') point.impressions += 1;
      if (event.type === 'click') point.clicks += 1;
      byDate.set(date, point);
    }
    return {
      status: true,
      data: [...byDate.entries()].map(([date, point]) => ({ date, ...point })),
    };
  }

  private async ownedCampaign(advertiserId: string, id: string) {
    const item = await this.prisma.advertisement.findFirst({
      where: { id, advertiserId, deletedAt: null },
      include: campaignInclude,
    });
    if (!item) throw new NotFoundException('Advertisement not found');
    return item;
  }

  private assertMutable(item: CampaignRecord) {
    if (item.status === AdvertisementStatus.REJECTED) {
      throw new ConflictException('Denied advertisements cannot be edited');
    }
    if (item.status === AdvertisementStatus.EXPIRED) {
      throw new ConflictException('Expired advertisements cannot be edited');
    }
  }

  private async activePlacement(id: string) {
    const placement = await this.prisma.adPlacement.findFirst({
      where: { id, active: true, deletedAt: null },
    });
    if (!placement) throw new BadRequestException('Placement is unavailable');
    return placement;
  }

  private campaignDates(dto: AdvertisementMutationDto) {
    const startsAt = this.dateBoundary(dto.starts_at, false);
    const endsAt = this.dateBoundary(dto.ends_at, true);
    if (endsAt <= startsAt) {
      throw new BadRequestException('End date must be after start date');
    }
    return { startsAt, endsAt };
  }

  private dateBoundary(value: string, endOfDay: boolean) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(
        `${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`,
      );
    }
    return new Date(value);
  }

  private async rates() {
    const setting = await this.prisma.adSetting.findUnique({
      where: { id: 'global' },
    });
    return {
      cpc: Number(setting?.cpcValue ?? 0.75),
      cpm: Number(setting?.cpmValue ?? 8),
    };
  }

  private campaignDto(
    item: CampaignRecord,
    rates: { cpc: number; cpm: number },
  ) {
    const totalClicks = item.events.filter(
      ({ type }) => type === 'click',
    ).length;
    const totalImpressions = item.events.filter(
      ({ type }) => type === 'impression',
    ).length;
    const approvedAdminStatus =
      item.status === AdvertisementStatus.REJECTED
        ? 2
        : item.status === AdvertisementStatus.DRAFT ||
            item.status === AdvertisementStatus.PENDING_REVIEW
          ? 0
          : 1;
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      type: item.mediaType,
      media_url: item.imageUrl,
      media_path: item.imageUrl,
      image_url: item.imageUrl,
      redirect_url: item.destinationUrl,
      destination_url: item.destinationUrl,
      charge_for_impression: item.chargeForImpression,
      charge_for_click: item.chargeForClick,
      status: item.status === AdvertisementStatus.ACTIVE ? 1 : 0,
      status_label: this.statusLabel(item.status),
      approved_admin_status: approvedAdminStatus,
      approved_admin_status_name:
        approvedAdminStatus === 1
          ? 'Approved'
          : approvedAdminStatus === 2
            ? 'Denied'
            : 'Pending',
      budget: Number(item.budget),
      remaining_balance: this.remainingBalance(item, rates),
      starts_at: item.startsAt,
      ends_at: item.endsAt,
      cpc: rates.cpc,
      cpm: rates.cpm,
      total_clicks: totalClicks,
      total_impressions: totalImpressions,
      total_events: item.events.length,
      placement: {
        id: item.placement.id,
        name: item.placement.name,
        slug: item.placement.slug,
        width: item.placement.width,
        height: item.placement.height,
      },
      ads_places: item.placementAttachments.map((attachment) => ({
        id: attachment.placement.id,
        ads_place_id: attachment.placement.id,
        name: attachment.placement.name,
        slug: attachment.placement.slug,
        width: attachment.placement.width,
        height: attachment.placement.height,
        display_order: attachment.displayOrder,
        is_active: attachment.active,
      })),
      videos: item.videoAttachments.map((attachment) => ({
        id: attachment.video.id,
        title: attachment.video.title,
        video_image: attachment.video.thumbnailUrl,
        video_url: attachment.video.playbackUrl,
        duration: attachment.video.duration,
        display_time: attachment.displayTime,
        display_order: attachment.displayOrder,
        is_active: attachment.active,
      })),
      created_at: item.createdAt,
    };
  }

  private remainingBalance(
    item: CampaignRecord,
    rates: { cpc: number; cpm: number },
  ) {
    const clicks = item.events.filter(({ type }) => type === 'click').length;
    const impressions = item.events.filter(
      ({ type }) => type === 'impression',
    ).length;
    const debit =
      (item.chargeForClick ? clicks * rates.cpc : 0) +
      (item.chargeForImpression ? (impressions / 1000) * rates.cpm : 0);
    return Number(Math.max(0, Number(item.budget) - debit).toFixed(2));
  }

  private statusLabel(status: AdvertisementStatus) {
    return status
      .toLocaleLowerCase('en-US')
      .replaceAll('_', ' ')
      .replace(/(^|\s)\w/g, (letter) => letter.toUpperCase());
  }

  private ledgerType(value: AdvertisementLedgerQueryDto['type']) {
    if (!value) return null;
    return value === '1' || value === 'credit' ? 'credit' : 'debit';
  }

  private ledgerAction(value: AdvertisementLedgerQueryDto['action']) {
    if (!value) return null;
    if (value === '1' || value === 'deposit') return 'deposit';
    if (value === '2' || value === 'click') return 'click';
    return 'impression';
  }

  private distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const radians = (degrees: number) => (degrees * Math.PI) / 180;
    const dLat = radians(lat2 - lat1);
    const dLon = radians(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(radians(lat1)) *
        Math.cos(radians(lat2)) *
        Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  private groupCount(value: true | { _all?: number } | undefined) {
    return typeof value === 'object' ? (value._all ?? 0) : 0;
  }

  private async audit(
    userId: string,
    action: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ) {
    await this.prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType: 'Advertisement',
        entityId,
        metadata: metadata as Prisma.InputJsonValue | undefined,
      },
    });
  }
}
