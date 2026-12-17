import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface CategoryResponse {
  data: {
    id: string;
    title: string;
    slug: string;
    description?: string;
    parent_id?: string | null;
    parent?: { id: string; title: string } | null;
    category?: { id: string; title: string } | null;
    status: number;
  };
}

interface CategoryListResponse {
  data: {
    data: CategoryResponse['data'][];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin CMS category contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  const stamp = `c${Date.now()}`;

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

    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(login.text).data.token}`,
    };
  });

  afterAll(async () => {
    const items = await prisma.cmsCategory.findMany({
      where: { slug: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.cmsCategory.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  const categoryContracts = [
    {
      resource: 'event-categories',
      parentKey: 'parent',
      hasParent: true,
      hasDescription: false,
    },
    {
      resource: 'news-categories',
      parentKey: 'category',
      hasParent: true,
      hasDescription: false,
    },
    {
      resource: 'portfolio-categories',
      parentKey: null,
      hasParent: false,
      hasDescription: true,
    },
    {
      resource: 'tutorial-categories',
      parentKey: 'category',
      hasParent: true,
      hasDescription: false,
    },
  ] as const;

  it.each(categoryContracts)(
    'supports persisted hierarchy, source fields, filters, trash, and restore for $resource',
    async ({ resource, parentKey, hasParent, hasDescription }) => {
      const rootSlug = `${stamp}-${resource}-root`;
      const root = await request(server)
        .post(`/api/admin/${resource}`)
        .set(adminBearer)
        .send({
          title: `${stamp} ${resource} root`,
          slug: rootSlug,
          ...(hasDescription
            ? { description: 'Reviewer portfolio category description.' }
            : {}),
          ...(hasParent ? { parent_id: null } : {}),
          status: 1,
        })
        .expect(201);
      const rootBody = json<CategoryResponse>(root.text).data;

      const childSlug = `${stamp}-${resource}-child`;
      const child = hasParent
        ? await request(server)
            .post(`/api/admin/${resource}`)
            .set(adminBearer)
            .send({
              title: `${stamp} ${resource} child`,
              slug: childSlug,
              parent_id: rootBody.id,
              status: 1,
            })
            .expect(201)
        : root;
      const childBody = json<CategoryResponse>(child.text).data;
      if (hasParent && parentKey) {
        expect(childBody).toMatchObject({
          parent_id: rootBody.id,
          [parentKey]: { id: rootBody.id },
        });
      } else {
        expect(childBody.description).toBe(
          'Reviewer portfolio category description.',
        );
      }

      const list = await request(server)
        .post(`/api/admin/${resource}/all`)
        .set(adminBearer)
        .send({
          paginate: true,
          page: 1,
          length: 5,
          status: 1,
          search: hasParent ? childSlug : rootSlug,
          trashed: '',
        })
        .expect(201);
      const listBody = json<CategoryListResponse>(list.text);
      expect(listBody.data.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: childBody.id, status: 1 }),
        ]),
      );
      expect(listBody.data.meta).toMatchObject({
        current_page: 1,
        per_page: 5,
      });
      expect(listBody.data.permissions).toEqual({
        add: true,
        edit: true,
        delete: true,
      });

      const updatedSlug = `${stamp}-${resource}-updated`;
      const updated = await request(server)
        .put(`/api/admin/${resource}/${childBody.id}`)
        .set(adminBearer)
        .send({
          title: `${stamp} ${resource} updated`,
          slug: updatedSlug,
          ...(hasDescription
            ? { description: 'Updated reviewer portfolio description.' }
            : {}),
          ...(hasParent ? { parent_id: rootBody.id } : {}),
          status: 0,
        })
        .expect(200);
      expect(json<CategoryResponse>(updated.text).data).toMatchObject({
        id: childBody.id,
        slug: updatedSlug,
        status: 0,
      });

      if (hasParent) {
        await request(server)
          .put(`/api/admin/${resource}/${rootBody.id}`)
          .set(adminBearer)
          .send({
            title: rootBody.title,
            slug: rootBody.slug,
            parent_id: childBody.id,
            status: 1,
          })
          .expect(400);
      }

      await request(server)
        .delete(`/api/admin/${resource}/${childBody.id}`)
        .set(adminBearer)
        .expect(200);

      const trashed = await request(server)
        .post(`/api/admin/${resource}/all`)
        .set(adminBearer)
        .send({
          paginate: true,
          page: 1,
          length: 10,
          search: updatedSlug,
          trashed: 'only',
        })
        .expect(201);
      expect(json<CategoryListResponse>(trashed.text).data.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: childBody.id, status: 0 }),
        ]),
      );

      await request(server)
        .post(`/api/admin/${resource}/restore/${childBody.id}`)
        .set(adminBearer)
        .expect(201);
    },
  );

  it('rejects missing portfolio descriptions and cross-resource parents', async () => {
    await request(server)
      .post('/api/admin/portfolio-categories')
      .set(adminBearer)
      .send({
        title: `${stamp} invalid portfolio`,
        slug: `${stamp}-invalid-portfolio`,
        status: 1,
      })
      .expect(400);

    const eventParent = await prisma.cmsCategory.findFirstOrThrow({
      where: { slug: `${stamp}-event-categories-root` },
    });
    await request(server)
      .post('/api/admin/news-categories')
      .set(adminBearer)
      .send({
        title: `${stamp} cross resource`,
        slug: `${stamp}-cross-resource`,
        parent_id: eventParent.id,
        status: 1,
      })
      .expect(404);
  });
});
