import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reports ok with service metadata', () => {
    const res = new HealthController().check();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('nexus-api');
    expect(new Date(res.timestamp).toString()).not.toBe('Invalid Date');
  });
});
