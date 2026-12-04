# Documentation Index

| Document | What it covers |
| --- | --- |
| [DATABASE-DESIGN.md](DATABASE-DESIGN.md) | ERD, relationships, data dictionary, 1NF → 3NF, intentional snapshots |
| [ADVANCED-SQL.md](ADVANCED-SQL.md) | Views, function, stored procedure, triggers, subqueries, integration points |
| [DATABASE-SECURITY.md](DATABASE-SECURITY.md) | Least-privilege accounts, GRANT/REVOKE, authentication, authorization, SQL injection, auditing |
| [PEER-FEEDBACK.md](PEER-FEEDBACK.md) | Feedback log template and mapping to implemented changes |
| [DEMO-TALK-TRACK.md](DEMO-TALK-TRACK.md) | 12–15 minute professor demo script and Q&A |
| [QA-CHECKLIST.md](QA-CHECKLIST.md) | Manual acceptance checklist, including database checks |

## Quick commands

```bash
cd server

npm run db:security          # first run: create accounts + migrator grants
npx prisma migrate dev       # apply schema, views, routines, triggers
npm run db:security          # second run: grant views/routines to jcm_report
npm run db:verify-security   # 8 positive/negative privilege checks
npm run db:seed              # idempotent demo data
npm run dev                  # API on http://localhost:5000
```

## Key files

| Area | File |
| --- | --- |
| Schema | `server/prisma/schema.prisma` |
| Advanced SQL migration | `server/prisma/migrations/20261204052132_advanced_sql_features/migration.sql` |
| Reporting views migration | `server/prisma/migrations/20261204052439_report_views/migration.sql` |
| Security setup | `server/scripts/setupDatabaseSecurity.js` |
| Security verification | `server/scripts/verifyDatabaseSecurity.js` |
| Insights service | `server/src/services/advancedSqlService.js` |
| Insights endpoint | `server/src/routes/reportRoutes.js` (`GET /api/reports/database-insights`) |
| Insights page | `client/src/pages/admin/DatabaseInsights.jsx` |
| Checkout integration | `server/src/services/orderService.js` |
| Trigger-written audit UI | `client/src/pages/admin/Orders.jsx` |
