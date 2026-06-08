"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BillingStatus = exports.OrderStatus = exports.ItemStatus = void 0;
var ItemStatus;
(function (ItemStatus) {
    ItemStatus["PENDING"] = "PENDING";
    ItemStatus["PREPARING"] = "PREPARING";
    ItemStatus["READY"] = "READY";
    ItemStatus["SERVED"] = "SERVED";
})(ItemStatus || (exports.ItemStatus = ItemStatus = {}));
var OrderStatus;
(function (OrderStatus) {
    OrderStatus["PENDING"] = "PENDING";
    OrderStatus["IN_PROGRESS"] = "IN_PROGRESS";
    OrderStatus["COMPLETED"] = "COMPLETED";
})(OrderStatus || (exports.OrderStatus = OrderStatus = {}));
var BillingStatus;
(function (BillingStatus) {
    BillingStatus["UNPAID"] = "UNPAID";
    BillingStatus["PARTIALLY_PAID"] = "PARTIALLY_PAID";
    BillingStatus["PAID"] = "PAID";
})(BillingStatus || (exports.BillingStatus = BillingStatus = {}));
//# sourceMappingURL=order.enums.js.map