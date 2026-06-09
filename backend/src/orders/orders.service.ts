import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order } from './schemas/order.schema';
import { Product } from '../products/schemas/product.schema';
import { ItemStatus, BillingStatus, OrderStatus } from './enums/order.enums';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<Order>,
    @InjectModel(Product.name) private productModel: Model<Product>,
    private readonly redisService: RedisService,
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
    // --- Step 1: read current order to resolve item index/id ---
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException(`Order with ID ${orderId} not found.`);

    // Primary: match by _id. Fallback: numeric index for legacy docs without _id.
    let item: any = order.items.find((i: any) => i._id && i._id.toString() === itemId);
    let itemIndex = item ? order.items.indexOf(item) : -1;

    if (!item) {
      const index = parseInt(itemId, 10);
      if (!isNaN(index) && index >= 0 && index < order.items.length) {
        item = order.items[index];
        itemIndex = index;
      }
    }
    if (!item || itemIndex === -1) throw new NotFoundException(`Item '${itemId}' not found in order '${orderId}'.`);

    const resolvedItemId: string = item._id ? (item._id as any).toString() : String(itemIndex);
    const now = new Date();

    // --- Step 2: Redis timing (non-atomic, safe to do before DB write) ---
    let cookingSeconds: number | null = null;
    if (newStatus === ItemStatus.PREPARING) {
      await this.redisService.recordCookingStart(orderId, resolvedItemId);
    } else if (newStatus === ItemStatus.READY) {
      cookingSeconds = await this.redisService.finalizeCookingTimer(orderId, resolvedItemId);
    }

    // --- Step 3: Atomic update of the single item using positional $ operator ---
    // This avoids loading the full doc and calling save(), eliminating VersionError
    // when multiple items are updated concurrently (e.g. handleCompleteOrder Promise.all).
    const itemSetFields: Record<string, any> = {
      [`items.${itemIndex}.status`]: newStatus,
    };
    if (cookingSeconds !== null) {
      itemSetFields[`items.${itemIndex}.cookingDurationSeconds`] = cookingSeconds;
    }

    await this.orderModel.updateOne(
      { _id: orderId },
      {
        $set: itemSetFields,
        $push: { [`items.${itemIndex}.statusHistory`]: { status: newStatus, timestamp: now } },
      },
    );

    // --- Step 4: Re-fetch the updated order to evaluate aggregate status ---
    const updated = await this.orderModel.findById(orderId);
    if (!updated) return;

    const allPrepared = updated.items.every((i) =>
      i.status === ItemStatus.READY || i.status === ItemStatus.SERVED,
    );
    const allServed = updated.items.every((i) => i.status === ItemStatus.SERVED);

    const topLevelUpdate: Record<string, any> = {};
    if (allServed) {
      topLevelUpdate.status = OrderStatus.COMPLETED;
    } else {
      topLevelUpdate.status = OrderStatus.IN_PROGRESS;
    }
    if (allPrepared && !updated.completedAt) {
      topLevelUpdate.completedAt = now; // T3: all items ready/served
    }

    return this.orderModel.findByIdAndUpdate(
      orderId,
      { $set: topLevelUpdate },
      { new: true },
    );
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

  // Close table (T4: customer pays / leaves)
  async closeOrder(orderId: string) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');

    const allItemsServed = order.items.every((i) => i.status === ItemStatus.SERVED);
    if (!allItemsServed) {
      throw new BadRequestException('Cannot close table: Not all items have been served.');
    }

    // Clean up any leftover Redis timer keys for this order
    await this.redisService.clearOrderTimers(orderId);

    order.billingStatus = BillingStatus.PAID;
    order.closedAt = new Date(); // T4: bill paid, table released
    return await order.save();
  }

  async forceCloseOrder(orderId: string) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    await this.redisService.clearOrderTimers(orderId);
    order.status = OrderStatus.COMPLETED;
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

  // Append new items to an existing in-progress order (e.g. second round of drinks)
  async addItemsToOrder(orderId: string, addDto: any) {
    const { branchId, items } = addDto;

    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException(`Order ${orderId} not found.`);
    if (order.status === OrderStatus.COMPLETED) {
      throw new BadRequestException('Cannot add items to a completed order.');
    }

    const today = new Date().toISOString().split('T')[0];
    const processedItems: any[] = [];
    let extraAmount = 0;

    for (const itemDto of items) {
      const product = await this.productModel.findById(itemDto.productId);
      if (!product) throw new NotFoundException(`Product ${itemDto.productId} not found.`);

      const branchData = product.branchAvailability.find((b) => b.branchId.toString() === branchId);
      if (!branchData || !branchData.isAvailable) {
        throw new BadRequestException(`'${product.name}' is not available at this location.`);
      }

      let todayStockIndex = branchData.specificDateStock.findIndex(s => s.date === today);
      let currentStock = todayStockIndex >= 0 ? branchData.specificDateStock[todayStockIndex].quantity : branchData.defaultDailyQuantity;
      if (currentStock < itemDto.quantity) {
        throw new BadRequestException(`Only ${currentStock} portions of '${product.name}' left today.`);
      }

      let itemBasePrice = product.standardPrice;
      if (itemDto.selectedSize) {
        const sizeData = product.sizes.find(s => s.name === itemDto.selectedSize);
        if (sizeData) itemBasePrice = sizeData.price;
      }
      let additionsPrice = 0;
      for (const addName of (itemDto.selectedAdditions || [])) {
        const addData = product.additions.find(a => a.name === addName);
        if (addData) additionsPrice += addData.extraPrice;
      }
      const calculatedPrice = (itemBasePrice + additionsPrice) * itemDto.quantity;
      extraAmount += calculatedPrice;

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
        calculatedPrice,
        courseCategory: product.courseCategory,
        status: ItemStatus.PENDING,
        statusHistory: [{ status: ItemStatus.PENDING, timestamp: new Date() }],
      });
    }

    return this.orderModel.findByIdAndUpdate(
      orderId,
      {
        $push: { items: { $each: processedItems } },
        $inc: { totalAmount: extraAmount },
        $set: { status: OrderStatus.IN_PROGRESS },
      },
      { new: true },
    );
  }
}