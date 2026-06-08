import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Branch } from './schemas/branch.schema';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(@InjectModel(Branch.name) private branchModel: Model<Branch>) {}

  async create(createBranchDto: CreateBranchDto) {
    const createdBranch = new this.branchModel(createBranchDto);
    return createdBranch.save();
  }

  // NEW: Bulk insert method
  async createBulk(createBranchDtos: CreateBranchDto[]) {
    return this.branchModel.insertMany(createBranchDtos);
  }

  async findAll() {
    return this.branchModel.find().exec();
  }

  async findOne(id: string) {
    return this.branchModel.findById(id).exec();
  }

  async update(id: string, updateBranchDto: UpdateBranchDto) {
    return this.branchModel.findByIdAndUpdate(id, updateBranchDto, { new: true }).exec();
  }

  async remove(id: string) {
    return this.branchModel.findByIdAndDelete(id).exec();
  }
}