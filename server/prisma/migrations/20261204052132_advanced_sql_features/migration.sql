-- CreateTable
CREATE TABLE `order_status_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `fromStatus` ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED') NULL,
    `toStatus` ENUM('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED') NOT NULL,
    `changedBy` INTEGER NULL,
    `changedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_status_logs_orderId_idx`(`orderId`),
    INDEX `order_status_logs_changedAt_idx`(`changedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `order_status_logs` ADD CONSTRAINT `order_status_logs_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_logs` ADD CONSTRAINT `order_status_logs_changedBy_fkey` FOREIGN KEY (`changedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================
-- Advanced SQL features used by the application
-- ============================================================

-- Function: keeps the shipping-fee rule in one database place.
DROP FUNCTION IF EXISTS `fn_shipping_fee`;
CREATE FUNCTION `fn_shipping_fee`(p_subtotal DECIMAL(10, 2))
RETURNS DECIMAL(10, 2)
DETERMINISTIC
RETURN IF(p_subtotal >= 1500.00, 0.00, 100.00);

-- View: daily sales totals for the database-insights page.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_sales_daily` AS
SELECT
    DATE(`createdAt`) AS `saleDate`,
    COUNT(*) AS `orderCount`,
    SUM(`totalAmount`) AS `grossSales`
FROM `orders`
WHERE `status` <> 'CANCELLED'
GROUP BY DATE(`createdAt`);

-- View: units and revenue per variant, excluding cancelled orders.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_product_sales` AS
SELECT
    oi.`variantId` AS `variantId`,
    oi.`sku` AS `sku`,
    oi.`productName` AS `productName`,
    SUM(oi.`quantity`) AS `unitsSold`,
    SUM(oi.`lineTotal`) AS `revenue`
FROM `order_items` oi
INNER JOIN `orders` o ON o.`id` = oi.`orderId`
WHERE o.`status` <> 'CANCELLED'
GROUP BY oi.`variantId`, oi.`sku`, oi.`productName`;

-- View: per-customer order and delivered-spend summary.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_customer_order_stats` AS
SELECT
    u.`id` AS `userId`,
    u.`name` AS `name`,
    u.`email` AS `email`,
    COUNT(o.`id`) AS `totalOrders`,
    COALESCE(SUM(CASE WHEN o.`status` = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS `deliveredOrders`,
    COALESCE(SUM(CASE WHEN o.`status` = 'DELIVERED' THEN o.`totalAmount` ELSE 0 END), 0) AS `deliveredSpend`
FROM `users` u
LEFT JOIN `orders` o ON o.`userId` = u.`id`
WHERE u.`role` = 'CUSTOMER'
GROUP BY u.`id`, u.`name`, u.`email`;

-- View: low-stock variants for the admin insights page.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_low_stock` AS
SELECT
    pv.`id` AS `variantId`,
    pv.`sku` AS `sku`,
    pv.`size` AS `size`,
    pv.`color` AS `color`,
    pv.`stock` AS `stock`,
    p.`name` AS `productName`
FROM `product_variants` pv
INNER JOIN `products` p ON p.`id` = pv.`productId`
WHERE pv.`stock` <= 5
ORDER BY pv.`stock` ASC;

-- View: verifies the database function against the stored order totals.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `vw_order_financials` AS
SELECT
    o.`id` AS `orderId`,
    o.`orderNumber` AS `orderNumber`,
    o.`status` AS `status`,
    o.`subtotal` AS `subtotal`,
    o.`shippingFee` AS `shippingFee`,
    `fn_shipping_fee`(o.`subtotal`) AS `expectedShippingFee`,
    o.`totalAmount` AS `totalAmount`,
    (o.`subtotal` + o.`shippingFee`) AS `expectedTotal`,
    CASE
        WHEN o.`shippingFee` = `fn_shipping_fee`(o.`subtotal`)
         AND o.`totalAmount` = (o.`subtotal` + o.`shippingFee`)
        THEN 1 ELSE 0
    END AS `isConsistent`
FROM `orders` o;

-- Stored procedure: one result set for the admin database-insights page.
DROP PROCEDURE IF EXISTS `sp_sales_summary`;
CREATE PROCEDURE `sp_sales_summary`(IN p_days INT)
SELECT
    COUNT(*) AS `totalOrders`,
    COALESCE(SUM(CASE WHEN `status` <> 'CANCELLED' THEN `totalAmount` ELSE 0 END), 0) AS `grossSales`,
    COALESCE(SUM(CASE WHEN `status` = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS `deliveredOrders`,
    COALESCE(SUM(CASE WHEN `status` = 'DELIVERED' THEN `totalAmount` ELSE 0 END), 0) AS `deliveredRevenue`,
    COUNT(DISTINCT `userId`) AS `uniqueCustomers`
FROM `orders`
WHERE `createdAt` >= DATE_SUB(CURDATE(), INTERVAL p_days DAY);

-- Trigger: every new order starts its status history.
DROP TRIGGER IF EXISTS `trg_orders_status_insert`;
CREATE TRIGGER `trg_orders_status_insert`
AFTER INSERT ON `orders`
FOR EACH ROW
INSERT INTO `order_status_logs` (`orderId`, `fromStatus`, `toStatus`, `changedBy`, `changedAt`)
VALUES (NEW.`id`, NULL, NEW.`status`, NEW.`userId`, NOW(3));

-- Trigger: every status change is audited automatically.
-- The application sets @app_actor_id inside the same transaction.
DROP TRIGGER IF EXISTS `trg_orders_status_update`;
CREATE TRIGGER `trg_orders_status_update`
AFTER UPDATE ON `orders`
FOR EACH ROW
INSERT INTO `order_status_logs` (`orderId`, `fromStatus`, `toStatus`, `changedBy`, `changedAt`)
SELECT NEW.`id`, OLD.`status`, NEW.`status`, @app_actor_id, NOW(3)
FROM DUAL
WHERE OLD.`status` <> NEW.`status`;
