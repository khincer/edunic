import { createTestApp, createHttpClient } from '../helpers/app.js';
import { createAuthHeaders } from '../helpers/auth.js';
import { resetTestDatabase } from '../helpers/db.js';
import { createInstitutionFixture, createUserFixture } from '../helpers/fixtures.js';

describe('admin dashboard school context', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>;
  let client: ReturnType<typeof createHttpClient>;

  beforeAll(async () => {
    app = await createTestApp();
    client = createHttpClient(app);
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await app.close();
  });

  it('names the installation school after a second profile is refused', async () => {
    const school = await createInstitutionFixture('Dashboard Fixture');
    await expect(createInstitutionFixture('Another Fixture')).rejects.toMatchObject({
      cause: { code: '23505' },
    });

    const director = await createUserFixture({
      role: 'director',
    });
    const headers = await createAuthHeaders({
      userId: director.id,
    });

    const response = await client.get('/dashboard/admin').set(headers);

    expect(response.status).toBe(200);
    expect(response.body.data.institution).toEqual({
      id: school.id,
      name: 'Dashboard Fixture',
    });
  });
});
