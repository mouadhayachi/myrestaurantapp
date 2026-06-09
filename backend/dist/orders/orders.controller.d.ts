import { OrdersService } from './orders.service';
import { ItemStatus } from './enums/order.enums';
export declare class OrdersController {
    private readonly ordersService;
    constructor(ordersService: OrdersService);
    create(createOrderDto: any): Promise<import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    findAll(): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    getKitchenOrders(branchId: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    findByTable(tableId: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    updateItemStatus(orderId: string, itemId: string, status: ItemStatus): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null | undefined>;
    closeOrder(orderId: string): Promise<import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    forceCloseOrder(orderId: string): Promise<import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    addItemsToOrder(orderId: string, addItemsDto: any): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    createBulk(createOrderDtos: any[]): Promise<({
        success: boolean;
        order: import("mongoose").Document<unknown, {}, import("./schemas/order.schema").Order, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/order.schema").Order & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        } & {
            id: string;
        };
        error?: undefined;
        payload?: undefined;
    } | {
        success: boolean;
        error: any;
        payload: any;
        order?: undefined;
    })[]>;
}
