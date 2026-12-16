import "dotenv/config";
import mariadb from "mariadb";

/**
 * Creates the least-privilege database accounts used by the application.
 *
 * Run this once as a database administrator after the migrations:
 *   npm run db:security
 *
 * Accounts:
 *   jcm_app      - runtime application user: DML only, no DDL.
 *   jcm_report   - read-only reporting user: SELECT on reporting views only.
 *   jcm_migrator - migration user: DDL on the application database.
 *
 * Passwords come from the environment. The defaults below are for the local
 * school demo only; override them for any shared or production database.
 */

const database = process.env.DATABASE_NAME || "E-Commerce-System";
const host = process.env.DATABASE_HOST || "localhost";
const port = Number(process.env.DATABASE_PORT || 3306);

const adminUser = process.env.DATABASE_ROOT_USER || "root";
const adminPassword =
  process.env.DATABASE_ROOT_PASSWORD ?? process.env.DATABASE_PASSWORD ?? "";

const appUser = "jcm_app";
const appPassword = process.env.DATABASE_APP_PASSWORD || "jcm_app_dev_2026";

const reportUser = "jcm_report";
const reportPassword =
  process.env.DATABASE_REPORT_PASSWORD || "jcm_report_dev_2026";

const migratorUser = "jcm_migrator";
const migratorPassword =
  process.env.DATABASE_MIGRATOR_PASSWORD || "jcm_migrator_dev_2026";

const REPORTING_VIEWS = [
  "vw_sales_daily",
  "vw_product_sales",
  "vw_customer_order_stats",
  "vw_low_stock",
  "vw_order_financials",
  "vw_status_history",
  "vw_inactive_products",
];

const quote = (identifier) => `\`${String(identifier).replaceAll("`", "``")}\``;

const account = (user) => `'${user}'@'localhost'`;

const run = async (connection, sql) => {
  await connection.query(sql);
};

const main = async () => {
  const connection = await mariadb.createConnection({
    host,
    port,
    user: adminUser,
    password: adminPassword,
    database,
    multipleStatements: false,
    allowPublicKeyRetrieval: true,
  });

  try {
    console.log(`Configuring database security on ${database}@${host}:${port}`);

    // MySQL with binary logging enabled requires this setting before a
    // non-SUPER migration user can create stored functions or triggers.
    // It is a development convenience; production should configure it in
    // my.cnf instead of granting SUPER to the migration account.
    try {
      await run(connection, "SET GLOBAL log_bin_trust_function_creators = 1");
    } catch (error) {
      console.warn(
        `Could not set log_bin_trust_function_creators (${error.code}). ` +
          "Apply the migrations as an administrator or set it in my.cnf.",
      );
    }

    // 1. Create the accounts (idempotent), then always set the demo password.
    for (const [user, password] of [
      [appUser, appPassword],
      [reportUser, reportPassword],
      [migratorUser, migratorPassword],
    ]) {
      await run(
        connection,
        `CREATE USER IF NOT EXISTS ${account(user)} IDENTIFIED BY '${password}'`,
      );
      await run(
        connection,
        `ALTER USER ${account(user)} IDENTIFIED BY '${password}'`,
      );
      await run(connection, `REVOKE ALL PRIVILEGES, GRANT OPTION FROM ${account(user)}`);
    }

    // 2. Runtime user: DML on the application tables, nothing else.
    const tables = await connection.query(
      `SELECT TABLE_NAME AS name
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'
       ORDER BY TABLE_NAME`,
      [database],
    );
    const tableNames = new Set(tables.map((table) => table.name));

    const viewRows = await connection.query(
      `SELECT TABLE_NAME AS name
       FROM information_schema.VIEWS
       WHERE TABLE_SCHEMA = ?`,
      [database],
    );
    const existingViews = new Set(viewRows.map((view) => view.name));

    const routineRows = await connection.query(
      `SELECT ROUTINE_NAME AS name, ROUTINE_TYPE AS type
       FROM information_schema.ROUTINES
       WHERE ROUTINE_SCHEMA = ?`,
      [database],
    );
    const existingRoutines = new Set(
      routineRows.map((routine) => `${routine.type}:${routine.name}`),
    );

    const skipped = [];

    for (const { name } of tables) {
      if (name === "_prisma_migrations") {
        // The runtime never needs to change migration history.
        await run(
          connection,
          `GRANT SELECT ON ${quote(database)}.${quote(name)} TO ${account(appUser)}`,
        );
        continue;
      }

      if (name === "order_status_logs") {
        // Audit rows are append-only for the application: it can read and
        // insert them, but not update or delete them.
        await run(
          connection,
          `GRANT SELECT, INSERT ON ${quote(database)}.${quote(name)} TO ${account(appUser)}`,
        );
        continue;
      }

      await run(
        connection,
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ${quote(database)}.${quote(name)} TO ${account(appUser)}`,
      );
    }

    // Checkout calls the database function that owns the shipping-fee rule.
    if (existingRoutines.has("FUNCTION:fn_shipping_fee")) {
      await run(
        connection,
        `GRANT EXECUTE ON FUNCTION ${quote(database)}.fn_shipping_fee TO ${account(appUser)}`,
      );
    } else {
      skipped.push("fn_shipping_fee");
    }

    // Deliberate GRANT + REVOKE demo: prove that the audit table stays
    // append-only even if someone temporarily widens the grant.
    if (tableNames.has("order_status_logs")) {
      await run(
        connection,
        `GRANT DELETE ON ${quote(database)}.order_status_logs TO ${account(appUser)}`,
      );
      await run(
        connection,
        `REVOKE DELETE ON ${quote(database)}.order_status_logs FROM ${account(appUser)}`,
      );
    }

    // 3. Reporting user: only the views and the stored procedure.
    for (const view of REPORTING_VIEWS) {
      if (!existingViews.has(view)) {
        skipped.push(view);
        continue;
      }

      await run(
        connection,
        `GRANT SELECT ON ${quote(database)}.${quote(view)} TO ${account(reportUser)}`,
      );
    }

    if (existingRoutines.has("PROCEDURE:sp_sales_summary")) {
      await run(
        connection,
        `GRANT EXECUTE ON PROCEDURE ${quote(database)}.sp_sales_summary TO ${account(reportUser)}`,
      );
    } else {
      skipped.push("sp_sales_summary");
    }

    // Keep the reporting account able to run the shipping-fee checks.
    if (existingRoutines.has("FUNCTION:fn_shipping_fee")) {
      await run(
        connection,
        `GRANT EXECUTE ON FUNCTION ${quote(database)}.fn_shipping_fee TO ${account(reportUser)}`,
      );
    }

    // 4. Migration user: DDL on the application database and the fixed shadow
    // database used by `prisma migrate dev`. No global DDL is required.
    await run(
      connection,
      `GRANT ALL PRIVILEGES ON ${quote(database)}.* TO ${account(migratorUser)}`,
    );

    const shadowUrl = process.env.SHADOW_DATABASE_URL;
    const shadowDatabase =
      process.env.SHADOW_DATABASE_NAME ||
      (shadowUrl ? new URL(shadowUrl).pathname.replace(/^\//, "") : "jcm_shadow");

    await run(
      connection,
      `CREATE DATABASE IF NOT EXISTS ${quote(shadowDatabase)}`,
    );
    await run(
      connection,
      `GRANT ALL PRIVILEGES ON ${quote(shadowDatabase)}.* TO ${account(migratorUser)}`,
    );

    await run(connection, "FLUSH PRIVILEGES");

    console.log("Database accounts configured:");
    console.log(`  ${appUser}      runtime DML (no DDL, append-only audit log)`);
    console.log(`  ${reportUser}   SELECT on ${REPORTING_VIEWS.length} views + procedure`);
    console.log(`  ${migratorUser} DDL for Prisma migrations`);
    console.log("Passwords are read from DATABASE_*_PASSWORD environment variables.");

    if (skipped.length > 0) {
      console.log("");
      console.log(
        `Not created yet: ${skipped.join(", ")}. ` +
          "Run `npx prisma migrate dev` and then `npm run db:security` again.",
      );
    }
  } finally {
    await connection.end();
  }
};

main().catch((error) => {
  console.error("Database security setup failed:", error.message);
  process.exit(1);
});
