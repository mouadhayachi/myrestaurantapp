import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { TablesService } from './tables.service';

@Controller('tables')
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @Post()
  create(@Body() body: any) {
    return this.tablesService.create(body);
  }

  // New bulk route
  @Post('bulk')
  bulkCreate(@Body() body: any[]) {
    return this.tablesService.bulkCreate(body);
  }

  @Get()
  findAll(@Query('branchId') branchId?: string) {
    if (branchId) {
      return this.tablesService.findByBranch(branchId);
    }
    return this.tablesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tablesService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: any) {
    return this.tablesService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.tablesService.remove(id);
  }
}