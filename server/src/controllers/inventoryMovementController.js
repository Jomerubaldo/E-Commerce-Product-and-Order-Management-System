import { z } from "zod";
import * as inventoryMovementService from "../services/inventoryMovementService.js";
import { handleError, parseIdParam } from "../utils/helpers.js";
import { buildPagination, getPagination } from "../utils/pagination.js";

const movementTypeSchema = z.enum([
  "STOCK_IN",
  "STOCK_OUT",
  "ADJUSTMENT",
  "SALE",
  "RETURN",
]);

const createInventoryMovementSchema = z.object({
  variantId: z.coerce.number().int().positive(),
  type: movementTypeSchema,
  quantity: z.coerce.number().int().min(0),
  reason: z.string().trim().max(255).optional(),
});

export const createInventoryMovement = async (req, res) => {
  try {
    const data = createInventoryMovementSchema.parse(req.body);
    const movement = await inventoryMovementService.createInventoryMovement(
      req.user.id,
      data,
    );

    return res.status(201).json({
      success: true,
      message: "Inventory movement recorded successfully.",
      data: movement,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const listMovementsQuerySchema = z.object({
  variantId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(191).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const getAllInventoryMovements = async (req, res) => {
  try {
    const query = listMovementsQuerySchema.parse(req.query);
    const { items, total } =
      await inventoryMovementService.getAllInventoryMovements(query);

    return res.status(200).json({
      success: true,
      message: "Inventory movements retrieved successfully.",
      data: items,
      pagination: buildPagination(
        total,
        getPagination({ page: query.page, limit: query.limit }),
      ),
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getInventoryMovementById = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const movement =
      await inventoryMovementService.getInventoryMovementById(id);

    return res.status(200).json({
      success: true,
      message: "Inventory movement retrieved successfully.",
      data: movement,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
