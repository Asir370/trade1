import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app';
import { resetStore } from '../src/mock-data/store';

async function loginAs(email: string, password = 'password123'): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200);
  return res.body.data.token as string;
}

describe('E26 Trade role-based authentication', () => {
  beforeEach(() => resetStore());

  it('starts with only the administrator account', async () => {
    const adminToken = await loginAs('admin@e26trade.com');
    const users = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(users.status, 200);
    assert.deepEqual(users.body.data.map((user: { email: string }) => user.email), ['admin@e26trade.com']);

    const oldDemoLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sales@e26trade.com', password: 'password123' });
    assert.equal(oldDemoLogin.status, 401);
  });

  it('allows an admin-created employee to log in with the assigned role', async () => {
    const adminToken = await loginAs('admin@e26trade.com');
    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Sales Employee',
        email: 'employee@e26trade.com',
        phoneNumber: '9999999999',
        password: 'employee123',
        role: 'SALES',
        territory: 'North Zone',
      });

    assert.equal(created.status, 201);
    assert.equal(created.body.data.role, 'SALES');

    const employee = await request(app)
      .post('/api/auth/login')
      .send({ email: 'employee@e26trade.com', password: 'employee123' });
    assert.equal(employee.status, 200);
    assert.equal(employee.body.data.user.role, 'SALES');
  });

  it('supports every assigned employee role', async () => {
    const adminToken = await loginAs('admin@e26trade.com');
    const roles = ['SALES', 'INVENTORY', 'FINANCE', 'DEALER'] as const;

    for (const role of roles) {
      const email = `${role.toLowerCase()}@new.e26trade.com`;
      const created = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: `${role} Employee`,
          email,
          phoneNumber: '9999999999',
          password: 'employee123',
          role,
          territory: 'Assigned Region',
        });
      assert.equal(created.status, 201);

      const loggedIn = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'employee123' });
      assert.equal(loggedIn.status, 200);
      assert.equal(loggedIn.body.data.user.role, role);
    }
  });
});
