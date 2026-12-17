import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface CategoryOption {
  id: string;
  title: string;
}

interface CmsListItem {
  id: string;
  title: string;
  slug: string;
  status: 0 | 1;
  deleted_at: string | null;
  category: CategoryOption;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin Events, News, Portfolios, and Tutorials contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const createdIds: string[] = [];
  const categoryIds = {
    events: '',
    news: '',
    portfolios: '',
    tutorials: '',
  };
  let yearId = '';
  const stamp = Date.now();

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

    const [adminLogin, citizenLogin] = await Promise.all([
      request(server).post('/api/auth/reviewer').send({ role: 'ADMIN' }),
      request(server).post('/api/auth/reviewer').send({ role: 'KAMAINA' }),
    ]);
    expect(adminLogin.status).toBe(201);
    expect(citizenLogin.status).toBe(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };

    const categoryResources = [
      ['events', 'event-categories'],
      ['news', 'news-categories'],
      ['portfolios', 'portfolio-categories'],
      ['tutorials', 'tutorial-categories'],
    ] as const;
    for (const [resource, endpoint] of categoryResources) {
      const response = await request(server)
        .get(`/api/admin/${endpoint}`)
        .set(adminBearer)
        .expect(200);
      const options = json<{ data: CategoryOption[] }>(response.text).data;
      expect(options.length).toBeGreaterThan(0);
      categoryIds[resource] = options[0].id;
    }

    const years = await request(server)
      .post('/api/admin/years/all')
      .set(adminBearer)
      .send({ paginate: false, page: 1, length: 100, status: 1 })
      .expect(201);
    yearId = json<{ data: { data: Array<{ id: string }> } }>(years.text).data
      .data[0].id;
  });

  afterAll(async () => {
    if (createdIds.length) {
      await prisma.auditLog.deleteMany({
        where: {
          entityType: {
            in: [
              'CmsContent:events',
              'CmsContent:news',
              'CmsContent:portfolios',
              'CmsContent:tutorials',
            ],
          },
          entityId: { in: createdIds },
        },
      });
      await prisma.cmsEventDetail.deleteMany({
        where: { contentId: { in: createdIds } },
      });
      await prisma.cmsContent.deleteMany({
        where: { id: { in: createdIds } },
      });
    }
    await app.close();
  });

  it('enforces CMS roles and resource-specific validation', async () => {
    await request(server)
      .post('/api/admin/events/all')
      .set(citizenBearer)
      .send({ page: 1, length: 10 })
      .expect(403);

    const eventBase = {
      title: `Invalid workshop ${stamp}`,
      slug: `invalid-workshop-${stamp}`,
      category_id: categoryIds.events,
      description: 'Required event summary.',
      status: 1,
    };
    await request(server)
      .post('/api/admin/events')
      .set(adminBearer)
      .send(eventBase)
      .expect(400);
    await request(server)
      .post('/api/admin/events')
      .set(adminBearer)
      .send({
        ...eventBase,
        details: [
          {
            year_id: yearId,
            venue: 'Kailua Community Hall',
            start_date: '2026-10-02T18:00:00.000Z',
            end_date: '2026-10-02T17:00:00.000Z',
            status: 1,
          },
        ],
      })
      .expect(400);
    await request(server)
      .post('/api/admin/events')
      .set(adminBearer)
      .send({
        ...eventBase,
        category_id: categoryIds.news,
        details: [
          {
            year_id: yearId,
            venue: 'Kailua Community Hall',
            start_date: '2026-10-02T17:00:00.000Z',
            end_date: '2026-10-02T18:00:00.000Z',
            status: 1,
          },
        ],
      })
      .expect(400);

    await request(server)
      .post('/api/admin/news')
      .set(adminBearer)
      .send({
        title: `External news ${stamp}`,
        slug: `external-news-${stamp}`,
        cat_id: categoryIds.news,
        news_dtl: 'External briefing.',
        is_external: 1,
      })
      .expect(400);

    await request(server)
      .post('/api/admin/portfolios')
      .set(adminBearer)
      .send({
        title: `Incomplete portfolio ${stamp}`,
        slug: `incomplete-portfolio-${stamp}`,
        cat_id: categoryIds.portfolios,
        description: 'Missing the remaining required fields.',
      })
      .expect(400);
  });

  it('runs the complete event create, list, update, trash, and restore lifecycle', async () => {
    const created = await request(server)
      .post('/api/admin/events')
      .set(adminBearer)
      .send({
        title: `Browser homebuyer workshop ${stamp}`,
        slug: `browser-homebuyer-workshop-${stamp}`,
        category_id: categoryIds.events,
        photo: '/images/home/background.png',
        description: 'A complete event workflow fixture.',
        status: 1,
        details: [
          {
            year_id: yearId,
            venue: 'Kapolei Community Center',
            start_date: '2026-10-10T18:00:00.000Z',
            end_date: '2026-10-10T20:00:00.000Z',
            status: 1,
          },
        ],
      })
      .expect(201);
    const event = json<{
      data: CmsListItem & {
        description: string;
        details: Array<{
          venue: string;
          year: { year: string };
        }>;
      };
    }>(created.text).data;
    createdIds.push(event.id);
    expect(event.description).toBe('A complete event workflow fixture.');
    expect(event.details[0].venue).toBe('Kapolei Community Center');
    expect(event.details[0].year.year).toBeTruthy();

    const listed = await request(server)
      .post('/api/admin/events/all')
      .set(adminBearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: `${stamp}`,
        status: 1,
      })
      .expect(201);
    const listPayload = json<{
      data: {
        data: CmsListItem[];
        meta: { total: number; per_page: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(listed.text).data;
    expect(listPayload.data.map(({ id }) => id)).toContain(event.id);
    expect(listPayload.meta.per_page).toBe(10);
    expect(listPayload.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });

    const updated = await request(server)
      .put(`/api/admin/events/${event.id}`)
      .set(adminBearer)
      .send({
        title: `Updated homebuyer workshop ${stamp}`,
        slug: `browser-homebuyer-workshop-${stamp}`,
        category_id: categoryIds.events,
        description: 'Updated event workflow fixture.',
        status: 0,
        details: [
          {
            year_id: yearId,
            venue: 'Updated Honolulu Venue',
            start_date: '2026-10-11T18:00:00.000Z',
            end_date: '2026-10-11T21:00:00.000Z',
            status: 0,
          },
        ],
      })
      .expect(200);
    const updatedEvent = json<{
      data: CmsListItem & { details: Array<{ venue: string }> };
    }>(updated.text).data;
    expect(updatedEvent.status).toBe(0);
    expect(updatedEvent.details).toHaveLength(1);
    expect(updatedEvent.details[0].venue).toBe('Updated Honolulu Venue');

    await request(server)
      .delete(`/api/admin/events/${event.id}`)
      .set(adminBearer)
      .expect(200);
    const trash = await request(server)
      .post('/api/admin/events/all')
      .set(adminBearer)
      .send({
        page: 1,
        length: 10,
        search: `${stamp}`,
        trashed: 'only',
      })
      .expect(201);
    expect(
      json<{ data: { data: CmsListItem[] } }>(trash.text).data.data.map(
        ({ id }) => id,
      ),
    ).toContain(event.id);

    const restored = await request(server)
      .post(`/api/admin/events/restore/${event.id}`)
      .set(adminBearer)
      .expect(201);
    expect(
      json<{ data: CmsListItem }>(restored.text).data.deleted_at,
    ).toBeNull();
  });

  it('persists news publishing, external-link, headline, and SEO fields', async () => {
    const created = await request(server)
      .post('/api/admin/news')
      .set(adminBearer)
      .send({
        title: `Buyer market brief ${stamp}`,
        slug: `buyer-market-brief-${stamp}`,
        cat_id: categoryIds.news,
        photo: '/images/home/background.png',
        thumbnail_image: '/images/logo.png',
        news_dtl: 'A complete news body saved through the source route.',
        status: 1,
        is_external: 1,
        external_url: 'https://example.com/market-brief',
        on_headline: 1,
        is_seo: 1,
        description: 'SEO description for the market brief.',
        og_title: 'Buyer Market Brief',
        twitter_card: 'summary_large_image',
        keywords: 'Hawaii, buyers, market',
        canonical: 'https://example.com/news/market-brief',
      })
      .expect(201);
    const news = json<{
      data: CmsListItem & {
        news_dtl: string;
        is_external: number;
        external_url: string;
        on_headline: number;
        is_seo: number;
        description: string;
        og_title: string;
        twitter_card: string;
      };
    }>(created.text).data;
    createdIds.push(news.id);
    expect(news.news_dtl).toContain('complete news body');
    expect(news.is_external).toBe(1);
    expect(news.external_url).toBe('https://example.com/market-brief');
    expect(news.on_headline).toBe(1);
    expect(news.is_seo).toBe(1);
    expect(news.description).toContain('SEO description');
    expect(news.og_title).toBe('Buyer Market Brief');
    expect(news.twitter_card).toBe('summary_large_image');
  });

  it('creates source-shaped portfolio and tutorial records', async () => {
    const portfolioResponse = await request(server)
      .post('/api/admin/portfolios')
      .set(adminBearer)
      .send({
        title: `Relocation story ${stamp}`,
        slug: `relocation-story-${stamp}`,
        cat_id: categoryIds.portfolios,
        photo: '/images/home/background.png',
        description: 'A reviewer portfolio story.',
        client_name: 'Island Family',
        project_url: 'https://example.com/relocation-story',
        completion_date: '2026-07-15',
        technologies: 'Property comparison, maps, relocation planning',
        status: 1,
      })
      .expect(201);
    const portfolio = json<{
      data: CmsListItem & {
        client_name: string;
        project_url: string;
        technologies: string;
      };
    }>(portfolioResponse.text).data;
    createdIds.push(portfolio.id);
    expect(portfolio.client_name).toBe('Island Family');
    expect(portfolio.project_url).toBe('https://example.com/relocation-story');
    expect(portfolio.technologies).toContain('maps');

    const tutorialResponse = await request(server)
      .post('/api/admin/tutorials')
      .set(adminBearer)
      .send({
        title: `Escrow walkthrough ${stamp}`,
        slug: `escrow-walkthrough-${stamp}`,
        cat_id: categoryIds.tutorials,
        cover_photo: 'data:application/pdf;base64,JVBERi0xLjQ=',
        embed_code: '/video/HomePageVideo.mp4',
        status: 1,
      })
      .expect(201);
    const tutorial = json<{
      data: CmsListItem & { cover_photo: string; embed_code: string };
    }>(tutorialResponse.text).data;
    createdIds.push(tutorial.id);
    expect(tutorial.cover_photo.startsWith('data:application/pdf')).toBe(true);
    expect(tutorial.embed_code).toBe('/video/HomePageVideo.mp4');

    for (const resource of ['portfolios', 'tutorials'] as const) {
      const listed = await request(server)
        .post(`/api/admin/${resource}/all`)
        .set(adminBearer)
        .send({ page: 1, length: 10, search: `${stamp}` })
        .expect(201);
      const items = json<{ data: { data: CmsListItem[] } }>(listed.text).data
        .data;
      expect(items).toHaveLength(1);
      expect(items[0].category.title).toBeTruthy();
    }
  });
});
