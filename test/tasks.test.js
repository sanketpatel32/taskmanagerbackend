const { randomUUID } = require('node:crypto');
process.env.JWT_SECRET = randomUUID();
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Task = require('../models/Task');
const { signToken } = require('../utils/jwt');

const user = new User({ email: 'owner@example.com' });
const auth = 'Bearer ' + signToken(user);
const id = new Task().id;

beforeEach(() => {
  jest.spyOn(User, 'findById').mockResolvedValue(user);
});
afterEach(() => jest.restoreAllMocks());

test('tasks require sign-in', async () => {
  await request(app).get('/api/tasks').expect(401);
});

test('ignores an owner supplied by the caller and trims the title', async () => {
  jest.spyOn(Task, 'create').mockImplementation(async (fields) => new Task(fields));
  const response = await request(app).post('/api/tasks').set('Authorization', auth)
    .send({ title: '  Test  ', user: new User().id }).expect(201);
  expect(response.body).toMatchObject({ title: 'Test', user: user.id });
});

test.each(['', '   ', 12])('rejects invalid title %p before saving', async (title) => {
  const create = jest.spyOn(Task, 'create').mockResolvedValue(null);
  await request(app).post('/api/tasks').set('Authorization', auth).send({ title }).expect(400);
  expect(create).not.toHaveBeenCalled();
});

test('rejects a blank title when editing', async () => {
  const task = new Task({ user: user._id, title: 'Initial' });
  jest.spyOn(Task, 'findOne').mockResolvedValue(task);
  const save = jest.spyOn(task, 'save').mockResolvedValue(task);
  await request(app).put('/api/tasks/' + task.id).set('Authorization', auth)
    .send({ title: '   ' }).expect(400);
  expect(save).not.toHaveBeenCalled();
});

test('validates edits without changing ownership', async () => {
  const task = new Task({ user: user._id, title: 'Initial' });
  jest.spyOn(Task, 'findOne').mockResolvedValue(task);
  jest.spyOn(task, 'save').mockImplementation(() => task.validate());
  await request(app).put('/api/tasks/' + task.id).set('Authorization', auth)
    .send({ status: 'unknown', user: new User().id }).expect(400);
  expect(task.user).toEqual(user._id);
});

test.each([['put', 'findOne'], ['delete', 'findOneAndDelete']])(
  '%s only looks up tasks belonging to the signed-in user', async (method, query) => {
    const lookup = jest.spyOn(Task, query).mockResolvedValue(null);
    await request(app)[method]('/api/tasks/' + id).set('Authorization', auth)
      .send({ title: 'Test' }).expect(404);
    expect(lookup).toHaveBeenCalledWith({ _id: id, user: user._id });
  }
);

test('health matches the client without authentication', async () => {
  await request(app).get('/api/health').expect(200, { status: 'ok' });
});

test.each([['asc', 1], ['desc', -1]])('sorts %s with undated tasks last', async (order, direction) => {
  const aggregate = jest.spyOn(Task, 'aggregate').mockResolvedValue([]);
  await request(app).get('/api/tasks?order=' + order).set('Authorization', auth).expect(200, []);
  const [match, flag, sort, project] = aggregate.mock.calls[0][0];
  expect(match.$match).toEqual({ user: user._id });
  expect(flag.$addFields.undated).toEqual({ $eq: [{ $ifNull: ['$dueDate', null] }, null] });
  expect(sort.$sort).toEqual({ undated: 1, dueDate: direction, _id: 1 });
  expect(project.$project).toEqual({ undated: 0 });
});

test('rejects unknown order before querying', async () => {
  const aggregate = jest.spyOn(Task, 'aggregate').mockResolvedValue([]);
  await request(app).get('/api/tasks?order=none').set('Authorization', auth).expect(400);
  expect(aggregate).not.toHaveBeenCalled();
});

test('storage errors do not clear the client session or expose error details', async () => {
  User.findById.mockRejectedValue(new Error('internal connection details'));
  await request(app).get('/api/tasks').set('Authorization', auth).expect(500, { error: 'Server error' });
});
