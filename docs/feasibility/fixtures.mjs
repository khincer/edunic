export const password = 'synthetic Édunic password 28';
export const wrongPassword = password + 'x';
export const student = {
  id: 'synthetic-student',
  firstName: 'Ángela',
  lastName: 'Muñoz',
  fullName: 'Ángela Muñoz',
  dateOfBirth: null,
};

export function report(count) {
  const subjects = Array.from({ length: count }, (_, i) => ({
    subject: 'Materia sintética ' + (i + 1),
    average: i % 2 ? null : 87.25,
  }));
  return {
    year: 2026,
    student,
    annualAverage: 87.25,
    annualSubjects: subjects,
    termAverages: Array.from({ length: 4 }, (_, i) => ({
      academicPeriodId: 'period-' + (i + 1),
      term: i + 1,
      average: 87.25,
      promotionStatus: null,
      subjects,
    })),
    enrollments: [
      {
        enrollmentId: 'synthetic',
        academicPeriodId: 'period-1',
        term: 1,
        status: 'active',
        promotionStatus: null,
      },
    ],
  };
}

export const receipt = {
  receiptNumber: 'SPIKE-0001',
  concept: 'Cuota sintética',
  amountCents: 12500,
  dueDate: '2026-12-20',
  paidAt: new Date('2026-12-18T10:20:30Z'),
  method: 'cash',
  status: 'paid',
  note: 'Recibo de prueba',
  issuedAt: '2026-12-18',
  student,
  school: { name: 'Escuela sintética', senderName: null, replyToEmail: null },
};
