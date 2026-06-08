// src/app.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BranchesModule } from './branches/branches.module';
import { TablesModule } from './tables/tables.module';
import { ProductsModule } from './products/products.module';
import { ReservationsModule } from './reservations/reservations.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    MongooseModule.forRoot('mongodb://localhost:27017/restaurant-db'),
    ConfigModule.forRoot({ isGlobal: true }), // This loads the .env file
    BranchesModule,
    TablesModule,
    ProductsModule,
    ReservationsModule,
    OrdersModule,
    PaymentsModule,
    BullModule.forRoot({
      connection: {
        host: 'localhost',
        port: 6379,
      },
    }),
  ],
})
export class AppModule {}