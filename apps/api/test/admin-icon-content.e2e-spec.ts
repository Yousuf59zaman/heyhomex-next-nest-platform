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
  data: { id: string; status: number } & Record<string, unknown>;
}

interface ListResponse {
  data: {
    data: Array<{ id: string; status: number } & Record<string, unknown>>;
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin icon-content contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Icon content ${Date.now()}`;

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
    const [features, links] = await Promise.all([
      prisma.siteFeature.findMany({
        where: { name: { startsWith: stamp } },
        select: { id: true },
      }),
      prisma.socialLink.findMany({
        where: { socialTitle: { startsWith: stamp } },
        select: { id: true },
      }),
    ]);
    const ids = [...features, ...links].map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.siteFeature.deleteMany({
        where: { id: { in: features.map(({ id }) => id) } },
      });
      await prisma.socialLink.deleteMany({
        where: { id: { in: links.map(({ id }) => id) } },
      });
    }
    await app.close();
  });

  it('supports source-compatible feature CRUD, filters, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/features')
      .set(adminBearer)
      .send({
        name: `${stamp} feature`,
        description: `${stamp} description`,
        icon: 'fas fa-star',
        color: 'ABCDEF',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} feature`,
      icon: 'fas fa-star',
      color: 'abcdef',
      status: 1,
    });
    const listed = await request(server)
      .post('/api/admin/features/all')
      .set(adminBearer)
      .send({ page: 1, length: 5, search: stamp, status: 1, trashed: '' })
      .expect(201);
    const list = json<ListResponse>(listed.text);
    expect(list.data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    expect(list.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });
    await request(server)
      .put(`/api/admin/features/${item.id}`)
      .set(adminBearer)
      .send({
        name: `${stamp} feature updated`,
        description: `${stamp} updated`,
        icon: 'fas fa-bolt',
        color: '7b61ff',
        status: 0,
      })
      .expect(200);
    await request(server)
      .delete(`/api/admin/features/${item.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/features/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(201);
    expect(json<ListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .post(`/api/admin/features/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('supports source-compatible social-link CRUD and hierarchy order', async () => {
    const created = await request(server)
      .post('/api/admin/social-links')
      .set(adminBearer)
      .send({
        social_title: `${stamp} social`,
        url: 'https://example.com/heyhomex',
        hierarchy: 9,
        icon: 'fab fa-linkedin',
        display: 3,
        color: '0A66C2',
        size: '24px',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      social_title: `${stamp} social`,
      hierarchy: 9,
      display: 3,
      color: '0a66c2',
      size: '24px',
    });
    const listed = await request(server)
      .post('/api/admin/social-links/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp })
      .expect(201);
    expect(json<ListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .put(`/api/admin/social-links/${item.id}`)
      .set(adminBearer)
      .send({
        social_title: `${stamp} social updated`,
        url: 'https://example.com/heyhomex-updated',
        hierarchy: 3,
        icon: 'fab fa-linkedin-in',
        display: 1,
        color: '0a66c2',
        size: '22px',
        status: 0,
      })
      .expect(200);
    await request(server)
      .delete(`/api/admin/social-links/${item.id}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .post(`/api/admin/social-links/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid content, duplicates, and citizen access', async () => {
    await request(server)
      .post('/api/admin/features')
      .set(adminBearer)
      .send({
        name: 'Personalized Search',
        description: 'Duplicate',
        icon: 'fas fa-star',
        color: 'ffffff',
        status: 1,
      })
      .expect(409);
    await request(server)
      .post('/api/admin/social-links')
      .set(adminBearer)
      .send({
        social_title: `${stamp} invalid`,
        url: 'not-a-url',
        hierarchy: -1,
        icon: 'invalid icon',
        display: 4,
        color: 'wrong',
        size: 'large',
        status: 1,
      })
      .expect(400);
    await request(server)
      .post('/api/admin/features/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
