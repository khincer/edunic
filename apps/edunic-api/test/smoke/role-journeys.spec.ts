import { db } from '@edunic/source/db';
import { guardianUserLinks, studentGuardians } from '@edunic/source/db/schema';
import { createTestApp, createHttpClient } from '../helpers/app.js';
import { resetTestDatabase } from '../helpers/db.js';
import {
  createAcademicPeriodFixture,
  createClassroomFixture,
  createEnrollmentFixture,
  createGuardianFixture,
  createInstitutionFixture,
  createStudentFixture,
  createTeacherClassroomAssignmentFixture,
  createUserFixture,
} from '../helpers/fixtures.js';

// Role smoke journeys. One small school with synthetic data, three roles that
// sign in through the real /auth/login route (no pre-signed tokens):
//
//   teacher  -> records attendance for their own classroom
//   parent   -> sees only the summary of their own child
//   director -> enters the admin dashboard and sees the day's attendance
//
// Everything runs in-process against the test database. No network calls leave
// the machine and no real student or contact data is involved: every name and
// address below is made up and ends in `.test`.
describe('smoke: role journeys', () => {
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

  async function login(user: { email: string; password: string }) {
    const response = await client
      .post('/auth/login')
      .send({ email: user.email, password: user.password });

    expect(response.status).toBe(200);
    return { authorization: `Bearer ${response.body.data.token}` };
  }

  // The attendance date must be "today" in the database clock, because the
  // dashboards count `current_date`. CI and the local setup both run UTC.
  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  async function createSmokeSchool() {
    await createInstitutionFixture('Smoke School');

    const period = await createAcademicPeriodFixture({
      startDate: new Date('2020-01-01T00:00:00.000Z'),
      endDate: new Date('2099-12-31T00:00:00.000Z'),
    });
    const ownClassroom = await createClassroomFixture({ section: 'A' });
    const otherClassroom = await createClassroomFixture({ section: 'B' });

    const ownChild = await createStudentFixture({
      firstName: 'Lucia',
      firstLastName: 'Smoketest',
    });
    const otherChild = await createStudentFixture({
      firstName: 'Mateo',
      firstLastName: 'Smoketest',
    });

    const ownEnrollment = await createEnrollmentFixture({
      studentId: ownChild.id,
      academicPeriodId: period.id,
      classroomId: ownClassroom.id,
    });
    const otherEnrollment = await createEnrollmentFixture({
      studentId: otherChild.id,
      academicPeriodId: period.id,
      classroomId: otherClassroom.id,
    });

    const teacher = await createUserFixture({
      role: 'teacher',
      email: 'teacher@smoke.test',
      password: 'smoke-teacher-1234',
    });
    await createTeacherClassroomAssignmentFixture({
      teacherUserId: teacher.id,
      classroomId: ownClassroom.id,
    });

    const director = await createUserFixture({
      role: 'director',
      email: 'director@smoke.test',
      password: 'smoke-director-1234',
    });

    const parent = await createUserFixture({
      role: 'parent',
      email: 'parent@smoke.test',
      password: 'smoke-parent-1234',
    });
    const guardian = await createGuardianFixture({});
    await db
      .insert(studentGuardians)
      .values({ studentId: ownChild.id, guardianId: guardian.id });
    await db
      .insert(guardianUserLinks)
      .values({ guardianId: guardian.id, userId: parent.id });

    return {
      ownChild,
      otherChild,
      ownEnrollment,
      otherEnrollment,
      teacher,
      director,
      parent,
    };
  }

  it('teacher records attendance, parent sees only their child, director sees the day', async () => {
    const school = await createSmokeSchool();

    // 1. Teacher: attendance for their own classroom.
    const teacherHeaders = await login(school.teacher);
    const marked = await client
      .post('/attendance')
      .set(teacherHeaders)
      .send({
        enrollmentId: school.ownEnrollment.id,
        date: today(),
        status: 'absent',
      });
    expect(marked.status).toBe(201);
    expect(marked.body.data).toMatchObject({
      enrollmentId: school.ownEnrollment.id,
      status: 'absent',
    });

    // 2. Parent: the summary of their own child, and nobody else's.
    const parentHeaders = await login(school.parent);
    const summary = await client.get('/dashboard/parent').set(parentHeaders);
    expect(summary.status).toBe(200);
    expect(
      summary.body.data.students.map(
        (student: { studentId: string }) => student.studentId
      )
    ).toEqual([school.ownChild.id]);
    expect(summary.body.data.students[0].attendance.absent).toBe(1);
    expect(JSON.stringify(summary.body.data)).not.toContain(
      school.otherChild.id
    );

    // 3. Director: the current admin view reflects the day's attendance.
    const directorHeaders = await login(school.director);
    const admin = await client.get('/dashboard/admin').set(directorHeaders);
    expect(admin.status).toBe(200);
    expect(admin.body.data.counts).toMatchObject({
      students: 2,
      teachers: 1,
      activeEnrollments: 2,
      classrooms: 2,
    });
    expect(admin.body.data.attendanceToday).toMatchObject({
      marked: 1,
      absent: 1,
    });
  });

  it('keeps each role inside its own surface', async () => {
    const school = await createSmokeSchool();
    const teacherHeaders = await login(school.teacher);
    const parentHeaders = await login(school.parent);

    // A teacher cannot record attendance outside their classrooms.
    const foreign = await client
      .post('/attendance')
      .set(teacherHeaders)
      .send({
        enrollmentId: school.otherEnrollment.id,
        date: today(),
        status: 'present',
      });
    expect(foreign.status).toBe(403);

    // A parent can neither record attendance nor open the admin view.
    const parentWrite = await client
      .post('/attendance')
      .set(parentHeaders)
      .send({
        enrollmentId: school.ownEnrollment.id,
        date: today(),
        status: 'present',
      });
    expect(parentWrite.status).toBe(403);
    expect(
      (await client.get('/dashboard/admin').set(parentHeaders)).status
    ).toBe(403);
    expect(
      (await client.get('/dashboard/admin').set(teacherHeaders)).status
    ).toBe(403);

    // No token, no dashboard.
    expect((await client.get('/dashboard/parent')).status).toBe(401);
  });
});
