// src/reservations/reservations.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { ReservationsService } from './reservations.service';
import { ReservationsController } from './reservations.controller';
import { Reservation, ReservationSchema } from './schemas/reservation.schema';

// 1. Import the Table schema and class
import { Table, TableSchema } from '../tables/schemas/table.schema'; 

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Reservation.name, schema: ReservationSchema },
      
      // 2. Add the Table model here so the service can inject it
      { name: Table.name, schema: TableSchema } 
    ]),
    BullModule.registerQueue({
      name: 'reservations-queue',
    }),
  ],
  controllers: [ReservationsController],
  providers: [ReservationsService],
})
export class ReservationsModule {}