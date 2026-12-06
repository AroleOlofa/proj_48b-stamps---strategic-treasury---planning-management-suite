import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createMetrics } from '../src/observability/metrics.js';
import { createLogger } from '../src/observability/logger.js';

const logger = createLogger('silent');

function setup() {
  const metrics = createMetrics();
  return createApp({ logger, metrics });
}

describe('GET /metrics', () => {
  it('serves prometheus text format with request metrics', async () => {
    const app = setup();
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toContain('# TYPE http_requests_total counter');
    expect(res.text).toContain('# TYPE http_request_duration_seconds histogram');
    expect(res.text).toContain('process_cpu_user_seconds_total');
  });

  it('increments counters with method, route and status labels', async () => {
    const app = setup();
    await request(app).get('/health');
    await request(app).get('/health');
    const res = await request(app).get('/metrics');
    expect(res.text).toMatch(
      /http_requests_total\{method="GET",route="\/health",status="200"\} 2/,
    );
    expect(res.text).toContain(
      'http_request_duration_seconds_count{method="GET",route="/health",status="200"} 2',
    );
    expect(res.text).toContain('http_request_duration_seconds_bucket{le="0.005"');
  });

  it('labels unmatched routes as unmatched', async () => {
    const app = setup();
    await request(app).get('/missing');
    const res = await request(app).get('/metrics');
    expect(res.text).toContain(
      'http_requests_total{method="GET",route="unmatched",status="404"} 1',
    );
  });

  it('uses an isolated registry per metrics instance', async () => {
    const first = setup();
    const second = setup();
    await request(first).get('/health');
    const res = await request(second).get('/metrics');
    expect(res.text).not.toContain('route="/health"');
  });
});
