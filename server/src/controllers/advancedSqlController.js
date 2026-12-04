import { z } from "zod";
import * as advancedSqlService from "../services/advancedSqlService.js";
import { handleError } from "../utils/helpers.js";

const insightsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
});

/**
 * Admin-only endpoint that demonstrates the Advanced SQL objects used by the
 * system: views, a stored procedure, a function, subqueries, and trigger-written
 * audit rows.
 */
export const getDatabaseInsights = async (req, res) => {
  try {
    const { days } = insightsQuerySchema.parse(req.query);
    const insights = await advancedSqlService.getDatabaseInsights({ days });

    return res.status(200).json({
      success: true,
      message: "Database insights retrieved successfully.",
      data: insights,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
