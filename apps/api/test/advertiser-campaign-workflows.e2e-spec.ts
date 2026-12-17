import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AdvertisementStatus, RoleSlug } from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface CampaignResponse {
  data: {
    id: string;
    title: string;
    status: number;
    status_label: string;
    approved_admin_status: number;
    budget: number;
    remaining_balance: number;
    ads_places: Array<{
      id: string;
      display_order: number;
      is_active: boolean;
    }>;
    videos: Array<{ id: string; display_time: number; display_order: number }>;
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Advertiser campaign workflow contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let advertiserBearer: { Authorization: string };
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let primaryPlacementId: string;
  let advertiserId: string;
  let campaignId = '';
  const stamp = Date.now();
  const title = `QA island campaign ${stamp}`;
  const placementId = `qa-ad-placement-${stamp}`;
  const videoId = `qa-ad-video-${stamp}`;

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = fixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);

    const [advertiser, admin, citizen] = await Promise.all([
      request(server).post('/api/auth/reviewer').send({ role: 'ADVERTISER' }),
      request(server).post('/api/auth/reviewer').send({ role: 'ADMIN' }),
      request(server).post('/api/auth/reviewer').send({ role: 'KAMAINA' }),
    ]);
    expect(advertiser.status).toBe(201);
    expect(admin.status).toBe(201);
    expect(citizen.status).toBe(201);
    advertiserBearer = {
      Authorization: `Bearer ${json<AuthResponse>(advertiser.text).data.token}`,
    };
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(admin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizen.text).data.token}`,
    };

    const reviewer = await prisma.user.findUniqueOrThrow({
      where: { email: 'advertiser.reviewer@heyhomex.local' },
      select: { id: true },
    });
    advertiserId = reviewer.id;
    const primaryPlacement = await prisma.adPlacement.findFirstOrThrow({
      where: { active: true, deletedAt: null },
      select: { id: true },
    });
    primaryPlacementId = primaryPlacement.id;
    await prisma.adPlacement.create({
      data: {
        id: placementId,
        name: `QA campaign sidebar ${stamp}`,
        slug: `qa-campaign-sidebar-${stamp}`,
        width: 420,
        height: 640,
      },
    });
    await prisma.video.create({
      data: {
        id: videoId,
        title: `QA neighborhood video ${stamp}`,
        description: 'Campaign attachment lifecycle fixture',
        channelName: 'HeyHomex QA',
        playbackUrl: 'https://example.com/qa-neighborhood.m3u8',
        duration: '38',
        address: 'Honolulu, Hawaii',
        latitude: 21.3099,
        longitude: -157.8581,
        userTypes: [RoleSlug.KAMAINA, RoleSlug.INVESTOR],
      },
    });
  });

  afterAll(async () => {
    if (campaignId) {
      await prisma.payment.deleteMany({
        where: {
          providerReference: { startsWith: `reviewer-ad-${campaignId}-` },
        },
      });
      await prisma.auditLog.deleteMany({
        where: { entityType: 'Advertisement', entityId: campaignId },
      });
      await prisma.advertisement.deleteMany({ where: { id: campaignId } });
    }
    await prisma.video.deleteMany({ where: { id: videoId } });
    await prisma.adPlacement.deleteMany({ where: { id: placementId } });
    await app.close();
  });

  it('protects advertiser references and exposes source-compatible options', async () => {
    await request(server)
      .get('/api/advertiser/advertisements/list')
      .set(citizenBearer)
      .expect(403);
    const placements = await request(server)
      .get('/api/advertiser/advertisements/ads-places/list')
      .set(advertiserBearer)
      .expect(200);
    expect(
      json<{ data: { data: Array<{ id: string }> } }>(placements.text).data
        .data,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: placementId })]),
    );
    const videos = await request(server)
      .get('/api/advertiser/advertisements/videos/list')
      .query({ search: 'neighborhood', latitude: 21.3, longitude: -157.85 })
      .set(advertiserBearer)
      .expect(200);
    const video = json<{
      data: Array<{ id: string; distance_km: number }>;
    }>(videos.text).data.find((item) => item.id === videoId);
    expect(video?.id).toBe(videoId);
    expect(typeof video?.distance_km).toBe('number');
  });

  it('persists create, edit, placement, and video attachment workflows', async () => {
    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const endsAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const created = await request(server)
      .post('/api/advertiser/advertisements/store')
      .set(advertiserBearer)
      .send({
        title,
        description: 'Initial campaign workflow copy',
        type: 2,
        media_url: 'https://example.com/reviewer-campaign.m3u8',
        redirect_url: 'https://example.com/island-homes',
        charge_for_impression: true,
        charge_for_click: true,
        starts_at: startsAt,
        ends_at: endsAt,
        placement_id: primaryPlacementId,
      })
      .expect(201);
    const createdItem = json<CampaignResponse>(created.text).data;
    campaignId = createdItem.id;
    expect(createdItem).toMatchObject({
      title,
      approved_admin_status: 0,
      budget: 0,
      ads_places: [expect.objectContaining({ id: primaryPlacementId })],
    });

    const updated = await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/update`)
      .set(advertiserBearer)
      .send({
        title: `${title} updated`,
        description: 'Updated campaign workflow copy',
        type: 2,
        media_url: 'https://example.com/reviewer-campaign-v2.m3u8',
        redirect_url: 'https://example.com/island-homes/updated',
        charge_for_impression: false,
        charge_for_click: true,
        starts_at: startsAt,
        ends_at: endsAt,
        placement_id: placementId,
        _method: 'PATCH',
      })
      .expect(201);
    expect(json<CampaignResponse>(updated.text).data).toMatchObject({
      title: `${title} updated`,
      approved_admin_status: 0,
    });

    const attachedPlaces = await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/attach-place`)
      .set(advertiserBearer)
      .send({
        ads_places: [
          {
            ads_place_id: primaryPlacementId,
            display_order: 2,
            is_active: false,
          },
          { ads_place_id: placementId, display_order: 1, is_active: true },
        ],
      })
      .expect(201);
    expect(json<CampaignResponse>(attachedPlaces.text).data.ads_places).toEqual(
      [
        expect.objectContaining({
          id: placementId,
          display_order: 1,
          is_active: true,
        }),
        expect.objectContaining({
          id: primaryPlacementId,
          display_order: 2,
          is_active: false,
        }),
      ],
    );

    const attachedVideos = await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/attach-video`)
      .set(advertiserBearer)
      .send({
        videos: [
          {
            video_id: videoId,
            display_time: 24,
            display_order: 3,
            is_active: true,
          },
        ],
      })
      .expect(201);
    expect(json<CampaignResponse>(attachedVideos.text).data.videos).toEqual([
      expect.objectContaining({
        id: videoId,
        display_time: 24,
        display_order: 3,
      }),
    ]);

    const stored = await prisma.advertisement.findUniqueOrThrow({
      where: { id: campaignId },
      include: { placementAttachments: true, videoAttachments: true },
    });
    expect(stored).toMatchObject({
      advertiserId,
      status: AdvertisementStatus.PENDING_REVIEW,
      mediaType: 2,
      chargeForImpression: false,
      chargeForClick: true,
    });
    expect(stored.placementAttachments).toHaveLength(2);
    expect(stored.videoAttachments).toHaveLength(1);

    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/attach-place`)
      .set(advertiserBearer)
      .send({
        ads_places: [
          { ads_place_id: placementId, display_order: 1, is_active: true },
          { ads_place_id: placementId, display_order: 2, is_active: true },
        ],
      })
      .expect(400);
  });

  it('enforces approval and balance rules, records ledger entries, and soft-deletes', async () => {
    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/toggle-status`)
      .set(advertiserBearer)
      .expect(409);
    await request(server)
      .post(`/api/admin/advertisements/${campaignId}/toggle-approval`)
      .set(adminBearer)
      .send({ approved_admin_status: 1 })
      .expect(201);
    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/toggle-status`)
      .set(advertiserBearer)
      .expect(201);
    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/toggle-status`)
      .set(advertiserBearer)
      .expect(402);

    const deposited = await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/deposit`)
      .set(advertiserBearer)
      .send({ amount: 25.5 })
      .expect(201);
    expect(json<CampaignResponse>(deposited.text).data).toMatchObject({
      budget: 25.5,
      remaining_balance: 25.5,
    });
    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/toggle-status`)
      .set(advertiserBearer)
      .expect(201);

    const ledger = await request(server)
      .get(`/api/advertiser/advertisements/${campaignId}/ledgers`)
      .query({ page: 1, length: 20, type: 'credit', action: 'deposit' })
      .set(advertiserBearer)
      .expect(200);
    const ledgerRows = json<{
      data: {
        data: Array<{
          type_label: string;
          action_label: string;
          amount: number;
        }>;
      };
    }>(ledger.text).data.data;
    expect(ledgerRows).toEqual([
      expect.objectContaining({
        type_label: 'Credit',
        action_label: 'Deposit',
        amount: 25.5,
      }),
    ]);

    await request(server)
      .post(`/api/admin/advertisements/${campaignId}/toggle-approval`)
      .set(adminBearer)
      .send({ approved_admin_status: 2, message: 'QA rejection boundary' })
      .expect(201);
    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/attach-video`)
      .set(advertiserBearer)
      .send({ videos: [] })
      .expect(409);
    await request(server)
      .post(`/api/advertiser/advertisements/${campaignId}/delete`)
      .set(advertiserBearer)
      .send({ _method: 'DELETE' })
      .expect(201);

    const hidden = await request(server)
      .get('/api/advertiser/advertisements/list')
      .query({ title, page: 1, length: 10 })
      .set(advertiserBearer)
      .expect(200);
    expect(
      json<{ data: { data: unknown[] } }>(hidden.text).data.data,
    ).toHaveLength(0);
    const deleted = await prisma.advertisement.findUniqueOrThrow({
      where: { id: campaignId },
    });
    expect(deleted.deletedAt).toBeInstanceOf(Date);
  });
});
