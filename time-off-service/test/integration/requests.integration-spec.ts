// test/integration/requests.integration.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Requests Integration (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/requests', () => {
    it('should create a PENDING request when balance is sufficient', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/requests')
        .send({
          employeeId: 'emp001',
          locationId: 'loc001',
          startDate: '2024-06-01',
          endDate: '2024-06-05',
          reason: 'Vacation',
        })
        .expect(201);

      expect(response.body).toHaveProperty('requestId');
      expect(response.body.status).toBe('PENDING');
      expect(response.body).toHaveProperty('balanceAfter');
    });

    it('should reject with INSUFFICIENT_BALANCE when balance is insufficient', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/requests')
        .send({
          employeeId: 'emp002',
          locationId: 'loc001',
          startDate: '2024-06-01',
          endDate: '2024-06-30',
          reason: 'Long vacation',
        })
        .expect(400);

      expect(response.body.error).toBe('INSUFFICIENT_BALANCE');
    });

    it('should validate required fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/requests')
        .send({})
        .expect(400);

      expect(response.body.error).toBe('HTTP_ERROR');
    });
  });

  describe('GET /api/v1/requests/:employeeId', () => {
    it('should return requests for an employee', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/requests/emp001')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should filter by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/requests/emp001?status=PENDING')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      response.body.forEach(req => {
        expect(req.status).toBe('PENDING');
      });
    });
  });

  describe('PATCH /api/v1/requests/:requestId/approve', () => {
    it('should approve a pending request', async () => {
      // First create a request
      const createResponse = await request(app.getHttpServer())
        .post('/api/v1/requests')
        .send({
          employeeId: 'emp003',
          locationId: 'loc001',
          startDate: '2024-07-01',
          endDate: '2024-07-03',
          reason: 'Short break',
        });

      const requestId = createResponse.body.requestId;

      // Then approve it
      const approveResponse = await request(app.getHttpServer())
        .patch(`/api/v1/requests/${requestId}/approve`)
        .send({ reviewedBy: 'manager001' })
        .expect(200);

      expect(approveResponse.body.status).toBe('APPROVED');
    });
  });

  describe('PATCH /api/v1/requests/:requestId/reject', () => {
    it('should reject a pending request', async () => {
      // First create a request
      const createResponse = await request(app.getHttpServer())
        .post('/api/v1/requests')
        .send({
          employeeId: 'emp004',
          locationId: 'loc001',
          startDate: '2024-08-01',
          endDate: '2024-08-02',
          reason: 'Day off',
        });

      const requestId = createResponse.body.requestId;

      // Then reject it
      const rejectResponse = await request(app.getHttpServer())
        .patch(`/api/v1/requests/${requestId}/reject`)
        .send({ reviewedBy: 'manager001', reason: 'Business needs' })
        .expect(200);

      expect(rejectResponse.body.status).toBe('REJECTED');
    });
  });
});