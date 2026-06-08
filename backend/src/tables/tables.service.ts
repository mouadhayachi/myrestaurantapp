import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Table } from './schemas/table.schema';

@Injectable()
export class TablesService {
  constructor(@InjectModel(Table.name) private tableModel: Model<Table>) {}

  async create(createTableDto: any) {
    return new this.tableModel(createTableDto).save();
  }

  // New bulk method
  async bulkCreate(createTableDtos: any[]) {
    return await this.tableModel.insertMany(createTableDtos);
  }

  async findAll() {
    return this.tableModel.find().exec();
  }

  async findByBranch(branchId: string) {
    return this.tableModel.find({ branchId }).exec();
  }

  async findOne(id: string) {
    return this.tableModel.findById(id).exec();
  }

  async update(id: string, updateTableDto: any) {
    return this.tableModel.findByIdAndUpdate(id, updateTableDto, { new: true }).exec();
  }

  async remove(id: string) {
    return this.tableModel.findByIdAndDelete(id).exec();
  }
}