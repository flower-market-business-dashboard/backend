/**
 * Demo data from the design: account forexample@gmail.com / Password1
 * with 4 employees, PIN 1234 for everyone.  Run: pnpm prisma:seed
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import { EmployeeRole, PrismaClient } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const passwordHash = await bcrypt.hash('Password1', 12);
  const pinHash = await bcrypt.hash('1234', 10);

  const user = await prisma.user.upsert({
    where: { email: 'forexample@gmail.com' },
    update: { passwordHash },
    create: { email: 'forexample@gmail.com', passwordHash },
  });

  await prisma.employee.deleteMany({ where: { userId: user.id } });
  await prisma.employee.createMany({
    data: [
      {
        role: EmployeeRole.DIRECTOR,
        name: 'J.J.Morgan',
        email: 'stem.line@official.com',
      },
      {
        role: EmployeeRole.SALES_MANAGER,
        name: 'Petro',
        email: 'MovchanPetro@gmail.com',
      },
      {
        role: EmployeeRole.SALES_MANAGER,
        name: 'Nataly',
        email: 'nataly.sales@gmail.com',
      },
      {
        role: EmployeeRole.PURCHASER,
        name: 'Dmytro',
        email: 'dmytro.purchase@gmail.com',
      },
    ].map((e) => ({ ...e, userId: user.id, pinHash })),
  });

  console.log(
    `Seeded ${user.email} (password: Password1) with 4 employees (PIN: 1234)`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
