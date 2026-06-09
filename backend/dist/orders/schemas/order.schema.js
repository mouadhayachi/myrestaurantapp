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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderSchema = exports.Order = exports.OrderItem = exports.StatusLog = exports.CourseCategory = exports.CourseStatus = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const order_enums_1 = require("../enums/order.enums");
var CourseStatus;
(function (CourseStatus) {
    CourseStatus["PENDING"] = "pending";
    CourseStatus["PREPARING"] = "preparing";
    CourseStatus["READY"] = "ready";
    CourseStatus["SERVED"] = "served";
})(CourseStatus || (exports.CourseStatus = CourseStatus = {}));
var CourseCategory;
(function (CourseCategory) {
    CourseCategory["STARTER"] = "starter";
    CourseCategory["MAIN"] = "main";
    CourseCategory["DESSERT"] = "dessert";
    CourseCategory["BEVERAGE"] = "beverage";
    CourseCategory["EXPERIENCE"] = "experience";
})(CourseCategory || (exports.CourseCategory = CourseCategory = {}));
let StatusLog = class StatusLog {
    status;
    timestamp;
};
exports.StatusLog = StatusLog;
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: Object.values(order_enums_1.ItemStatus) }),
    __metadata("design:type", String)
], StatusLog.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: Date.now }),
    __metadata("design:type", Date)
], StatusLog.prototype, "timestamp", void 0);
exports.StatusLog = StatusLog = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], StatusLog);
let OrderItem = class OrderItem {
    productId;
    name;
    quantity;
    selectedSize;
    selectedAdditions;
    calculatedPrice;
    courseCategory;
    status;
    statusHistory;
    cookingDurationSeconds;
};
exports.OrderItem = OrderItem;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Product', required: true }),
    __metadata("design:type", mongoose_2.Types.ObjectId)
], OrderItem.prototype, "productId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], OrderItem.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 1 }),
    __metadata("design:type", Number)
], OrderItem.prototype, "quantity", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: false }),
    __metadata("design:type", String)
], OrderItem.prototype, "selectedSize", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], OrderItem.prototype, "selectedAdditions", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], OrderItem.prototype, "calculatedPrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: Object.values(CourseCategory) }),
    __metadata("design:type", String)
], OrderItem.prototype, "courseCategory", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: Object.values(order_enums_1.ItemStatus), default: order_enums_1.ItemStatus.PENDING }),
    __metadata("design:type", String)
], OrderItem.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [StatusLog], default: [] }),
    __metadata("design:type", Array)
], OrderItem.prototype, "statusHistory", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: false }),
    __metadata("design:type", Number)
], OrderItem.prototype, "cookingDurationSeconds", void 0);
exports.OrderItem = OrderItem = __decorate([
    (0, mongoose_1.Schema)()
], OrderItem);
let Order = class Order extends mongoose_2.Document {
    branchId;
    tableId;
    reservationId;
    items;
    totalAmount;
    status;
    billingStatus;
    courseProgression;
    completedAt;
    closedAt;
};
exports.Order = Order;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Branch', required: true }),
    __metadata("design:type", mongoose_2.Types.ObjectId)
], Order.prototype, "branchId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Table', required: true }),
    __metadata("design:type", mongoose_2.Types.ObjectId)
], Order.prototype, "tableId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Reservation', required: false, unique: true, sparse: true }),
    __metadata("design:type", mongoose_2.Types.ObjectId)
], Order.prototype, "reservationId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [OrderItem], required: true }),
    __metadata("design:type", Array)
], Order.prototype, "items", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Order.prototype, "totalAmount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: Object.values(order_enums_1.OrderStatus), default: order_enums_1.OrderStatus.PENDING }),
    __metadata("design:type", String)
], Order.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: Object.values(order_enums_1.BillingStatus), default: order_enums_1.BillingStatus.UNPAID }),
    __metadata("design:type", String)
], Order.prototype, "billingStatus", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        type: Object,
        default: {
            starters: CourseStatus.PENDING,
            mains: CourseStatus.PENDING,
            desserts: CourseStatus.PENDING,
            experience: CourseStatus.PENDING
        }
    }),
    __metadata("design:type", Object)
], Order.prototype, "courseProgression", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: false }),
    __metadata("design:type", Date)
], Order.prototype, "completedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: false }),
    __metadata("design:type", Date)
], Order.prototype, "closedAt", void 0);
exports.Order = Order = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], Order);
exports.OrderSchema = mongoose_1.SchemaFactory.createForClass(Order);
//# sourceMappingURL=order.schema.js.map