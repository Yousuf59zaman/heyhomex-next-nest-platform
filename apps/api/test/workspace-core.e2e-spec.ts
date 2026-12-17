import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  LeadStatus,
  ListingStatus,
  ListingType,
  RoleSlug,
} from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Core citizen and agent workspace contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let citizenId: string;
  let advertiserId: string;
  let propertyId: string;
  let leadId: string;
  const notificationIds: string[] = [];
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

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
    citizenId = (
      await prisma.user.findUniqueOrThrow({
        where: { email: 'citizen.reviewer@heyhomex.local' },
        select: { id: true },
      })
    ).id;
    advertiserId = (
      await prisma.user.findUniqueOrThrow({
        where: { email: 'advertiser.reviewer@heyhomex.local' },
        select: { id: true },
      })
    ).id;
    propertyId = (
      await prisma.property.create({
        data: {
          slug: `workspace-qa-home-${stamp}`,
          name: `Workspace QA Home ${stamp}`,
          description: 'Owned-listing workflow fixture',
          address: '900 Quality Avenue',
          city: 'Honolulu',
          state: 'HI',
          postalCode: '96815',
          price: 700000,
          beds: 3,
          baths: 2,
          squareFeet: 1500,
          category: 'Residential',
          homeType: 'Single Family',
          listingType: ListingType.SALE,
          status: ListingStatus.PUBLISHED,
          publishedAt: new Date(),
          agentId: citizenId,
        },
      })
    ).id;
    leadId = (
      await prisma.lead.create({
        data: {
          requesterId: advertiserId,
          agentId: citizenId,
          propertyId,
          subject: `Workspace QA inquiry ${stamp}`,
          message: 'Please arrange a review.',
          source: 'e2e',
        },
      })
    ).id;
  });

  afterAll(async () => {
    if (notificationIds.length) {
      await prisma.notification.deleteMany({
        where: { id: { in: notificationIds } },
      });
    }
    if (leadId) await prisma.lead.deleteMany({ where: { id: leadId } });
    if (propertyId)
      await prisma.property.deleteMany({ where: { id: propertyId } });
    await prisma.subscription.updateMany({
      where: { userId: citizenId },
      data: { cancelAtPeriodEnd: false },
    });
    await prisma.user.update({
      where: { id: citizenId },
      data: { currentRole: RoleSlug.KAMAINA },
    });
    await app.close();
  });

  async function login(role: RoleSlug) {
    const response = await request(server)
      .post('/api/auth/reviewer')
      .send({ role })
      .expect(201);
    return {
      Authorization: `Bearer ${json<AuthResponse>(response.text).data.token}`,
    };
  }

  it('lists owned notifications, protects ownership, and persists read states', async () => {
    const citizenNotice = await prisma.notification.create({
      data: {
        userId: citizenId,
        type: 'SYSTEM',
        title: `Workspace notice ${stamp}`,
        message: 'Notification read-state fixture',
        link: '/kamaina/notifications',
      },
    });
    const foreignNotice = await prisma.notification.create({
      data: {
        userId: advertiserId,
        type: 'SYSTEM',
        title: `Foreign notice ${stamp}`,
        message: 'Must not be visible to the citizen',
      },
    });
    notificationIds.push(citizenNotice.id, foreignNotice.id);
    const bearer = await login(RoleSlug.KAMAINA);

    const listed = await request(server)
      .get('/api/v1/leads/notifications?page=1&length=100')
      .set(bearer)
      .expect(200);
    const list = json<{
      data: {
        data: Array<{ id: string; is_read: boolean }>;
        unread_count: number;
      };
    }>(listed.text).data;
    expect(list.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: citizenNotice.id, is_read: false }),
      ]),
    );
    expect(list.data.map(({ id }) => id)).not.toContain(foreignNotice.id);

    await request(server)
      .get(`/api/v1/leads/notifications/${foreignNotice.id}`)
      .set(bearer)
      .expect(404);
    await request(server)
      .post(`/api/v1/leads/notifications/${citizenNotice.id}/read`)
      .set(bearer)
      .expect(201);
    const persistedNotice = await prisma.notification.findUniqueOrThrow({
      where: { id: citizenNotice.id },
    });
    expect(persistedNotice.readAt).toBeInstanceOf(Date);
    await request(server)
      .post('/api/v1/leads/notifications/read-all')
      .set(bearer)
      .expect(201);
  });

  it('serves and mutates the active citizen subscription lifecycle', async () => {
    const bearer = await login(RoleSlug.KAMAINA);
    const active = await request(server)
      .get('/api/v1/subscriptions/active')
      .set(bearer)
      .expect(200);
    const subscriptionId = json<{ data: { id: string; plan: { id: string } } }>(
      active.text,
    ).data.id;
    expect(subscriptionId).toBeTruthy();

    const plans = await request(server)
      .get('/api/v1/subscriptions/plans')
      .set(bearer)
      .expect(200);
    expect(json<{ data: unknown[] }>(plans.text).data.length).toBeGreaterThan(
      0,
    );
    await request(server)
      .get('/api/v1/subscriptions/list?page=1&length=10')
      .set(bearer)
      .expect(200);
    await request(server)
      .get('/api/v1/payments/list?page=1&length=10')
      .set(bearer)
      .expect(200);
    await request(server)
      .post('/api/v1/subscriptions/unsubscribe')
      .set(bearer)
      .expect(201);
    expect(
      await prisma.subscription.findUniqueOrThrow({
        where: { id: subscriptionId },
      }),
    ).toEqual(expect.objectContaining({ cancelAtPeriodEnd: true }));
  });

  it('serves the agent dashboard, owned listings, lead detail, filters, and status updates', async () => {
    const bearer = await login(RoleSlug.AGENT);
    const dashboard = await request(server)
      .get('/api/agent/v1/leads/dashboard')
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { total_leads: number } }>(dashboard.text).data.total_leads,
    ).toBeGreaterThan(0);

    const listed = await request(server)
      .get(
        `/api/agent/v1/leads/list?search=${encodeURIComponent(stamp)}&page=1&length=10`,
      )
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: Array<{ id: string }> } }>(listed.text).data.data,
    ).toEqual([expect.objectContaining({ id: leadId })]);
    await request(server)
      .get(`/api/agent/v1/leads/${leadId}/show`)
      .set(bearer)
      .expect(200);
    await request(server)
      .post(`/api/agent/v1/leads/${leadId}/update`)
      .set(bearer)
      .send({ status: LeadStatus.QUALIFIED })
      .expect(201);
    expect(
      await prisma.lead.findUniqueOrThrow({ where: { id: leadId } }),
    ).toEqual(expect.objectContaining({ status: LeadStatus.QUALIFIED }));

    const properties = await request(server)
      .get(`/api/v1/agent/${citizenId}/properties?page=1&length=30`)
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: Array<{ id: string }> } }>(properties.text).data
        .data,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: propertyId })]),
    );
  });
});
