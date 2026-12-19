const { randomUUID } = require('node:crypto');
process.env.JWT_SECRET = randomUUID();
const request = require('supertest');
const mongoose = require('mongoose');
const testUri = process.env.RUN_MONGO_TESTS === '1' && process.env.MONGODB_URI_TEST;
if (process.env.RUN_MONGO_TESTS === '1' && !testUri) {
  throw new Error('Set MONGODB_URI_TEST to an isolated test database');
}
const app = require('../app');
const User = require('../models/User');

let email;

beforeAll(async () => {
  if (testUri) await mongoose.connect(testUri);
});

beforeEach(() => {
  email = randomUUID() + '@example.com';
  if (!testUri) {
    let saved;
    jest.spyOn(User, 'create').mockImplementation(async (fields) => {
      saved = new User(fields);
      await saved.validate();
      return saved;
    });
    jest.spyOn(User, 'findOne').mockImplementation(async (filter) =>
      saved?.email === filter.email ? saved : null
    );
  }
});

afterEach(async () => {
  jest.restoreAllMocks();
  if (testUri && email && mongoose.connection.readyState === 1) {
    await User.deleteOne({ email });
  }
});

afterAll(async () => {
  if (testUri) await mongoose.disconnect();
});

describe('Auth endpoints', () => {
  it('should signup a new user', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ email, password: 'password123' })
      .expect(201);

    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe(email);

    const user = await User.findOne({ email });
    expect(user).not.toBeNull();
  });

  it('should reject duplicate signup', async () => {
    await User.createFromPassword(email, 'password123');
    await request(app)
      .post('/api/auth/signup')
      .send({ email, password: 'password123' })
      .expect(409);
  });

  it('should signin existing user', async () => {
    await User.createFromPassword(email, 'password123');
    const res = await request(app)
      .post('/api/auth/signin')
      .send({ email, password: 'password123' })
      .expect(200);

    expect(res.body.token).toBeTruthy();
  });

  it('should reject signin with wrong password', async () => {
    await User.createFromPassword(email, 'password123');
    await request(app)
      .post('/api/auth/signin')
      .send({ email, password: 'wrongpass' })
      .expect(401);
  });
});

test.each(['signup', 'signin'])('rejects a non-string email on %s', async path => {
  await request(app).post('/api/auth/' + path)
    .send({ email: ['name@example.test'], password: 'example-only' }).expect(400);
});

test('returns a conflict for concurrent signups', async () => {
  jest.spyOn(User, 'findOne').mockResolvedValue(null);
  jest.spyOn(User, 'createFromPassword').mockRejectedValue({ code: 11000 });
  await request(app).post('/api/auth/signup')
    .send({ email, password: 'example-only' }).expect(409);
});
