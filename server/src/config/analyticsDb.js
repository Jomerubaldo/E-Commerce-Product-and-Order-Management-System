import "dotenv/config";
import mariadb from "mariadb";

/**
 * Small dedicated pool for the Advanced SQL demo queries.
 *
 * Prisma is still the main data-access layer. This pool exists because MySQL
 * stored procedures use the text protocol, which Prisma's prepared-statement
 * adapter does not support for `CALL`.
 */
export const analyticsPool = mariadb.createPool({
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT || 3306),
  user: process.env.DATABASE_REPORT_USER || process.env.DATABASE_USER,
  password:
    process.env.DATABASE_REPORT_PASSWORD || process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  connectionLimit: 3,
  allowPublicKeyRetrieval: true,
});

export const closeAnalyticsPool = () => analyticsPool.end();
