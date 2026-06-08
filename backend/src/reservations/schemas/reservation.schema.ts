// src/reservations/schemas/reservation.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Reservation extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true })
  branchId!: Types.ObjectId | string;

  // CHANGED: Now an array of ObjectIds to support multi-table reservations
  @Prop({ type: [{ type: Types.ObjectId, ref: 'Table' }], required: true })
  tableIds!: (Types.ObjectId | string)[];

  @Prop({ required: true })
  customerName!: string;

  @Prop({ required: true })
  customerPhone!: string;

  @Prop({ required: true })
  partySize!: number;

  @Prop({ required: true })
  date!: string; // Format: 'YYYY-MM-DD'

  @Prop({ required: true })
  startTime!: string; // Format: 'HH:mm'

  @Prop({ required: true })
  endTime!: string; // Format: 'HH:mm'

  @Prop({ default: 'Confirmed' })
  status!: string; // 'Confirmed', 'Cancelled', 'Completed'

    // Add these to your Reservation Schema
  @Prop({ type: Types.ObjectId, ref: 'Order' })
  activeOrderId?: string; // Links the reservation to the POS order

  @Prop({ default: false })
  includesExperience!: boolean; // The toggle you mentioned to enable/disable the Experience

}

export const ReservationSchema = SchemaFactory.createForClass(Reservation);