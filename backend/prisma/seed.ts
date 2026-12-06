import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('IonFM2026!', 10);

  await prisma.user.upsert({
    where: { email: 'sajid@xflares.uk' },
    update: {},
    create: {
      email: 'sajid@xflares.uk',
      name: 'Sajid',
      role: UserRole.DIRECTOR,
      initials: 'SM',
      avatarColor: '#4E7A1C',
      passwordHash,
    },
  });

  console.log('Seed completed: single user sajid@xflares.uk');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
