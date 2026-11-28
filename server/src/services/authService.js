import bcrypt from "bcrypt";
import { prisma } from "../config/database.js";

const SALT_ROUNDS = 10;

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export const validateCredentials = async (email, password) => {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.isActive) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    return null;
  }

  const { passwordHash, ...safeUser } = user;

  return safeUser;
};

export const registerUser = async ({ name, email, password, phone }) => {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name, email, passwordHash, phone },
      select: publicUserSelect,
    });

    await tx.cart.create({ data: { userId: user.id } });

    return user;
  });
};

export const updateProfile = async (userId, data) => {
  const { password, ...rest } = data;
  const updateData = { ...rest };

  if (password) {
    updateData.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  }

  return prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: publicUserSelect,
  });
};
