import { Controller, Get, Post, Body, Param, Put, Delete, BadRequestException } from '@nestjs/common';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // 1. Bulk creation MUST come before the standard POST route or ID routes
  @Post('bulk')
  async createBulk(@Body() createProductDtos: any[]) {
    if (!Array.isArray(createProductDtos)) {
      throw new BadRequestException('Payload must be a JSON array of products.');
    }
    return this.productsService.createBulk(createProductDtos);
  }

  // 2. Standard single creation
  @Post()
  create(@Body() createProductDto: any) {
    if (Array.isArray(createProductDto)) {
      throw new BadRequestException('You sent an array. Please use the /products/bulk endpoint.');
    }
    return this.productsService.create(createProductDto);
  }

  @Get()
  findAll() {
    return this.productsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateProductDto: any) {
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}