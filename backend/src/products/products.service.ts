import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product } from './schemas/product.schema';

@Injectable()
export class ProductsService {
  constructor(@InjectModel(Product.name) private productModel: Model<Product>) {}

  // In your products.service.ts -> create or createBulk
  async create(createProductDto: any) {
    // Add a default image if none provided
    const productData = {
      ...createProductDto,
      imageUrl: createProductDto.imageUrl || 'https://via.placeholder.com/150'
    };
    const newProduct = new this.productModel(productData);
    return await newProduct.save();
  }

async createBulk(createProductDtos: any[]) {
  const products = createProductDtos.map(dto => new this.productModel(dto));
  
  // Use Promise.all to save them individually. 
  // This ensures your Schema defaults (like imageUrl) are applied correctly.
  return await Promise.all(products.map(p => p.save()));
}

  async findAll() {
    return await this.productModel.find().exec();
  }

  async findOne(id: string) {
    const product = await this.productModel.findById(id).exec();
    if (!product) throw new NotFoundException(`Product #${id} not found`);
    return product;
  }

  async update(id: string, updateProductDto: any) {
    const updated = await this.productModel.findByIdAndUpdate(id, updateProductDto, { new: true }).exec();
    if (!updated) throw new NotFoundException(`Product #${id} not found`);
    return updated;
  }

  async remove(id: string) {
    const deleted = await this.productModel.findByIdAndDelete(id).exec();
    if (!deleted) throw new NotFoundException(`Product #${id} not found`);
    return deleted;
  }
}