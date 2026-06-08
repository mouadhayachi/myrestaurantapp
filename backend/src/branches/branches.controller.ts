import { Controller, Get, Post, Body, Patch, Param, Delete, ParseArrayPipe } from '@nestjs/common';
import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { TablesService } from '../tables/tables.service';

@Controller('branches')
export class BranchesController {
  constructor(
    private readonly branchesService: BranchesService,
    private readonly tablesService: TablesService,
  ) {}
  
  @Post()
  create(@Body() createBranchDto: CreateBranchDto) {
    return this.branchesService.create(createBranchDto);
  }

  // NEW: Bulk create endpoint
  // Note: Place this BEFORE the ':id' routes so 'bulk' isn't interpreted as an ID
  @Post('bulk')
  createBulk(
    @Body(new ParseArrayPipe({ items: CreateBranchDto })) createBranchDtos: CreateBranchDto[]
  ) {
    return this.branchesService.createBulk(createBranchDtos);
  }

  @Get()
  findAll() {
    return this.branchesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.branchesService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBranchDto: UpdateBranchDto) {
    return this.branchesService.update(id, updateBranchDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.branchesService.remove(id);
  }

  @Get(':id/tables')
  async getTablesByBranch(@Param('id') id: string) {
    return this.tablesService.findByBranch(id);
  }
}