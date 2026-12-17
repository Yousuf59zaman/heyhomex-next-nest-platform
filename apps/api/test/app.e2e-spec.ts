import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: {
    token: string;
    current_user_type?: { slug: string };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('HeyHomex API', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  const cleanup = {
    languages: [] as string[],
    packages: [] as string[],
    plans: [] as string[],
    gateways: [] as string[],
    leads: [] as string[],
    notifications: [] as string[],
  };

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
  });

  afterAll(async () => {
    if (cleanup.notifications.length) {
      await prisma.notification.deleteMany({
        where: { id: { in: cleanup.notifications } },
      });
    }
    if (cleanup.leads.length) {
      await prisma.lead.deleteMany({ where: { id: { in: cleanup.leads } } });
    }
    const entityIds = [
      ...cleanup.languages,
      ...cleanup.packages,
      ...cleanup.plans,
      ...cleanup.gateways,
    ];
    if (entityIds.length) {
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: entityIds } },
      });
    }
    if (cleanup.plans.length) {
      await prisma.plan.deleteMany({ where: { id: { in: cleanup.plans } } });
    }
    if (cleanup.gateways.length) {
      await prisma.paymentGateway.deleteMany({
        where: { id: { in: cleanup.gateways } },
      });
    }
    if (cleanup.packages.length) {
      await prisma.subscriptionPlan.deleteMany({
        where: { id: { in: cleanup.packages } },
      });
    }
    if (cleanup.languages.length) {
      await prisma.language.deleteMany({
        where: { id: { in: cleanup.languages } },
      });
    }
    await app.close();
  });

  it('serves health and backend-owned property pagination', async () => {
    const health = await request(server).get('/api/health').expect(200);
    const healthBody = json<{
      status: boolean;
      data: { database: string };
    }>(health.text);
    expect(healthBody.status).toBe(true);
    expect(healthBody.data.database).toBe('connected');

    const properties = await request(server)
      .get('/api/v1/property?page=1&length=2&search=Home')
      .expect(200);
    const propertiesBody = json<{
      data: { data: unknown[]; meta: { per_page: number; total: number } };
    }>(properties.text);
    expect(propertiesBody.data.data.length).toBeLessThanOrEqual(2);
    expect(propertiesBody.data.meta.per_page).toBe(2);
    expect(propertiesBody.data.meta.total).toBeGreaterThan(0);
  });

  it('enforces current-role sessions and role-protected writes', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    const citizenToken = json<AuthResponse>(login.text).data.token;

    await request(server)
      .post('/api/v1/property')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({})
      .expect(403);

    const switched = await request(server)
      .post('/api/auth/switch-role')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ role: 'AGENT' })
      .expect(201);

    await request(server)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(401);

    const agentMe = await request(server)
      .get('/api/auth/me')
      .set(
        'Authorization',
        `Bearer ${json<AuthResponse>(switched.text).data.token}`,
      )
      .expect(200);
    expect(json<AuthResponse>(agentMe.text).data.current_user_type?.slug).toBe(
      'agent',
    );

    await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
  });

  it('serves filtered agent profiles and persists a citizen inquiry', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    const citizenToken = json<AuthResponse>(login.text).data.token;
    const bearer = { Authorization: `Bearer ${citizenToken}` };

    const directory = await request(server)
      .get(
        '/api/v1/user-types/5/users?page=1&length=6&is_register=0&search=Leilani',
      )
      .set(bearer)
      .expect(200);
    const directoryBody = json<{
      data: {
        data: {
          id: string;
          name: string;
          is_register: number;
          subscription_status: boolean;
        }[];
        meta: { total: number };
      };
    }>(directory.text);
    expect(directoryBody.data.meta.total).toBe(1);
    expect(directoryBody.data.data[0]).toMatchObject({
      name: 'Leilani Park',
      is_register: 0,
      subscription_status: false,
    });
    const agentId = directoryBody.data.data[0]?.id;
    if (!agentId) throw new Error('Seeded MLS agent missing');

    const detail = await request(server)
      .get(`/api/v1/user/${agentId}`)
      .set(bearer)
      .expect(200);
    expect(
      json<{
        data: {
          id: string;
          profile_pic: string;
          other_pic: string[];
          user_info: { about: string; license_number: string };
        };
      }>(detail.text).data,
    ).toMatchObject({
      id: agentId,
      profile_pic: '/images/agents/2.jpg',
      user_info: {
        license_number: 'HI-MLS-2841',
      },
    });

    const properties = await request(server)
      .get(`/api/v1/agent/${agentId}/properties?page=1&length=30`)
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: unknown[]; meta: { total: number } } }>(
        properties.text,
      ).data.meta.total,
    ).toBeGreaterThan(0);

    await request(server)
      .post('/api/v1/leads/store')
      .set(bearer)
      .send({ agent_id: agentId, message: 'Missing required subject' })
      .expect(400);

    const created = await request(server)
      .post('/api/v1/leads/store')
      .set(bearer)
      .send({
        agent_id: agentId,
        subject: 'Reviewer inquiry from agent profile',
        message: 'Please share the next available review time.',
      })
      .expect(201);
    const leadId = json<{ data: { id: string; subject: string } }>(created.text)
      .data.id;
    cleanup.leads.push(leadId);
    const notification = await prisma.notification.findFirstOrThrow({
      where: { userId: agentId, link: `/agent/leads/${leadId}` },
      select: { id: true },
    });
    cleanup.notifications.push(notification.id);
  });

  it('serves source-compatible admin analytics and persistent CMS workflows', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    const adminToken = json<AuthResponse>(login.text).data.token;
    const bearer = { Authorization: `Bearer ${adminToken}` };

    const counts = await request(server)
      .get('/api/admin/users-counts')
      .set(bearer)
      .expect(200);
    const countsBody = json<{
      data: { total_users: number; counts: { kamaaina: { total: number } } };
    }>(counts.text);
    expect(countsBody.data.total_users).toBeGreaterThanOrEqual(3);
    expect(countsBody.data.counts.kamaaina.total).toBeGreaterThanOrEqual(1);

    const trend = await request(server)
      .get('/api/admin/users-daily-new?period=monthly')
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { daily_counts: unknown[] } }>(trend.text).data.daily_counts,
    ).toEqual(expect.any(Array));

    const created = await request(server)
      .post('/api/admin/languages')
      .set(bearer)
      .send({ language_name: `Reviewer language ${Date.now()}`, status: 1 })
      .expect(201);
    const languageId = json<{ data: { id: string; status: number } }>(
      created.text,
    ).data.id;
    cleanup.languages.push(languageId);

    const listed = await request(server)
      .post('/api/admin/languages/all')
      .set(bearer)
      .send({
        page: 1,
        length: 100,
        search: 'Reviewer language',
        status: '',
      })
      .expect(201);
    expect(
      json<{ data: { data: { id: string }[] } }>(listed.text).data.data.some(
        ({ id }) => id === languageId,
      ),
    ).toBe(true);

    await request(server)
      .delete(`/api/admin/languages/${languageId}`)
      .set(bearer)
      .expect(200);
    await request(server)
      .post(`/api/admin/languages/restore/${languageId}`)
      .set(bearer)
      .expect(201);

    const categories = await request(server)
      .get('/api/admin/faq-categories')
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: unknown[] } }>(categories.text).data.data.length,
    ).toBeGreaterThan(0);

    const users = await request(server)
      .post('/api/admin/users/all')
      .set(bearer)
      .send({ page: 1, length: 20, search: '', status: '' })
      .expect(201);
    const user = json<{
      data: { data: { id: string; status: number; name: string }[] };
    }>(users.text).data.data[0];
    expect(user).toBeDefined();
    if (!user) throw new Error('Seeded reviewer user missing');

    const userProfile = await request(server)
      .get(`/api/admin/users/${user.id}`)
      .set(bearer)
      .expect(200);
    expect(json<{ data: { name: string } }>(userProfile.text).data.name).toBe(
      user.name,
    );

    await request(server)
      .put(`/api/admin/users/${user.id}`)
      .set(bearer)
      .send({ status: user.status !== 1 })
      .expect(200);
    await request(server)
      .put(`/api/admin/users/${user.id}`)
      .set(bearer)
      .send({ status: user.status === 1 })
      .expect(200);

    const propertyInventory = await request(server)
      .post('/api/admin/properties/all')
      .set(bearer)
      .send({ page: 1, length: 5, search: '', status: '' })
      .expect(201);
    expect(
      json<{ data: { data: unknown[] } }>(propertyInventory.text).data.data
        .length,
    ).toBeGreaterThan(0);

    const advertisements = await request(server)
      .get('/api/admin/advertisements/list?page=1&length=10')
      .set(bearer)
      .expect(200);
    const advertisement = json<{
      data: { data: { id: string }[] };
    }>(advertisements.text).data.data[0];
    expect(advertisement).toBeDefined();
    if (!advertisement) {
      throw new Error('Seeded reviewer advertisement missing');
    }

    const rejected = await request(server)
      .post(`/api/admin/advertisements/${advertisement.id}/toggle-approval`)
      .set(bearer)
      .send({ approved_admin_status: 2, message: 'Automated review check' })
      .expect(201);
    expect(
      json<{ data: { approved_admin_status: number } }>(rejected.text).data
        .approved_admin_status,
    ).toBe(2);
    await request(server)
      .post(`/api/admin/advertisements/${advertisement.id}/toggle-approval`)
      .set(bearer)
      .send({ approved_admin_status: 1 })
      .expect(201);

    const packageTitle = `Reviewer QA Package ${Date.now()}`;
    const createdPackage = await request(server)
      .post('/api/admin/packages/store')
      .set(bearer)
      .send({
        title: packageTitle,
        stripe_product_type: 'recurring',
        duration_in_days: 30,
        price: 29.5,
        package_for: 2,
        status: 1,
        details: [
          {
            detail_title: 'Lead pipeline access',
            description: 'Manage prospective clients from one workspace.',
            order: 1,
          },
          {
            detail_title: 'Performance reports',
            description: '',
            order: 2,
          },
        ],
      })
      .expect(201);
    const packageId = json<{ data: { id: string; package_for: number } }>(
      createdPackage.text,
    ).data.id;
    cleanup.packages.push(packageId);
    expect(
      json<{ data: { package_for: number } }>(createdPackage.text).data
        .package_for,
    ).toBe(2);

    const packageList = await request(server)
      .get(
        `/api/admin/packages/list?page=1&length=10&search=${encodeURIComponent(packageTitle)}&package_for=2`,
      )
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: { id: string }[] } }>(
        packageList.text,
      ).data.data.map(({ id }) => id),
    ).toContain(packageId);

    const updatedPackage = await request(server)
      .post(`/api/admin/packages/${packageId}/update`)
      .set(bearer)
      .send({
        title: `${packageTitle} Updated`,
        stripe_product_type: 'one_time',
        duration_in_days: 90,
        price: 39,
        package_for: 3,
        status: 0,
        details: [
          {
            detail_title: 'Campaign analytics',
            description: 'Review placement performance.',
            order: 1,
          },
        ],
      })
      .expect(201);
    expect(
      json<{
        data: {
          package_for: number;
          stripe_product_type: string;
          status: number;
        };
      }>(updatedPackage.text).data,
    ).toMatchObject({
      package_for: 3,
      stripe_product_type: 'one_time',
      status: 0,
    });

    await request(server)
      .post(`/api/admin/packages/${packageId}/delete`)
      .set(bearer)
      .expect(201);
    const trashedPackages = await request(server)
      .get(
        `/api/admin/packages/list?page=1&length=10&trashed=only&search=${encodeURIComponent(packageTitle)}`,
      )
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: { id: string }[] } }>(trashedPackages.text).data
        .data,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: packageId })]),
    );

    const restoredPackage = await request(server)
      .post(`/api/admin/packages/${packageId}/restore`)
      .set(bearer)
      .expect(201);
    expect(
      json<{ data: { id: string; status: number } }>(restoredPackage.text).data,
    ).toMatchObject({ id: packageId, status: 1 });

    const subscriptions = await request(server)
      .get('/api/admin/subscriptions/list?page=1&length=10&search=reviewer')
      .set(bearer)
      .expect(200);
    expect(
      json<{ data: { data: unknown[] } }>(subscriptions.text).data.data.length,
    ).toBeGreaterThan(0);
  });

  it('rejects citizen access to the admin contract', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    const citizenToken = json<AuthResponse>(login.text).data.token;
    await request(server)
      .get('/api/admin/users-counts')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(403);
    await request(server)
      .get('/api/admin/packages/list')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(403);
    const plans = await request(server)
      .get('/api/v1/subscriptions/plans')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(200);
    expect(json<{ data: unknown[] }>(plans.text).data.length).toBeGreaterThan(
      0,
    );

    const gateways = await request(server)
      .get('/api/v1/payment-gateways/available')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(200);
    const available = json<{
      data: {
        name: string;
        mode: string | null;
        currencies: string[];
        param?: unknown;
        publishable_key?: unknown;
      }[];
    }>(gateways.text).data;
    expect(available).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Stripe',
          mode: 'test',
          currencies: ['USD'],
        }),
        expect.objectContaining({
          name: 'SSLCOMMERZ',
          mode: 'test',
          currencies: ['BDT'],
        }),
      ]),
    );
    expect(available.every((gateway) => gateway.param === undefined)).toBe(
      true,
    );
    expect(
      available.every((gateway) => gateway.publishable_key === undefined),
    ).toBe(true);

    await request(server).get('/api/v1/payment-gateways/available').expect(401);
  });
});
