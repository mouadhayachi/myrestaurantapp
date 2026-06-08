// src/tables/schemas/table.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Table extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true })
  branchId!: Types.ObjectId; 

  @Prop({ required: true })
  tableNumber!: number;

  @Prop({ required: true })
  capacity!: number; 

  @Prop({ default: true })
  isActive!: boolean; 
}

export const TableSchema = SchemaFactory.createForClass(Table);