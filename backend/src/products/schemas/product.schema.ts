import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { CourseCategory } from '../../orders/schemas/order.schema';

@Schema({ _id: false })
export class ProductSize {
  @Prop({ required: true }) name!: string;
  @Prop({ required: true }) price!: number;
}

@Schema({ _id: false })
export class ProductAddition {
  @Prop({ required: true }) name!: string;
  @Prop({ required: true, default: 0 }) extraPrice!: number;
}

@Schema({ _id: false })
export class DailyStock {
  @Prop({ required: true }) date!: string; 
  @Prop({ required: true, min: 0 }) quantity!: number;
}

@Schema({ _id: false })
export class BranchAvailability {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true })
  branchId!: Types.ObjectId;

  @Prop({ default: true })
  isAvailable!: boolean;

  @Prop({ required: true, default: 0 })
  defaultDailyQuantity!: number;

  @Prop({ type: [DailyStock], default: [] })
  specificDateStock!: DailyStock[];
}

@Schema({ timestamps: true })
export class Product extends Document {
  @Prop({ required: true }) name!: string;
  
  @Prop({ required: true }) standardPrice!: number;

  // NEW: Image URL for the frontend UI
  @Prop({ 
    required: true, 
    default: 'https://via.placeholder.com/150' 
  })
  imageUrl!: string;

  @Prop({ required: true, enum: Object.values(CourseCategory) })
  courseCategory!: CourseCategory;

  @Prop({ type: [ProductSize], default: [] }) sizes!: ProductSize[];
  
  @Prop({ type: [ProductAddition], default: [] }) additions!: ProductAddition[];
  
  @Prop({ type: [BranchAvailability], default: [] }) branchAvailability!: BranchAvailability[];
}

export const ProductSchema = SchemaFactory.createForClass(Product);