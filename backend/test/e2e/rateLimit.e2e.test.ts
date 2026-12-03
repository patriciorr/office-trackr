import {describe, expect, it, jest} from '@jest/globals';
import request from 'supertest';
import app from '../../src/app';

describe('API rate limiting', () => {
  it('limits repeated login attempts from the same IP', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({email: 'missing@example.com', password: 'wrong-password'})
        .expect(401);
    }

    await request(app)
      .post('/api/auth/login')
      .send({email: 'missing@example.com', password: 'wrong-password'})
      .expect(429);
  });

  it('does not trust forwarded IPs when running without a proxy', async () => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      await request(app).get('/api/users').set('X-Forwarded-For', '198.51.100.10').expect(401);
    }

    await request(app).get('/api/users').set('X-Forwarded-For', '198.51.100.11').expect(429);
  });

  it('uses the IP forwarded by the frontend on Railway', async () => {
    const previousRailwayEnvironment = process.env.RAILWAY_ENVIRONMENT_ID;
    const previousTrustProxy = process.env.TRUST_PROXY;
    let proxyApp: typeof app | undefined;

    try {
      process.env.RAILWAY_ENVIRONMENT_ID = 'test-railway-environment';
      delete process.env.TRUST_PROXY;
      jest.isolateModules(() => {
        proxyApp = require('../../src/app').default;
      });
      if (!proxyApp) throw new Error('Failed to load app with trusted proxy configuration');
      const trustedProxyApp = proxyApp;

      for (let attempt = 0; attempt < 100; attempt += 1) {
        await request(trustedProxyApp).get('/api/events').set('X-Forwarded-For', '198.51.100.10').expect(401);
      }

      await request(trustedProxyApp).get('/api/events').set('X-Forwarded-For', '198.51.100.10').expect(429);
      await request(trustedProxyApp).get('/api/events').set('X-Forwarded-For', '198.51.100.11').expect(401);
    } finally {
      if (previousRailwayEnvironment === undefined) {
        delete process.env.RAILWAY_ENVIRONMENT_ID;
      } else {
        process.env.RAILWAY_ENVIRONMENT_ID = previousRailwayEnvironment;
      }
      if (previousTrustProxy === undefined) {
        delete process.env.TRUST_PROXY;
      } else {
        process.env.TRUST_PROXY = previousTrustProxy;
      }
    }
  });
});
