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
exports.ProductSchema = exports.Product = exports.BranchAvailability = exports.DailyStock = exports.ProductAddition = exports.ProductSize = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const order_schema_1 = require("../../orders/schemas/order.schema");
let ProductSize = class ProductSize {
    name;
    price;
};
exports.ProductSize = ProductSize;
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], ProductSize.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], ProductSize.prototype, "price", void 0);
exports.ProductSize = ProductSize = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], ProductSize);
let ProductAddition = class ProductAddition {
    name;
    extraPrice;
};
exports.ProductAddition = ProductAddition;
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], ProductAddition.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], ProductAddition.prototype, "extraPrice", void 0);
exports.ProductAddition = ProductAddition = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], ProductAddition);
let DailyStock = class DailyStock {
    date;
    quantity;
};
exports.DailyStock = DailyStock;
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], DailyStock.prototype, "date", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 0 }),
    __metadata("design:type", Number)
], DailyStock.prototype, "quantity", void 0);
exports.DailyStock = DailyStock = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], DailyStock);
let BranchAvailability = class BranchAvailability {
    branchId;
    isAvailable;
    defaultDailyQuantity;
    specificDateStock;
};
exports.BranchAvailability = BranchAvailability;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Branch', required: true }),
    __metadata("design:type", mongoose_2.Types.ObjectId)
], BranchAvailability.prototype, "branchId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], BranchAvailability.prototype, "isAvailable", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], BranchAvailability.prototype, "defaultDailyQuantity", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [DailyStock], default: [] }),
    __metadata("design:type", Array)
], BranchAvailability.prototype, "specificDateStock", void 0);
exports.BranchAvailability = BranchAvailability = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], BranchAvailability);
let Product = class Product extends mongoose_2.Document {
    name;
    standardPrice;
    imageUrl;
    courseCategory;
    sizes;
    additions;
    branchAvailability;
};
exports.Product = Product;
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Product.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], Product.prototype, "standardPrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        default: 'https://via.placeholder.com/150'
    }),
    __metadata("design:type", String)
], Product.prototype, "imageUrl", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: Object.values(order_schema_1.CourseCategory) }),
    __metadata("design:type", String)
], Product.prototype, "courseCategory", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [ProductSize], default: [] }),
    __metadata("design:type", Array)
], Product.prototype, "sizes", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [ProductAddition], default: [] }),
    __metadata("design:type", Array)
], Product.prototype, "additions", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [BranchAvailability], default: [] }),
    __metadata("design:type", Array)
], Product.prototype, "branchAvailability", void 0);
exports.Product = Product = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], Product);
exports.ProductSchema = mongoose_1.SchemaFactory.createForClass(Product);
//# sourceMappingURL=product.schema.js.map