import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ItemResponse {
  data: { id: string; name: string; slug: string; status: number };
}

interface PlacementListResponse {
  status: string;
  data: {
    data: Array<{ id: string; name: string; slug: string; status: number }>;
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

interface SettingsResponse {
  status: string;
  data: {
    data: { cpc_value: number; cpm_value: number };
    permissions: { edit: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin ad-administration contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let originalRates = { cpc: 0.75, cpm: 8 };
  const startedAt = new Date();
  const stamp = `Ad placement ${Date.now()}`;
  const slugStamp = `ad-placement-${Date.now()}`;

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
    const setting = await prisma.adSetting.findUnique({
      where: { id: 'global' },
    });
    if (setting) {
      originalRates = {
        cpc: Number(setting.cpcValue),
        cpm: Number(setting.cpmValue),
      };
    }
    const admin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    const citizen = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(admin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizen.text).data.token}`,
    };
  });

  afterAll(async () => {
    await prisma.adSetting.upsert({
      where: { id: 'global' },
      update: {
        cpcValue: originalRates.cpc,
        cpmValue: originalRates.cpm,
      },
      create: {
        id: 'global',
        cpcValue: originalRates.cpc,
        cpmValue: originalRates.cpm,
      },
    });
    const items = await prisma.adPlacement.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        createdAt: { gte: startedAt },
        OR: [{ entityId: { in: ids } }, { entityId: 'global' }],
      },
      select: { id: true },
    });
    if (auditLogs.length) {
      await prisma.auditLog.deleteMany({
        where: { id: { in: auditLogs.map(({ id }) => id) } },
      });
    }
    if (ids.length) {
      await prisma.adPlacement.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  it('supports source-compatible ad-placement CRUD, search, and deletion', async () => {
    const created = await request(server)
      .post('/api/admin/ads-places/store')
      .set(adminBearer)
      .send({ name: `${stamp} top`, slug: `${slugStamp}-top`, status: 1 })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} top`,
      slug: `${slugStamp}-top`,
      status: 1,
    });
    const stored = await prisma.adPlacement.findUnique({
      where: { id: item.id },
    });
    expect(stored).toMatchObject({ width: 1200, height: 320 });

    await request(server)
      .post(`/api/admin/ads-places/${item.id}/update`)
      .set(adminBearer)
      .send({
        name: `${stamp} updated`,
        slug: `${slugStamp}-updated`,
        status: 0,
        _method: 'PATCH',
      })
      .expect(201);
    const listed = await request(server)
      .get('/api/admin/ads-places/list')
      .query({ page: 1, length: 5, search: `${slugStamp}-updated` })
      .set(adminBearer)
      .expect(200);
    const listBody = json<PlacementListResponse>(listed.text);
    expect(listBody.status).toBe('success');
    expect(listBody.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });
    expect(listBody.data.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: item.id, status: 0 }),
      ]),
    );

    await request(server)
      .post(`/api/admin/ads-places/${item.id}/delete`)
      .set(adminBearer)
      .send({ _method: 'DELETE' })
      .expect(201);
    const deleted = await prisma.adPlacement.findUnique({
      where: { id: item.id },
    });
    expect(deleted?.active).toBe(false);
    expect(deleted?.deletedAt).toBeInstanceOf(Date);
    const hidden = await request(server)
      .get('/api/admin/ads-places/list')
      .query({ page: 1, length: 10, search: slugStamp })
      .set(adminBearer)
      .expect(200);
    expect(json<PlacementListResponse>(hidden.text).data.data).toHaveLength(0);
  });

  it('persists CPC/CPM settings and applies them to ad calculations', async () => {
    const initial = await request(server)
      .get('/api/admin/ads-settings')
      .set(adminBearer)
      .expect(200);
    expect(json<SettingsResponse>(initial.text).data.permissions.edit).toBe(
      true,
    );
    await request(server)
      .post('/api/admin/ads-settings')
      .set(adminBearer)
      .send({ cpc_value: 1.25, cpm_value: 12.5 })
      .expect(201);
    const persisted = await request(server)
      .get('/api/admin/ads-settings')
      .set(adminBearer)
      .expect(200);
    expect(json<SettingsResponse>(persisted.text).data.data).toEqual({
      cpc_value: 1.25,
      cpm_value: 12.5,
    });

    const advertisements = await request(server)
      .get('/api/admin/advertisements/list')
      .set(adminBearer)
      .expect(200);
    const first = json<{
      data: { data: Array<{ cpc: number; cpm: number }> };
    }>(advertisements.text).data.data[0];
    expect(first).toMatchObject({ cpc: 1.25, cpm: 12.5 });
  });

  it('rejects invalid, duplicate, and unauthorized requests', async () => {
    await request(server)
      .post('/api/admin/ads-places/store')
      .set(adminBearer)
      .send({ name: `${stamp} invalid`, slug: 'Invalid Slug', status: 1 })
      .expect(400);
    await request(server)
      .post('/api/admin/ads-places/store')
      .set(adminBearer)
      .send({
        name: `${stamp} duplicate`,
        slug: 'citizen-dashboard-feature',
        status: 1,
      })
      .expect(409);
    await request(server)
      .post('/api/admin/ads-settings')
      .set(adminBearer)
      .send({ cpc_value: -1, cpm_value: 8 })
      .expect(400);
    await request(server)
      .get('/api/admin/ads-places/list')
      .set(citizenBearer)
      .expect(403);
    await request(server)
      .get('/api/admin/ads-settings')
      .set(citizenBearer)
      .expect(403);
  });
});
