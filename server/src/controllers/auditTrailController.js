import { z } from "zod";
import * as auditService from "../services/auditService.js";
import { handleError } from "../utils/helpers.js";
import { buildPagination, getPagination } from "../utils/pagination.js";

const listAuditQuerySchema = z.object({
  type: z.enum(["ORDER_STATUS", "INVENTORY"]).default("ORDER_STATUS"),
  search: z.string().trim().max(191).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const getAuditTrail = async (req, res) => {
  try {
    const query = listAuditQuerySchema.parse(req.query);
    const { items, total } =
      query.type === "INVENTORY"
        ? await auditService.getInventoryAudit(query)
        : await auditService.getOrderStatusAudit(query);

    return res.status(200).json({
      success: true,
      message: "Audit trail retrieved successfully.",
      type: query.type,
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
