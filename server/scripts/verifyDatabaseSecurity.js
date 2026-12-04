import "dotenv/config";
import mariadb from "mariadb";

/**
 * Verifies the least-privilege database accounts created by
 * `npm run db:security`.
 *
 * Expected results:
 *   jcm_app    can read/write business tables, cannot create tables, and cannot
 *              delete audit rows.
 *   jcm_report can read reporting views, cannot read base tables.
 */

const database = process.env.DATABASE_NAME || "E-Commerce-System";
const host = process.env.DATABASE_HOST || "localhost";
const port = Number(process.env.DATABASE_PORT || 3306);

const appUser = process.env.DATABASE_USER || "jcm_app";
const appPassword = process.env.DATABASE_PASSWORD || "jcm_app_dev_2026";
const reportUser = process.env.DATABASE_REPORT_USER || "jcm_report";
const reportPassword =
  process.env.DATABASE_REPORT_PASSWORD || "jcm_report_dev_2026";

const connect = (user, password) =>
  mariadb.createConnection({
    host,
    port,
    user,
    password,
    database,
    allowPublicKeyRetrieval: true,
  });

const isDenied = (error) =>
  [
    "ER_TABLEACCESS_DENIED_ERROR",
    "ER_DBACCESS_DENIED_ERROR",
    "ER_SPECIFIC_ACCESS_DENIED_ERROR",
    "ER_ACCESS_DENIED_ERROR",
  ].includes(error.code);

const check = async (label, fn, expectDenied) => {
  try {
    await fn();
    console.log(`${expectDenied ? "UNEXPECTED ALLOW" : "OK allowed  "}  ${label}`);
    return !expectDenied;
  } catch (error) {
    if (expectDenied && isDenied(error)) {
      console.log(`OK denied   ${label} (${error.code})`);
      return true;
    }

    console.log(`FAIL        ${label}: ${error.code} ${error.message}`);
    return false;
  }
};

const main = async () => {
  let passed = 0;
  let total = 0;

  const runCheck = async (label, fn, expectDenied) => {
    total += 1;
    if (await check(label, fn, expectDenied)) passed += 1;
  };

  const app = await connect(appUser, appPassword);
  try {
    await runCheck(
      "jcm_app SELECT users",
      () => app.query("SELECT COUNT(*) FROM users"),
      false,
    );
    await runCheck(
      "jcm_app CREATE TABLE (DDL)",
      () => app.query("CREATE TABLE security_probe (id INT)"),
      true,
    );
    await runCheck(
      "jcm_app DELETE order_status_logs",
      () => app.query("DELETE FROM order_status_logs WHERE id = -1"),
      true,
    );
    await runCheck(
      "jcm_app EXECUTE fn_shipping_fee",
      () => app.query("SELECT fn_shipping_fee(1000)"),
      false,
    );
  } finally {
    await app.end();
  }

  const report = await connect(reportUser, reportPassword);
  try {
    await runCheck(
      "jcm_report SELECT vw_sales_daily",
      () => report.query("SELECT * FROM vw_sales_daily LIMIT 1"),
      false,
    );
    await runCheck(
      "jcm_report CALL sp_sales_summary",
      () => report.query("CALL sp_sales_summary(?)", [30]),
      false,
    );
    await runCheck(
      "jcm_report SELECT users (base table)",
      () => report.query("SELECT COUNT(*) FROM users"),
      true,
    );
    await runCheck(
      "jcm_report UPDATE orders (write)",
      () => report.query("UPDATE orders SET status = status WHERE id = -1"),
      true,
    );
  } finally {
    await report.end();
  }

  console.log(`\n${passed}/${total} security checks passed.`);

  if (passed !== total) {
    process.exitCode = 1;
  }
};

main().catch((error) => {
  console.error("Security verification failed:", error.message);
  process.exit(1);
});
