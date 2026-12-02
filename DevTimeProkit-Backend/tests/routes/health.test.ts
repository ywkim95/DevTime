import { app } from '../setup';

describe('Health Check API', () => {
  it('GET /health should return 200 OK', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health'
    });

    expect(response.statusCode).toBe(200);
    const responseBody = JSON.parse(response.payload);
    expect(responseBody).toMatchObject({
      status: 'ok',
      environment: 'test',
      timestamp: expect.any(String)
    });
  });
}); 