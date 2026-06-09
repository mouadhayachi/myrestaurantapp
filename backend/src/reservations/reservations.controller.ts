import { Controller, Post, Body, Get, Patch, Param } from '@nestjs/common';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post('walk-in')
  createWalkIn(@Body() dto: { branchId: string; tableId: string; partySize?: number }) {
    return this.reservationsService.createWalkInReservation(dto);
  }

  @Patch('release-table/:tableId')
  releaseTable(@Param('tableId') tableId: string) {
    return this.reservationsService.releaseTable(tableId);
  }

  @Post()
  create(@Body() createReservationDto: any) {
    return this.reservationsService.createReservation(createReservationDto);
  }

  @Get()
  findAll() {
    return this.reservationsService.findAll();
  }
}