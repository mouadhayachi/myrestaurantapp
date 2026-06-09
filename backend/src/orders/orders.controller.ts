import { Controller, Get, Post, Body, Patch, Param, Delete, BadRequestException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { ItemStatus } from './enums/order.enums'; 

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@Body() createOrderDto: any) {
    return this.ordersService.createOrder(createOrderDto);
  }

  @Get()
  findAll() {
    return this.ordersService.findAll();
  }

  // NEW: KDS Endpoint - Fetch active orders by branch (FIFO)
  @Get('kitchen/:branchId')
  getKitchenOrders(@Param('branchId') branchId: string) {
    return this.ordersService.getKitchenOrders(branchId);
  }

  @Get('table/:tableId')
  findByTable(@Param('tableId') tableId: string) {
    return this.ordersService.findByTable(tableId);
  }

  @Patch(':orderId/items/:itemId/status')
  updateItemStatus(
    @Param('orderId') orderId: string,
    @Param('itemId') itemId: string,
    @Body('status') status: ItemStatus,
  ) {
    return this.ordersService.updateItemStatus(orderId, itemId, status);
  }

  // NEW: Waiter/POS Endpoint - Close the table & finalize bill
  @Patch(':orderId/close')
  closeOrder(@Param('orderId') orderId: string) {
    return this.ordersService.closeOrder(orderId);
  }

  @Patch(':orderId/force-close')
  forceCloseOrder(@Param('orderId') orderId: string) {
    return this.ordersService.forceCloseOrder(orderId);
  }

  // NEW: Add items to an existing in-progress order (second round)
  @Patch(':orderId/add-items')
  addItemsToOrder(
    @Param('orderId') orderId: string,
    @Body() addItemsDto: any,
  ) {
    return this.ordersService.addItemsToOrder(orderId, addItemsDto);
  }

  @Post('bulk')
  async createBulk(@Body() createOrderDtos: any[]) {
    if (!Array.isArray(createOrderDtos)) {
      throw new BadRequestException('Payload must be an array of order objects.');
    }
    return this.ordersService.createBulkOrders(createOrderDtos);
  }
}