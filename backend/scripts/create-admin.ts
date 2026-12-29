import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_NAME?.trim() || 'System Administrator';

async function main() {
  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD first.');
  }

  const existing = await prisma.users.findUnique({ where: { email } });
  if (existing && existing.role !== 'ADMIN') {
    throw new Error(`That email already belongs to a non-admin user: ${email}`);
  }

  const now = new Date();
  const data = {
    full_name: fullName,
    email,
    phone_number: '',
    password_hash: await bcrypt.hash(password, 10),
    role: 'ADMIN',
    status: 'Active',
    territory: 'All Regions',
    updated_at: now,
  };

  if (existing) {
    await prisma.users.update({ where: { email }, data });
  } else {
    await prisma.users.create({
      data: { id: `USR-${Date.now()}`, created_at: now, ...data },
    });
  }

  console.log(`Admin ready: ${email}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
