import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class Branch extends Document {
  @Prop({ required: true })
  name!: string; 

  @Prop({ default: true })
  isActive!: boolean; 

  @Prop()
  address?: string;

  @Prop({ type: { lat: Number, lng: Number } })
  googleMapsLocation?: { 
    lat: number; 
    lng: number; 
  };

  @Prop()
  openingTime?: string; // Format suggestion: '09:00'

  @Prop()
  closingTime?: string; // Format suggestion: '22:00'

  @Prop()
  closingDay?: string; // Format suggestion: 'Monday'
}

export const BranchSchema = SchemaFactory.createForClass(Branch);