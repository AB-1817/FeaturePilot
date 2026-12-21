import dotenv from 'dotenv';
import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/authService.js';

dotenv.config();

const seedEnvSchema = z.object({
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  ADMIN_NAME: z.string().trim().min(2).max(100).default('FeaturePilot Admin'),
  ADMIN_EMAIL: z.string().trim().email('ADMIN_EMAIL must be a valid email'),
  ADMIN_PASSWORD: z
    .string()
    .min(10, 'ADMIN_PASSWORD must be at least 10 characters long')
    .max(128),
});

async function seedAdmin() {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid seed environment variables:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }

  const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;
  const email = ADMIN_EMAIL.toLowerCase();

  await connectDatabase(MONGODB_URI);

  try {
    const existing = await User.findOne({ email });
    const passwordHash = await hashPassword(ADMIN_PASSWORD);

    if (existing) {
      existing.name = ADMIN_NAME;
      existing.passwordHash = passwordHash;
      await existing.save();
      console.log(`[Seed] Updated existing administrator account: ${email}`);
    } else {
      await User.create({
        name: ADMIN_NAME,
        email,
        passwordHash,
        role: 'admin',
      });
      console.log(`[Seed] Created administrator account: ${email}`);
    }
  } finally {
    await disconnectDatabase();
  }
}

seedAdmin().catch((err) => {
  console.error('[Seed] Failed:', err.message);
  process.exit(1);
});
