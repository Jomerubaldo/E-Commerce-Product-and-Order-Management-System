import bcrypt from "bcrypt";
import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";
import { getPagination } from "../utils/pagination.js";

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

export const createUser = async (data) => {
  const { password, ...rest } = data;
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { ...rest, passwordHash },
      select: publicUserSelect,
    });

    await tx.cart.create({ data: { userId: user.id } });

    return user;
  });
};

export const getAllUsers = async ({ role, search, page, limit } = {}) => {
  const where = {};

  if (role) {
    where.role = role;
  }

  if (search) {
    const term = String(search).trim();

    if (term) {
      where.OR = [
        { name: { contains: term } },
        { email: { contains: term } },
        { phone: { contains: term } },
      ];
    }
  }

  const pagination = getPagination({ page, limit });

  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: publicUserSelect,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, total };
};

export const getUserById = async (id) => {
  return prisma.user.findUniqueOrThrow({
    where: { id },
    select: {
      ...publicUserSelect,
      addresses: true,
      cart: { include: { items: true } },
    },
  });
};

export const updateUser = async (id, data) => {
  const { password, ...rest } = data;
  const updateData = { ...rest };

  if (password) {
    updateData.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  }

  return prisma.user.update({
    where: { id },
    data: updateData,
    select: publicUserSelect,
  });
};

export const deleteUser = async (id, actorId) => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { name: true, role: true },
    });

    if (actorId === id) {
      throw httpError(400, "You cannot delete your own account.");
    }

    const orderCount = await tx.order.count({ where: { userId: id } });

    if (orderCount > 0) {
      throw httpError(
        409,
        `Cannot delete ${user.name} because they have ${orderCount} order(s). Deactivate the account instead.`,
      );
    }

    if (user.role === "ADMIN") {
      const adminCount = await tx.user.count({
        where: { role: "ADMIN", isActive: true },
      });

      if (adminCount <= 1) {
        throw httpError(400, "Cannot delete the last active admin account.");
      }
    }

    return tx.user.delete({
      where: { id },
      select: publicUserSelect,
    });
  });
};
