import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('HeyHomex billing CMS API', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  const planIds: string[] = [];
  const gatewayIds: string[] = [];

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
    const ids = [...planIds, ...gatewayIds];
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
    }
    if (planIds.length) {
      await prisma.plan.deleteMany({ where: { id: { in: planIds } } });
    }
    if (gatewayIds.length) {
      await prisma.paymentGateway.deleteMany({
        where: { id: { in: gatewayIds } },
      });
    }
    await app.close();
  });

  it('persists and filters plans, payments, and payment gateways', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    const adminToken = json<AuthResponse>(login.text).data.token;
    const bearer = { Authorization: `Bearer ${adminToken}` };
    const stamp = Date.now();
    const planName = `Reviewer billing plan ${stamp}`;
    const planSlug = `reviewer-billing-plan-${stamp}`;

    const createdPlan = await request(server)
      .post('/api/admin/plans')
      .set(bearer)
      .send({
        slug: planSlug,
        name: planName,
        description: 'A source-contract billing plan for automated review.',
        status: 1,
        features: [
          {
            feature: 'Saved comparisons',
            description: 'Compare selected properties.',
            is_included: 1,
          },
          {
            feature: 'Priority reports',
            description: 'Receive advanced market reports.',
            is_included: 0,
          },
        ],
        prices: [
          {
            billing_cycle: 'monthly',
            price: 40,
            discount: 10,
            final_price: 30,
          },
          {
            billing_cycle: 'yearly',
            price: 400,
            discount: 100,
            final_price: 300,
          },
        ],
      })
      .expect(201);
    const plan = json<{
      data: {
        id: string;
        status: number;
        features: unknown[];
        prices: { billing_cycle: string }[];
      };
    }>(createdPlan.text).data;
    planIds.push(plan.id);
    expect(plan.status).toBe(1);
    expect(plan.features).toHaveLength(2);
    expect(plan.prices.map(({ billing_cycle }) => billing_cycle)).toEqual([
      'monthly',
      'yearly',
    ]);

    const listedPlans = await request(server)
      .post('/api/admin/plans/all')
      .set(bearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: planSlug,
        status: 1,
        trashed: '',
      })
      .expect(201);
    expect(
      json<{
        data: {
          data: { id: string }[];
          meta: { total: number };
          permissions: { add: boolean };
        };
      }>(listedPlans.text).data,
    ).toMatchObject({
      data: [expect.objectContaining({ id: plan.id })],
      meta: { total: 1 },
      permissions: { add: true },
    });

    const updatedPlan = await request(server)
      .put(`/api/admin/plans/${plan.id}`)
      .set(bearer)
      .send({
        slug: planSlug,
        name: `${planName} Updated`,
        description: 'Updated source-contract plan.',
        status: 0,
        features: [
          {
            feature: 'Market reports',
            description: 'Updated reports feature.',
            is_included: 1,
          },
        ],
        prices: [
          {
            billing_cycle: 'yearly',
            price: 300,
            discount: 50,
            final_price: 250,
          },
        ],
      })
      .expect(200);
    expect(
      json<{
        data: { name: string; status: number; features: unknown[] };
      }>(updatedPlan.text).data,
    ).toMatchObject({
      name: `${planName} Updated`,
      status: 0,
      features: [expect.any(Object)],
    });

    await request(server)
      .delete(`/api/admin/plans/${plan.id}`)
      .set(bearer)
      .expect(200);
    const trashedPlans = await request(server)
      .post('/api/admin/plans/all')
      .set(bearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: planSlug,
        status: '',
        trashed: 'only',
      })
      .expect(201);
    expect(
      json<{ data: { data: { id: string }[] } }>(trashedPlans.text).data.data,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: plan.id })]),
    );
    const restoredPlan = await request(server)
      .post(`/api/admin/plans/restore/${plan.id}`)
      .set(bearer)
      .expect(201);
    expect(json<{ status: string }>(restoredPlan.text).status).toBe('success');

    const gatewayName = `Reviewer Gateway ${stamp}`;
    const createdGateway = await request(server)
      .post('/api/admin/payment-gateways')
      .set(bearer)
      .send({
        name: gatewayName,
        param: JSON.stringify({ public_key: 'pk_reviewer', mode: 'test' }),
        status: 1,
      })
      .expect(201);
    const gateway = json<{
      data: { id: string; param: Record<string, string>; status: number };
    }>(createdGateway.text).data;
    gatewayIds.push(gateway.id);
    expect(gateway).toMatchObject({
      param: { public_key: 'pk_reviewer', mode: 'test' },
      status: 1,
    });

    const gatewayList = await request(server)
      .post('/api/admin/payment-gateways/all')
      .set(bearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: gatewayName,
        status: 1,
        trashed: '',
      })
      .expect(201);
    expect(
      json<{ data: { data: { id: string }[] } }>(gatewayList.text).data.data,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: gateway.id })]),
    );

    const updatedGateway = await request(server)
      .put(`/api/admin/payment-gateways/${gateway.id}`)
      .set(bearer)
      .send({
        name: `${gatewayName} Updated`,
        param: JSON.stringify({ merchant_id: 'merchant-reviewer' }),
        status: 0,
      })
      .expect(200);
    expect(
      json<{ data: { param: Record<string, string>; status: number } }>(
        updatedGateway.text,
      ).data,
    ).toMatchObject({
      param: { merchant_id: 'merchant-reviewer' },
      status: 0,
    });

    await request(server)
      .delete(`/api/admin/payment-gateways/${gateway.id}`)
      .set(bearer)
      .expect(200);
    const trashedGateways = await request(server)
      .post('/api/admin/payment-gateways/all')
      .set(bearer)
      .send({
        paginate: true,
        page: 1,
        length: 10,
        search: gatewayName,
        status: '',
        trashed: 'only',
      })
      .expect(201);
    expect(
      json<{ data: { data: { id: string }[] } }>(trashedGateways.text).data
        .data,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: gateway.id })]),
    );
    await request(server)
      .post(`/api/admin/payment-gateways/restore/${gateway.id}`)
      .set(bearer)
      .expect(201);

    const payments = await request(server)
      .get('/api/admin/payments/list?page=1&length=10&search=HHX-2026-0001')
      .set(bearer)
      .expect(200);
    const paymentRows = json<{
      data: {
        data: {
          stripe_invoice_details: { invoice_number: string } | null;
        }[];
        permissions: { add: boolean; view: boolean };
      };
    }>(payments.text).data;
    const invoicePayment = paymentRows.data.find(
      (payment) =>
        payment.stripe_invoice_details?.invoice_number === 'HHX-2026-0001',
    );
    expect(invoicePayment?.stripe_invoice_details).toMatchObject({
      invoice_number: 'HHX-2026-0001',
    });
    expect(paymentRows.permissions).toMatchObject({ add: false, view: true });
  });

  it('rejects citizen access to all admin billing endpoints', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    const citizenToken = json<AuthResponse>(login.text).data.token;
    const bearer = { Authorization: `Bearer ${citizenToken}` };

    await request(server)
      .post('/api/admin/plans/all')
      .set(bearer)
      .send({ paginate: true, page: 1, length: 10 })
      .expect(403);
    await request(server)
      .get('/api/admin/payments/list')
      .set(bearer)
      .expect(403);
    await request(server)
      .post('/api/admin/payment-gateways/all')
      .set(bearer)
      .send({ paginate: true, page: 1, length: 10 })
      .expect(403);
  });
});
