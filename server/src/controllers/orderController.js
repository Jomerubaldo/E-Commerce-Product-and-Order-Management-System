import { z } from "zod";
import * as orderService from "../services/orderService.js";
import { handleError, parseIdParam } from "../utils/helpers.js";

const paymentMethodSchema = z.enum(["COD", "GCASH"]);

const checkoutSchema = z.object({
  addressId: z.coerce.number().int().positive(),
  paymentMethod: paymentMethodSchema,
  shippingFee: z.coerce.number().nonnegative().optional(),
});

const orderStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
]);

const updateStatusSchema = z.object({
  status: orderStatusSchema,
});

export const createOrder = async (req, res) => {
  try {
    const data = checkoutSchema.parse(req.body);
    const order = await orderService.checkout(req.user.id, data);

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllOrders = async (req, res) => {
  try {
    const orders = await orderService.getAllOrders(req.user);

    return res.status(200).json({
      success: true,
      message: "Orders retrieved successfully.",
      data: orders,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getOrderById = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const order = await orderService.getOrderById(id, req.user);

    return res.status(200).json({
      success: true,
      message: "Order retrieved successfully.",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateOrderStatus = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const { status } = updateStatusSchema.parse(req.body);
    const order = await orderService.updateOrderStatus(
      id,
      status,
      req.user.id,
    );

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteOrder = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const order = await orderService.deleteOrder(id);

    return res.status(200).json({
      success: true,
      message: "Order deleted successfully.",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
