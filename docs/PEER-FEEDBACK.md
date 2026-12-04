# Peer-Feedback Integration

> **Status: template ready — actual checkpoint feedback still needs to be pasted
> in.** The project brief asks for peer feedback from the design checkpoint. The
> feedback itself is not in the repository, so this document does **not** invent
> comments, names, or dates. Fill the “Feedback received” column with the real
> notes from your group's checkpoint record, then map each item to the change and
> evidence below.

---

## 1. Why this document exists

The rubric rewards evidence that feedback was **received, evaluated, and acted
on**, not just collected. For each feedback item, this document records:

1. what was said,
2. whether it was accepted or declined,
3. what changed in the system,
4. where the change can be verified,
5. who verified it.

---

## 2. How to complete it

1. Open your checkpoint notes / peer-review form.
2. Copy each comment into the **Feedback received** column, word for word where
   possible.
3. Mark the decision: `Accepted`, `Partially accepted`, or `Declined`.
4. Link the change to a file, migration, endpoint, or screenshot.
5. Add the date and the initials of the person who checked it.
6. Delete rows you did not receive. Do not fill gaps with guessed feedback.

### Status legend

| Status | Meaning |
| --- | --- |
| `Done` | Change is implemented and verified. |
| `In progress` | Change is being implemented. |
| `Planned` | Accepted, but scheduled after the final demo. |
| `Declined` | Reviewed and intentionally not changed; reason recorded. |

---

## 3. Feedback log

Replace the example rows below with the actual checkpoint feedback.

| # | Feedback received (verbatim) | Source / date | Decision | Change made | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | _Paste feedback item 1_ | _Peer / section / date_ | Accepted | _What changed_ | _File, migration, endpoint, or screenshot_ | Done |
| 2 | _Paste feedback item 2_ | _Peer / section / date_ | Partially accepted | _What changed and what did not_ | _Evidence_ | In progress |
| 3 | _Paste feedback item 3_ | _Peer / section / date_ | Declined | _Reason for declining_ | _Design note_ | Declined |

---

## 4. Known system improvements available for mapping

These are real changes already in the repository. They are **not** presented as
peer feedback; they are candidate evidence you can attach to a feedback item if
the checkpoint comment matches.

| Area | Improvement already implemented | Evidence |
| --- | --- | --- |
| Order cancellation | Customers can cancel only while `PENDING`; stock is restored, a `RETURN` movement is written, and payments become `REFUNDED`/`CANCELLED`. | `server/src/services/orderService.js`, `docs/QA-CHECKLIST.md` |
| Stock safety | Checkout uses a conditional `updateMany({ where: { stock: { gte: quantity } } })` inside a transaction to prevent overselling. | `server/src/services/orderService.js` |
| Audit trail | Order status changes are written by database triggers into `order_status_logs`, with the actor recorded. | `server/prisma/migrations/20261204052132_advanced_sql_features/migration.sql`, `client/src/pages/admin/Orders.jsx` |
| Reports | Admin sales report with period filter, daily revenue chart, top products, payment mix, and low-stock list. | `client/src/pages/admin/Reports.jsx`, `server/src/services/reportService.js` |
| Advanced SQL | Views, a function, a stored procedure, subqueries, and triggers are integrated into checkout and the Database Insights page. | `docs/ADVANCED-SQL.md`, `client/src/pages/admin/DatabaseInsights.jsx` |
| Database security | Runtime, reporting, and migration accounts use least privilege; audit rows are append-only. | `server/scripts/setupDatabaseSecurity.js`, `docs/DATABASE-SECURITY.md` |
| Validation | Zod schemas validate bodies, params, and query strings; errors use a consistent envelope. | `server/src/controllers/`, `server/src/utils/helpers.js` |
| Pagination | Server-side pagination and debounced search on products, orders, users, inventory, and reviews. | `server/src/utils/pagination.js`, admin pages |
| Performance | Route-level code splitting with `React.lazy`; entry bundle reduced. | `client/src/App.jsx`, build output |
| UX | Dark mode, loading skeletons, image fallbacks, empty states, and responsive admin layout. | `client/src/components/`, `client/src/pages/` |
| Documentation | ERD, data dictionary, normalization, advanced SQL, security, and demo talk track. | `docs/` |

---

## 5. Example of a completed mapping

This example is illustrative only. Replace it with a real comment.

| # | Feedback received | Source / date | Decision | Change made | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | “The order status changes are not traceable; we cannot tell who changed an order or when.” | Checkpoint 2, peer reviewer A, 2026-11-14 | Accepted | Added `order_status_logs`, two triggers, actor capture, an admin status-history panel, and an audit table on the insights page. | `20261204052132_advanced_sql_features/migration.sql`; Admin → Orders → Status history; Admin → Database insights → Status audit trail | Done |

What makes this mapping strong:

- the comment is quoted, not paraphrased into something vague;
- the decision is explicit;
- the change is concrete and points to a file;
- the evidence is something the professor can click or run;
- the status is honest.

---

## 6. Declined feedback

If a suggestion was reviewed but not implemented, record why. Examples of valid
reasons:

- it conflicts with a course constraint (for example, real payment processing is
  out of scope because payments are demo-only);
- it would add a dependency without enough time to test it;
- it duplicates an existing feature;
- it would weaken security or data integrity.

| # | Feedback | Decision | Reason | Alternative / future work |
| --- | --- | --- | --- | --- |
| 1 | _Paste item_ | Declined | _Reason_ | _What was done instead_ |

---

## 7. Sign-off

| Role | Name | Date | Signature |
| --- | --- | --- | --- |
| Student / developer | | | |
| Peer reviewer | | | |
| Instructor | | | |

---

## 8. Presentation sentence

Use one sentence like this during the demo:

> “These are the comments from our design checkpoint. We accepted the ones about
> traceability and stock safety, implemented them in these files, and verified
> them with these tests. This one we declined because real payment processing is
> outside the project scope; we kept the demo payment flow instead.”

That sentence shows the rubric's actual requirement: feedback changed the
system, and the team can explain the decision.
