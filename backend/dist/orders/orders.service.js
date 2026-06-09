"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdersService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const order_schema_1 = require("./schemas/order.schema");
const product_schema_1 = require("../products/schemas/product.schema");
const order_enums_1 = require("./enums/order.enums");
const redis_service_1 = require("../redis/redis.service");
let OrdersService = class OrdersService {
    orderModel;
    productModel;
    redisService;
    constructor(orderModel, productModel, redisService) {
        this.orderModel = orderModel;
        this.productModel = productModel;
        this.redisService = redisService;
    }
    async createOrder(createOrderDto) {
        const { branchId, tableId, reservationId, items } = createOrderDto;
        if (!items || !Array.isArray(items) || items.length === 0) {
            throw new common_1.BadRequestException('Order failed: You must provide an array of items.');
        }
        if (reservationId) {
            const existingOrder = await this.orderModel.findOne({ reservationId });
            if (existingOrder) {
                throw new common_1.BadRequestException('An order is already active for this reservation.');
            }
        }
        const today = new Date().toISOString().split('T')[0];
        let totalAmount = 0;
        const processedItems = [];
        for (const itemDto of items) {
            const product = await this.productModel.findById(itemDto.productId);
            if (!product)
                throw new common_1.NotFoundException(`Product with ID ${itemDto.productId} not found.`);
            const branchData = product.branchAvailability.find((b) => b.branchId.toString() === branchId);
            if (!branchData || !branchData.isAvailable)
                throw new common_1.BadRequestException(`'${product.name}' is not available at this location.`);
            let todayStockIndex = branchData.specificDateStock.findIndex(s => s.date === today);
            let currentStock = todayStockIndex >= 0 ? branchData.specificDateStock[todayStockIndex].quantity : branchData.defaultDailyQuantity;
            if (currentStock < itemDto.quantity)
                throw new common_1.BadRequestException(`Only ${currentStock} portions of '${product.name}' left today.`);
            let itemBasePrice = product.standardPrice;
            if (itemDto.selectedSize) {
                const sizeData = product.sizes.find(s => s.name === itemDto.selectedSize);
                if (sizeData)
                    itemBasePrice = sizeData.price;
            }
            let additionsPrice = 0;
            if (itemDto.selectedAdditions && itemDto.selectedAdditions.length > 0) {
                for (const addName of itemDto.selectedAdditions) {
                    const addData = product.additions.find(a => a.name === addName);
                    if (addData)
                        additionsPrice += addData.extraPrice;
                }
            }
            const calculatedPrice = (itemBasePrice + additionsPrice) * itemDto.quantity;
            totalAmount += calculatedPrice;
            if (todayStockIndex >= 0) {
                branchData.specificDateStock[todayStockIndex].quantity -= itemDto.quantity;
            }
            else {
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
                status: order_enums_1.ItemStatus.PENDING,
                statusHistory: [{ status: order_enums_1.ItemStatus.PENDING, timestamp: new Date() }]
            });
        }
        const orderPayload = {
            branchId,
            tableId,
            items: processedItems,
            totalAmount,
            status: order_enums_1.OrderStatus.IN_PROGRESS,
            billingStatus: order_enums_1.BillingStatus.UNPAID,
        };
        if (reservationId) {
            orderPayload.reservationId = reservationId;
        }
        const newOrder = new this.orderModel(orderPayload);
        return await newOrder.save();
    }
    async createBulkOrders(createOrderDtos) {
        const results = [];
        for (const dto of createOrderDtos) {
            try {
                const savedOrder = await this.createOrder(dto);
                results.push({ success: true, order: savedOrder });
            }
            catch (error) {
                results.push({ success: false, error: error.message, payload: dto });
            }
        }
        return results;
    }
    async updateItemStatus(orderId, itemId, newStatus) {
        const order = await this.orderModel.findById(orderId);
        if (!order)
            throw new common_1.NotFoundException(`Order with ID ${orderId} not found.`);
        let item = order.items.find((i) => i._id && i._id.toString() === itemId);
        let itemIndex = item ? order.items.indexOf(item) : -1;
        if (!item) {
            const index = parseInt(itemId, 10);
            if (!isNaN(index) && index >= 0 && index < order.items.length) {
                item = order.items[index];
                itemIndex = index;
            }
        }
        if (!item || itemIndex === -1)
            throw new common_1.NotFoundException(`Item '${itemId}' not found in order '${orderId}'.`);
        const resolvedItemId = item._id ? item._id.toString() : String(itemIndex);
        const now = new Date();
        let cookingSeconds = null;
        if (newStatus === order_enums_1.ItemStatus.PREPARING) {
            await this.redisService.recordCookingStart(orderId, resolvedItemId);
        }
        else if (newStatus === order_enums_1.ItemStatus.READY) {
            cookingSeconds = await this.redisService.finalizeCookingTimer(orderId, resolvedItemId);
        }
        const itemSetFields = {
            [`items.${itemIndex}.status`]: newStatus,
        };
        if (cookingSeconds !== null) {
            itemSetFields[`items.${itemIndex}.cookingDurationSeconds`] = cookingSeconds;
        }
        await this.orderModel.updateOne({ _id: orderId }, {
            $set: itemSetFields,
            $push: { [`items.${itemIndex}.statusHistory`]: { status: newStatus, timestamp: now } },
        });
        const updated = await this.orderModel.findById(orderId);
        if (!updated)
            return;
        const allPrepared = updated.items.every((i) => i.status === order_enums_1.ItemStatus.READY || i.status === order_enums_1.ItemStatus.SERVED);
        const allServed = updated.items.every((i) => i.status === order_enums_1.ItemStatus.SERVED);
        const topLevelUpdate = {};
        if (allServed) {
            topLevelUpdate.status = order_enums_1.OrderStatus.COMPLETED;
        }
        else {
            topLevelUpdate.status = order_enums_1.OrderStatus.IN_PROGRESS;
        }
        if (allPrepared && !updated.completedAt) {
            topLevelUpdate.completedAt = now;
        }
        return this.orderModel.findByIdAndUpdate(orderId, { $set: topLevelUpdate }, { new: true });
    }
    async getKitchenOrders(branchId) {
        return this.orderModel
            .find({
            branchId,
            status: { $ne: order_enums_1.OrderStatus.COMPLETED }
        })
            .sort({ createdAt: 1 })
            .exec();
    }
    async closeOrder(orderId) {
        const order = await this.orderModel.findById(orderId);
        if (!order)
            throw new common_1.NotFoundException('Order not found');
        const allItemsServed = order.items.every((i) => i.status === order_enums_1.ItemStatus.SERVED);
        if (!allItemsServed) {
            throw new common_1.BadRequestException('Cannot close table: Not all items have been served.');
        }
        await this.redisService.clearOrderTimers(orderId);
        order.billingStatus = order_enums_1.BillingStatus.PAID;
        order.closedAt = new Date();
        return await order.save();
    }
    async forceCloseOrder(orderId) {
        const order = await this.orderModel.findById(orderId);
        if (!order)
            throw new common_1.NotFoundException('Order not found');
        await this.redisService.clearOrderTimers(orderId);
        order.status = order_enums_1.OrderStatus.COMPLETED;
        order.billingStatus = order_enums_1.BillingStatus.PAID;
        order.closedAt = new Date();
        return await order.save();
    }
    async findByTable(tableId) {
        return this.orderModel.find({ tableId, billingStatus: order_enums_1.BillingStatus.UNPAID }).exec();
    }
    async findAll() {
        return this.orderModel.find().exec();
    }
    async addItemsToOrder(orderId, addDto) {
        const { branchId, items } = addDto;
        const order = await this.orderModel.findById(orderId);
        if (!order)
            throw new common_1.NotFoundException(`Order ${orderId} not found.`);
        if (order.status === order_enums_1.OrderStatus.COMPLETED) {
            throw new common_1.BadRequestException('Cannot add items to a completed order.');
        }
        const today = new Date().toISOString().split('T')[0];
        const processedItems = [];
        let extraAmount = 0;
        for (const itemDto of items) {
            const product = await this.productModel.findById(itemDto.productId);
            if (!product)
                throw new common_1.NotFoundException(`Product ${itemDto.productId} not found.`);
            const branchData = product.branchAvailability.find((b) => b.branchId.toString() === branchId);
            if (!branchData || !branchData.isAvailable) {
                throw new common_1.BadRequestException(`'${product.name}' is not available at this location.`);
            }
            let todayStockIndex = branchData.specificDateStock.findIndex(s => s.date === today);
            let currentStock = todayStockIndex >= 0 ? branchData.specificDateStock[todayStockIndex].quantity : branchData.defaultDailyQuantity;
            if (currentStock < itemDto.quantity) {
                throw new common_1.BadRequestException(`Only ${currentStock} portions of '${product.name}' left today.`);
            }
            let itemBasePrice = product.standardPrice;
            if (itemDto.selectedSize) {
                const sizeData = product.sizes.find(s => s.name === itemDto.selectedSize);
                if (sizeData)
                    itemBasePrice = sizeData.price;
            }
            let additionsPrice = 0;
            for (const addName of (itemDto.selectedAdditions || [])) {
                const addData = product.additions.find(a => a.name === addName);
                if (addData)
                    additionsPrice += addData.extraPrice;
            }
            const calculatedPrice = (itemBasePrice + additionsPrice) * itemDto.quantity;
            extraAmount += calculatedPrice;
            if (todayStockIndex >= 0) {
                branchData.specificDateStock[todayStockIndex].quantity -= itemDto.quantity;
            }
            else {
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
                status: order_enums_1.ItemStatus.PENDING,
                statusHistory: [{ status: order_enums_1.ItemStatus.PENDING, timestamp: new Date() }],
            });
        }
        return this.orderModel.findByIdAndUpdate(orderId, {
            $push: { items: { $each: processedItems } },
            $inc: { totalAmount: extraAmount },
            $set: { status: order_enums_1.OrderStatus.IN_PROGRESS },
        }, { new: true });
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(order_schema_1.Order.name)),
    __param(1, (0, mongoose_1.InjectModel)(product_schema_1.Product.name)),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        redis_service_1.RedisService])
], OrdersService);
//# sourceMappingURL=orders.service.js.map