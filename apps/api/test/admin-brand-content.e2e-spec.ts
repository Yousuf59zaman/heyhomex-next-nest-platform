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

describe('Admin brand-content contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Brand content ${Date.now()}`;
  const slugStamp = `brand-content-${Date.now()}`;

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
    const [brands, partners, notes] = await Promise.all([
      prisma.trustedBrand.findMany({
        where: { title: { startsWith: stamp } },
        select: { id: true },
      }),
      prisma.partner.findMany({
        where: { name: { startsWith: stamp } },
        select: { id: true },
      }),
      prisma.releaseNote.findMany({
        where: { title: { startsWith: stamp } },
        select: { id: true },
      }),
    ]);
    const ids = [...brands, ...partners, ...notes].map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.trustedBrand.deleteMany({
        where: { id: { in: brands.map(({ id }) => id) } },
      });
      await prisma.partner.deleteMany({
        where: { id: { in: partners.map(({ id }) => id) } },
      });
      await prisma.releaseNote.deleteMany({
        where: { id: { in: notes.map(({ id }) => id) } },
      });
    }
    await app.close();
  });

  it('supports trusted-brand media CRUD, search, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/trusted-brands')
      .set(adminBearer)
      .send({
        title: `${stamp} trust`,
        slug: `${slugStamp}-trust`,
        photo: '/images/logo.png',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      title: `${stamp} trust`,
      slug: `${slugStamp}-trust`,
      photo: '/images/logo.png',
      status: 1,
    });
    const listed = await request(server)
      .post('/api/admin/trusted-brands/all')
      .set(adminBearer)
      .send({ page: 1, length: 5, search: stamp, status: 1 })
      .expect(201);
    expect(json<ListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    const updated = await request(server)
      .put(`/api/admin/trusted-brands/${item.id}`)
      .set(adminBearer)
      .send({
        title: `${stamp} trust updated`,
        slug: `${slugStamp}-trust-updated`,
        status: 0,
      })
      .expect(200);
    expect(json<ItemResponse>(updated.text).data.photo).toBe(
      '/images/logo.png',
    );
    await request(server)
      .delete(`/api/admin/trusted-brands/${item.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/trusted-brands/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(201);
    expect(json<ListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .post(`/api/admin/trusted-brands/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('supports source-compatible partner CRUD and status filtering', async () => {
    const created = await request(server)
      .post('/api/admin/partners')
      .set(adminBearer)
      .send({
        name: `${stamp} partner`,
        short_desc: 'Reviewer-safe fictional partner description.',
        logo: 'data:image/png;base64,iVBORw0KGgo=',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} partner`,
      short_desc: 'Reviewer-safe fictional partner description.',
      status: 1,
    });
    await request(server)
      .put(`/api/admin/partners/${item.id}`)
      .set(adminBearer)
      .send({
        name: `${stamp} partner updated`,
        short_desc: 'Updated partner description.',
        status: 0,
      })
      .expect(200);
    const listed = await request(server)
      .post('/api/admin/partners/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, status: 0 })
      .expect(201);
    expect(json<ListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .delete(`/api/admin/partners/${item.id}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .post(`/api/admin/partners/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('supports release-note version content CRUD, filters, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/release-notes')
      .set(adminBearer)
      .send({
        title: `${stamp} release`,
        version_name: 'v9.1.0-test',
        slug: `${slugStamp}-release`,
        details: 'Added a tested source-compatible release workflow.',
        status: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      version_name: 'v9.1.0-test',
      slug: `${slugStamp}-release`,
      status: 1,
    });
    await request(server)
      .put(`/api/admin/release-notes/${item.id}`)
      .set(adminBearer)
      .send({
        title: `${stamp} release updated`,
        version_name: 'v9.1.1-test',
        slug: `${slugStamp}-release-updated`,
        details: 'Updated details are persisted and searchable.',
        status: 0,
      })
      .expect(200);
    const listed = await request(server)
      .post('/api/admin/release-notes/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: 'v9.1.1-test', status: 0 })
      .expect(201);
    expect(json<ListResponse>(listed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .delete(`/api/admin/release-notes/${item.id}`)
      .set(adminBearer)
      .expect(200);
    await request(server)
      .post(`/api/admin/release-notes/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid media, duplicate slugs, and citizen access', async () => {
    await request(server)
      .post('/api/admin/trusted-brands')
      .set(adminBearer)
      .send({
        title: `${stamp} invalid media`,
        slug: `${slugStamp}-invalid-media`,
        photo: 'javascript:alert(1)',
        status: 1,
      })
      .expect(400);
    await request(server)
      .post('/api/admin/release-notes')
      .set(adminBearer)
      .send({
        title: `${stamp} duplicate`,
        version_name: 'v1.0.0-copy',
        slug: 'reviewer-release-1-0-0',
        details: 'Duplicate slug attempt.',
        status: 1,
      })
      .expect(409);
    await request(server)
      .post('/api/admin/partners/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
