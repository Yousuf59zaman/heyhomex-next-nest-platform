import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface MetaItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  og_image: string;
  twitter_image: string;
  status: 0 | 1;
}

interface ItemResponse {
  data: MetaItem;
}

interface ListResponse {
  data: {
    data: MetaItem[];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin SEO-meta contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `SEO meta ${Date.now()}`;
  const slugStamp = `seo-meta-${Date.now()}`;

  const payload = (overrides: Record<string, unknown> = {}) => ({
    title: `${stamp} page`,
    description: 'Reviewer-safe search description.',
    og_title: `${stamp} Open Graph title`,
    og_description: 'Open Graph description for social previews.',
    og_image: '/images/logo.png',
    og_image_alt: 'HeyHomex reviewer preview',
    og_url: 'https://example.com/reviewer-page',
    og_type: 'website',
    og_locale: 'en_US',
    twitter_card: 'summary_large_image',
    twitter_title: `${stamp} Twitter title`,
    twitter_site: '@heyhomex',
    twitter_description: 'Twitter card description for reviewer QA.',
    twitter_image: '/images/logo.png',
    twitter_image_alt: 'HeyHomex Twitter reviewer preview',
    twitter_creator: '@heyhomex',
    keywords: 'homes, neighborhoods, reviewer',
    robots: 'index, follow',
    author: 'HeyHomex',
    publisher: 'HeyHomex',
    canonical: 'https://example.com/reviewer-page',
    slug: slugStamp,
    status: 1,
    ...overrides,
  });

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
    const items = await prisma.seoMeta.findMany({
      where: { title: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.seoMeta.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  it('persists full meta content through search, update, trash, and restore', async () => {
    const created = await request(server)
      .post('/api/admin/metas')
      .set(adminBearer)
      .send(payload())
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      title: `${stamp} page`,
      slug: slugStamp,
      og_image: '/images/logo.png',
      twitter_image: '/images/logo.png',
      status: 1,
    });

    const searched = await request(server)
      .post('/api/admin/metas/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: 'neighborhoods', status: 1 })
      .expect(201);
    expect(json<ListResponse>(searched.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );

    const updated = await request(server)
      .put(`/api/admin/metas/${item.id}`)
      .set(adminBearer)
      .send(
        payload({
          title: `${stamp} page updated`,
          description: 'Updated source-compatible meta description.',
          slug: `${slugStamp}-updated`,
          status: 0,
          og_image: undefined,
          twitter_image: undefined,
        }),
      )
      .expect(200);
    expect(json<ItemResponse>(updated.text).data).toMatchObject({
      title: `${stamp} page updated`,
      slug: `${slugStamp}-updated`,
      description: 'Updated source-compatible meta description.',
      og_image: '/images/logo.png',
      twitter_image: '/images/logo.png',
      status: 0,
    });

    await request(server)
      .delete(`/api/admin/metas/${item.id}`)
      .set(adminBearer)
      .expect(200);
    const trashed = await request(server)
      .post('/api/admin/metas/all')
      .set(adminBearer)
      .send({ page: 1, length: 10, search: stamp, trashed: 'only' })
      .expect(201);
    expect(json<ListResponse>(trashed.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
    await request(server)
      .post(`/api/admin/metas/restore/${item.id}`)
      .set(adminBearer)
      .expect(201);
  });

  it('rejects invalid URL/media/slug combinations and citizen access', async () => {
    await request(server)
      .post('/api/admin/metas')
      .set(adminBearer)
      .send(payload({ slug: `${slugStamp}-bad-url`, canonical: 'not-a-url' }))
      .expect(400);
    await request(server)
      .post('/api/admin/metas')
      .set(adminBearer)
      .send(
        payload({
          slug: `${slugStamp}-bad-media`,
          og_image: 'javascript:alert(1)',
        }),
      )
      .expect(400);
    await request(server)
      .post('/api/admin/metas')
      .set(adminBearer)
      .send(payload({ title: `${stamp} duplicate`, slug: 'home' }))
      .expect(409);
    await request(server)
      .post('/api/admin/metas/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);
  });
});
