import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BranchesService } from './branches.service';
import { BranchesController } from './branches.controller';
import { Branch, BranchSchema } from './schemas/branch.schema';
import { TablesModule } from '../tables/tables.module'; // Import TablesModule

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Branch.name, schema: BranchSchema }]),
    TablesModule, // Add this so the controller can use TablesService
  ],
  controllers: [BranchesController],
  providers: [BranchesService],
})
export class BranchesModule {}