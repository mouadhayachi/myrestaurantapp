import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order } from './schemas/order.schema';
import { Product } from '../products/schemas/product.schema';
import { ItemStatus, BillingStatus, OrderStatus } from './enums/order.enums';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<Order>,
    @InjectModel(Product.name) private productModel: Model<Product>,
  ) {}

  // RESTORED AND FULLY FUNCTIONAL
  async createOrder(createOrderDto: any) {
    const { branchId, tableId, reservationId, items } = createOrderDto;
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('Order failed: You must provide an array of items.');
    }

    if (reservationId) {
      const existingOrder = await this.orderModel.findOne({ reservationId });
      if (existingOrder) {
        throw new BadRequestException('An order is already active for this reservation.');
      }
    }

    const today = new Date().toISOString().split('T')[0]; 
    let totalAmount = 0;
    const processedItems = [];

    for (const itemDto of items) {
      const product = await this.productModel.findById(itemDto.productId);
      if (!product) throw new NotFoundException(`Product with ID ${itemDto.productId} not found.`);

      const branchData = product.branchAvailability.find((b) => b.branchId.toString() === branchId);
      if (!branchData || !branchData.isAvailable) throw new BadRequestException(`'${product.name}' is not available at this location.`);

      let todayStockIndex = branchData.specificDateStock.findIndex(s => s.date === today);
      let currentStock = todayStockIndex >= 0 ? branchData.specificDateStock[todayStockIndex].quantity : branchData.defaultDailyQuantity;
      if (currentStock < itemDto.quantity) throw new BadRequestException(`Only ${currentStock} portions of '${product.name}' left today.`);

      let itemBasePrice = product.standardPrice;
      if (itemDto.selectedSize) {
        const sizeData = product.sizes.find(s => s.name === itemDto.selectedSize);
        if (sizeData) itemBasePrice = sizeData.price; 
      }

      let additionsPrice = 0;
      if (itemDto.selectedAdditions && itemDto.selectedAdditions.length > 0) {
        for (const addName of itemDto.selectedAdditions) {
          const addData = product.additions.find(a => a.name === addName);
          if (addData) additionsPrice += addData.extraPrice;
        }
      }

      const calculatedPrice = (itemBasePrice + additionsPrice) * itemDto.quantity;
      totalAmount += calculatedPrice;

      // Deduct stock
      if (todayStockIndex >= 0) {
        branchData.specificDateStock[todayStockIndex].quantity -= itemDto.quantity;
      } else {
        branchData.specificDateStock.push({ date: today, quantity: branchData.defaultDailyQuantity - itemDto.quantity });
      }
      
      product.markModified('branchAvailability');
      await product.save();

      processedItems.push({
        productId: product._id,
        name: product.name, 
        quantity: itemDto.quantity,
        selectedSize: itemDto.selectedSize,
        selectedAdditions: itemDto.selectedAdditions,
        calculatedPrice: calculatedPrice,
        courseCategory: product.courseCategory,
        status: ItemStatus.PENDING,
        statusHistory: [{ status: ItemStatus.PENDING, timestamp: new Date() }] 
      });
    }

    // Safely build the payload so Mongoose doesn't crash on undefined reservationId
    const orderPayload: any = {
      branchId,
      tableId,
      items: processedItems,
      totalAmount,
      status: OrderStatus.IN_PROGRESS, 
      billingStatus: BillingStatus.UNPAID, 
    };

    if (reservationId) {
      orderPayload.reservationId = reservationId;
    }

    const newOrder = new this.orderModel(orderPayload);
    return await newOrder.save();
  }

  async createBulkOrders(createOrderDtos: any[]) {
    const results = [];
    for (const dto of createOrderDtos) {
      try {
        const savedOrder = await this.createOrder(dto);
        results.push({ success: true, order: savedOrder });
      } catch (error: any) {
        results.push({ success: false, error: error.message, payload: dto });
      }
    }
    return results;
  }

  async updateItemStatus(orderId: string, itemId: string, newStatus: ItemStatus) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException(`Order with ID ${orderId} not found.`);

    const item = order.items.find((i: any) => i._id.toString() === itemId);
    if (!item) throw new NotFoundException(`Item with ID ${itemId} not found in this order.`);

    item.status = newStatus;
    item.statusHistory.push({ status: newStatus, timestamp: new Date() });

    const allItemsPrepared = order.items.every((i) => 
      i.status === ItemStatus.READY || i.status === ItemStatus.SERVED
    );
    
    if (allItemsPrepared && !order.completedAt) {
      order.completedAt = new Date(); // Logs $T_3
    }

    const allItemsServed = order.items.every((i) => i.status === ItemStatus.SERVED);
    if (allItemsServed) {
      order.status = OrderStatus.COMPLETED;
    } else {
      order.status = OrderStatus.IN_PROGRESS;
    }

    order.markModified('items');
    return await order.save();
  }

  // KDS Query
  async getKitchenOrders(branchId: string) {
    return this.orderModel
      .find({
        branchId,
        status: { $ne: OrderStatus.COMPLETED }
      })
      .sort({ createdAt: 1 })
      .exec();
  }

  // Close table ($T_4)
  async closeOrder(orderId: string) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');

    const allItemsServed = order.items.every((i) => i.status === ItemStatus.SERVED);
    if (!allItemsServed) {
      throw new BadRequestException('Cannot close table: Not all items have been served.');
    }

    order.billingStatus = BillingStatus.PAID;
    order.closedAt = new Date(); 
    return await order.save();
  }

  async findByTable(tableId: string) {
    return this.orderModel.find({ tableId, billingStatus: BillingStatus.UNPAID }).exec();
  }

  async findAll() {
    return this.orderModel.find().exec();
  }
}