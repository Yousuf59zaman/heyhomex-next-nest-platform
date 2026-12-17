import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface CmsItemResponse {
  data: { id: string; status: number } & Record<string, string | number>;
}

interface CmsListResponse {
  data: {
    data: Array<{ id: string; status: number } & Record<string, unknown>>;
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin simple CMS contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `e${Date.now()}`;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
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

    const adminLogin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };

    const citizenLogin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };
  });

  afterAll(async () => {
    const items = await prisma.cmsOption.findMany({
      where: { value: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.cmsOption.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  const sourceContracts = [
    { resource: 'genders', field: 'gender_name', professionRoutes: false },
    { resource: 'tags', field: 'tag_title', professionRoutes: false },
    { resource: 'years', field: 'year', professionRoutes: false },
    { resource: 'professions', field: 'name', professionRoutes: true },
  ] as const;

  it.each(sourceContracts)(
    'supports persisted source-compatible CRUD, filters, trash, and restore for $resource',
    async ({ resource, field, professionRoutes }) => {
      const original =
        resource === 'years' ? `${stamp}-y` : `${stamp}-${resource}`;
      const updated =
        resource === 'years' ? `${stamp}-y2` : `${original}-updated`;
      const createPath = professionRoutes
        ? `/api/admin/${resource}/store`
        : `/api/admin/${resource}`;
      const created = await request(server)
        .post(createPath)
        .set(adminBearer)
        .send({ [field]: original, status: 1 })
        .expect(201);
      const createdBody = json<CmsItemResponse>(created.text);
      const id = createdBody.data.id;
      expect(createdBody.data).toMatchObject({ [field]: original, status: 1 });

      const activeList = professionRoutes
        ? await request(server)
            .get(
              `/api/admin/${resource}/list?paginate=true&page=1&length=5&status=1&search=${encodeURIComponent(original)}`,
            )
            .set(adminBearer)
            .expect(200)
        : await request(server)
            .post(`/api/admin/${resource}/all`)
            .set(adminBearer)
            .send({
              paginate: true,
              page: 1,
              length: 5,
              status: 1,
              search: original,
              trashed: '',
            })
            .expect(201);
      const activeBody = json<CmsListResponse>(activeList.text);
      expect(activeBody.data.data).toEqual(
        expect.arrayContaining([expect.objectContaining({ id })]),
      );
      expect(activeBody.data.meta).toMatchObject({
        current_page: 1,
        per_page: 5,
      });
      expect(activeBody.data.permissions).toEqual({
        add: true,
        edit: true,
        delete: true,
      });

      const updatePath = professionRoutes
        ? `/api/admin/${resource}/${id}/update`
        : `/api/admin/${resource}/${id}`;
      const updateRequest = professionRoutes
        ? request(server)
            .post(updatePath)
            .send({
              [field]: updated,
              status: 0,
              _method: 'PATCH',
            })
        : request(server)
            .put(updatePath)
            .send({ [field]: updated, status: 0 });
      const updatedResponse = await updateRequest
        .set(adminBearer)
        .expect(professionRoutes ? 201 : 200);
      expect(json<CmsItemResponse>(updatedResponse.text).data).toMatchObject({
        id,
        [field]: updated,
        status: 0,
      });

      const deletePath = professionRoutes
        ? `/api/admin/${resource}/${id}/delete`
        : `/api/admin/${resource}/${id}`;
      await request(server).delete(deletePath).set(adminBearer).expect(200);

      const trashedList = professionRoutes
        ? await request(server)
            .get(
              `/api/admin/${resource}/list?paginate=true&page=1&length=10&trashed=only&search=${encodeURIComponent(updated)}`,
            )
            .set(adminBearer)
            .expect(200)
        : await request(server)
            .post(`/api/admin/${resource}/all`)
            .set(adminBearer)
            .send({
              paginate: true,
              page: 1,
              length: 10,
              search: updated,
              trashed: 'only',
            })
            .expect(201);
      expect(json<CmsListResponse>(trashedList.text).data.data).toEqual(
        expect.arrayContaining([expect.objectContaining({ id, status: 0 })]),
      );

      const restored = await request(server)
        .post(`/api/admin/${resource}/restore/${id}`)
        .set(adminBearer)
        .expect(201);
      expect(json<CmsItemResponse>(restored.text).data).toMatchObject({
        id,
        [field]: updated,
        status: 0,
      });
    },
  );

  it('rejects wrong resource fields, unknown resources, and non-admin access', async () => {
    await request(server)
      .post('/api/admin/genders')
      .set(adminBearer)
      .send({ tag_title: `${stamp}-wrong-field`, status: 1 })
      .expect(400);
    await request(server)
      .post('/api/admin/not-a-source-resource/all')
      .set(adminBearer)
      .send({ page: 1, length: 10 })
      .expect(404);
    await request(server)
      .post('/api/admin/tags/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
