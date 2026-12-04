-- ============================================================
-- Reporting views used by the read-only reporting account.
--
-- The application user (jcm_app) reads these views through Prisma and the
-- insights endpoint. The reporting user (jcm_report) is granted SELECT only on
-- these views, never on the underlying tables.
-- ============================================================

-- View: order status changes with the actor name resolved.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_status_history` AS
SELECT
    osl.`id` AS `id`,
    osl.`orderId` AS `orderId`,
    o.`orderNumber` AS `orderNumber`,
    osl.`fromStatus` AS `fromStatus`,
    osl.`toStatus` AS `toStatus`,
    osl.`changedAt` AS `changedAt`,
    u.`name` AS `changedByName`
FROM `order_status_logs` osl
INNER JOIN `orders` o ON o.`id` = osl.`orderId`
LEFT JOIN `users` u ON u.`id` = osl.`changedBy`;

-- View: active products that have never appeared in an order.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_inactive_products` AS
SELECT
    p.`id` AS `id`,
    p.`name` AS `name`,
    p.`slug` AS `slug`,
    p.`status` AS `status`
FROM `products` p
WHERE p.`status` = 'ACTIVE'
  AND NOT EXISTS (
      SELECT 1
      FROM `product_variants` pv
      INNER JOIN `order_items` oi ON oi.`variantId` = pv.`id`
      WHERE pv.`productId` = p.`id`
  );
