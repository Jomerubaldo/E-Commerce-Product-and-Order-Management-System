import { z } from "zod";
import * as reportService from "../services/reportService.js";
import { handleError } from "../utils/helpers.js";

const reportQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
});

export const getDashboardSummary = async (req, res) => {
  try {
    const summary = await reportService.getDashboardSummary();

    return res.status(200).json({
      success: true,
      message: "Dashboard summary retrieved successfully.",
      data: summary,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getSalesTrend = async (req, res) => {
  try {
    const { days } = reportQuerySchema.parse(req.query);
    const trend = await reportService.getSalesTrend({ days });

    return res.status(200).json({
      success: true,
      message: "Sales trend retrieved successfully.",
      data: trend,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getSalesReport = async (req, res) => {
  try {
    const { days } = reportQuerySchema.parse(req.query);
    const report = await reportService.getSalesReport({ days });

    return res.status(200).json({
      success: true,
      message: "Sales report retrieved successfully.",
      data: report,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const exportSalesReport = async (req, res) => {
  try {
    const { days } = reportQuerySchema.parse(req.query);
    const report = await reportService.getSalesReport({ days });
    const csv = `\uFEFF${reportService.exportSalesReportCsv(report)}`;
    const filename = `jcm-sales-report_${report.range.from}_to_${report.range.to}.csv`;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(csv);
  } catch (error) {
    return handleError(res, error);
  }
};
