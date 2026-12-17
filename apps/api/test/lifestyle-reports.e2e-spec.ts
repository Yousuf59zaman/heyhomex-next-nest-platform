import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RoleSlug } from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ReportResponse {
  status: 'success';
  data: {
    property_id: string;
    fit_score: number;
    score_breakdown: Record<string, number>;
    why_fits: unknown[];
    similar_homes: unknown[];
    recommended_videos: unknown[];
    nearby_provider: { enabled: boolean; message: string };
    scoring_method: string;
  };
  meta: {
    cached: boolean;
    daily_limit: number;
    remaining: number;
    reset_at: string;
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Lifestyle report generation and limits', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let kamainaBearer: { Authorization: string };
  let citizenId: string;
  let advertiserId: string;
  let propertyIds: string[];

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

    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: RoleSlug.KAMAINA })
      .expect(201);
    kamainaBearer = {
      Authorization: `Bearer ${json<AuthResponse>(login.text).data.token}`,
    };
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
    propertyIds = (
      await prisma.property.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { createdAt: 'asc' },
        take: 4,
        select: { id: true },
      })
    ).map(({ id }) => id);
    expect(propertyIds).toHaveLength(4);
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  async function cleanup() {
    const ids = [citizenId, advertiserId].filter(Boolean);
    if (!ids.length) return;
    await prisma.$transaction([
      prisma.auditLog.deleteMany({
        where: { userId: { in: ids }, entityType: 'LifestyleReport' },
      }),
      prisma.lifestyleReport.deleteMany({ where: { userId: { in: ids } } }),
      prisma.lifestyleReportUsage.deleteMany({
        where: { userId: { in: ids } },
      }),
    ]);
  }

  it('returns a persisted explainable report and reuses it without consuming another allowance', async () => {
    const first = await request(server)
      .get(`/api/v1/lifestyle-report?property_id=${propertyIds[0]}`)
      .set(kamainaBearer)
      .expect(200);
    const report = json<ReportResponse>(first.text);
    expect(report.status).toBe('success');
    expect(report.data).toMatchObject({
      property_id: propertyIds[0],
      nearby_provider: { enabled: false },
    });
    expect(report.data.fit_score).toBeGreaterThanOrEqual(0);
    expect(report.data.fit_score).toBeLessThanOrEqual(100);
    expect(Object.keys(report.data.score_breakdown)).toEqual(
      expect.arrayContaining([
        'budget',
        'home_type',
        'location',
        'bedrooms',
        'lifestyle',
      ]),
    );
    expect(report.data.why_fits).toHaveLength(4);
    expect(report.data.similar_homes.length).toBeGreaterThan(0);
    expect(report.data.recommended_videos.length).toBeGreaterThan(0);
    expect(report.data.scoring_method).toContain('no external AI');
    expect(report.meta).toMatchObject({
      cached: false,
      daily_limit: 3,
      remaining: 2,
    });

    const cached = await request(server)
      .get(`/api/v1/lifestyle-report?property_id=${propertyIds[0]}`)
      .set(kamainaBearer)
      .expect(200);
    expect(json<ReportResponse>(cached.text).meta).toMatchObject({
      cached: true,
      remaining: 2,
    });
    expect(
      await prisma.lifestyleReportUsage.findFirstOrThrow({
        where: { userId: citizenId, role: RoleSlug.KAMAINA },
      }),
    ).toMatchObject({ reportCount: 1 });
  });

  it('enforces the configured limit for fresh properties and validates subscription access', async () => {
    for (const propertyId of propertyIds.slice(1, 3)) {
      await request(server)
        .get(`/api/v1/lifestyle-report?property_id=${propertyId}`)
        .set(kamainaBearer)
        .expect(200);
    }
    const limit = await request(server)
      .get(`/api/v1/lifestyle-report?property_id=${propertyIds[3]}`)
      .set(kamainaBearer)
      .expect(429);
    expect(limit.text).toContain("today's 3-report limit");

    const militaryLogin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: RoleSlug.MILITARY })
      .expect(201);
    await request(server)
      .get(`/api/v1/lifestyle-report?property_id=${propertyIds[0]}`)
      .set({
        Authorization: `Bearer ${json<AuthResponse>(militaryLogin.text).data.token}`,
      })
      .expect(403);
  });

  it('reuses the report contract for an authenticated advertiser', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: RoleSlug.ADVERTISER })
      .expect(201);
    const generated = await request(server)
      .get(`/api/v1/lifestyle-report?property_id=${propertyIds[0]}`)
      .set({
        Authorization: `Bearer ${json<AuthResponse>(login.text).data.token}`,
      })
      .expect(200);
    const report = json<ReportResponse>(generated.text);
    expect(report.data.property_id).toBe(propertyIds[0]);
    expect(report.data.why_fits).toHaveLength(4);

    await request(server)
      .get(`/api/v1/lifestyle-report?property_id=${propertyIds[0]}`)
      .expect(401);
  });
});
