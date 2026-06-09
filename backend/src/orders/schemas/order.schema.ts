import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { BillingStatus, ItemStatus, OrderStatus } from '../enums/order.enums';

export enum CourseStatus {
  PENDING = 'pending',
  PREPARING = 'preparing',
  READY = 'ready',
  SERVED = 'served',
}

export enum CourseCategory {
  STARTER = 'starter',
  MAIN = 'main',
  DESSERT = 'dessert',
  BEVERAGE = 'beverage',
  EXPERIENCE = 'experience'
}

@Schema({ _id: false })
export class StatusLog {
  @Prop({ required: true, enum: Object.values(ItemStatus) })
  status!: ItemStatus;

  @Prop({ default: Date.now }) 
  timestamp!: Date; 
}

@Schema()
export class OrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId!: Types.ObjectId;

  @Prop({ required: true }) name!: string; 
  @Prop({ required: true, min: 1 }) quantity!: number;
  @Prop({ required: false }) selectedSize?: string; 
  @Prop({ type: [String], default: [] }) selectedAdditions!: string[]; 
  @Prop({ required: true }) calculatedPrice!: number; 

  @Prop({ required: true, enum: Object.values(CourseCategory) })
  courseCategory!: CourseCategory;

  @Prop({ required: true, enum: Object.values(ItemStatus), default: ItemStatus.PENDING })
  status!: ItemStatus;

  @Prop({ type: [StatusLog], default: [] })
  statusHistory!: StatusLog[];

  // Cooking duration in seconds: recorded when item transitions PREPARING → READY
  @Prop({ required: false })
  cookingDurationSeconds?: number;
}

@Schema({ timestamps: true }) // <--- This automatically handles $T_1 (createdAt)
export class Order extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true })
  branchId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Table', required: true })
  tableId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Reservation', required: false, unique: true, sparse: true })
  reservationId?: Types.ObjectId; 

  @Prop({ type: [OrderItem], required: true })
  items!: OrderItem[];

  @Prop({ required: true, default: 0 })
  totalAmount!: number;

  @Prop({ required: true, enum: Object.values(OrderStatus), default: OrderStatus.PENDING })
  status!: OrderStatus;

  @Prop({ required: true, enum: Object.values(BillingStatus), default: BillingStatus.UNPAID })
  billingStatus!: BillingStatus; 

  @Prop({ 
    type: Object, 
    default: {
      starters: CourseStatus.PENDING,
      mains: CourseStatus.PENDING,
      desserts: CourseStatus.PENDING,
      experience: CourseStatus.PENDING
    }
  })
  courseProgression!: {
    starters: CourseStatus;
    mains: CourseStatus;
    desserts: CourseStatus;
    experience: CourseStatus;
  };

  // --- NEW TIMESTAMPS FOR ANALYTICS ---

  // $T_3: When the kitchen finishes cooking (All items Ready)
  @Prop({ required: false })
  completedAt?: Date;

  // $T_4: When the customer leaves / Bill is paid
  @Prop({ required: false })
  closedAt?: Date;
}

export const OrderSchema = SchemaFactory.createForClass(Order);