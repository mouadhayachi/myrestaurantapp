import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model } from 'mongoose';
import { Reservation } from './schemas/reservation.schema';
import { ReservationEngine, DEFAULT_RESERVATION_CONFIG } from './utils/reservation-engine.util';
import { Table } from '../tables/schemas/table.schema';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectModel(Reservation.name) private reservationModel: Model<Reservation>,
    @InjectModel(Table.name) private tableModel: Model<Table>,
    @InjectQueue('reservations-queue') private reservationsQueue: Queue
  ) {}

  async createReservation(createDto: any) {
    const { branchId, date, startTime, partySize, customerName, customerPhone } = createDto;
    
    const config = DEFAULT_RESERVATION_CONFIG;
    const duration = ReservationEngine.calculateDuration(partySize);
    const startMin = ReservationEngine.timeToMinutes(startTime);
    const endMin = startMin + duration;

    // 1. Fetch ALL active tables for this branch
    const allTables = await this.tableModel.find({ branchId, isActive: true }).sort({ tableNumber: 1 });

    // 2. Fetch ALL confirmed reservations for this branch on the same date
    const dailyReservations = await this.reservationModel.find({
      branchId,
      date,
      status: 'Confirmed'
    });

    // 3. Find which tables are available EXACTLY at this time slot
    const availableTables = allTables.filter(table => {
      const tableReservations = dailyReservations.filter(r => r.tableIds.includes(table._id.toString()));
      const hasOverlap = ReservationEngine.isOverlapping(startMin, endMin, tableReservations, config);
      return !hasOverlap; 
    });

    // 4. Run our allocation logic to find the best table combination
    const selectedTables = this.allocateTables(availableTables, partySize);

    // 5. If no tables can accommodate the party, generate alternative slots
    if (!selectedTables || selectedTables.length === 0) {
      const suggestedSlots = this.suggestAlternativeSlots(allTables, dailyReservations, partySize, duration, config, date, startTime);
      
      // CUSTOM ERROR HANDLING BASED ON AVAILABILITY
      if (suggestedSlots.length > 0) {
        throw new BadRequestException({
          message: `No available tables for a group of ${partySize} at ${startTime}.`,
          suggestedSlots: suggestedSlots
        });
      } else {
        throw new BadRequestException({
          message: `No other slots available for today. Please try changing the day!`,
          suggestedSlots: []
        });
      }
    }

    // 6. Persist to MongoDB
    const newReservation = new this.reservationModel({
      branchId,
      tableIds: selectedTables.map(t => t._id.toString()), 
      customerName,
      customerPhone,
      partySize,
      date,
      startTime,
      endTime: ReservationEngine.minutesToTime(endMin),
      status: 'Confirmed'
    });

    const savedReservation = await newReservation.save();

    // BACKGROUND JOB DISPATCHING
    await this.reservationsQueue.add('send-confirmation-sms', savedReservation, {
      attempts: 3, 
      backoff: { type: 'exponential', delay: 2000 }, 
    });

    const reservationTime = new Date(`${date}T${startTime}`);
    const reminderTime = reservationTime.getTime() - (2 * 60 * 60 * 1000); 
    const delayUntilReminder = Math.max(0, reminderTime - Date.now()); 

    if (delayUntilReminder > 0) {
      await this.reservationsQueue.add('send-reminder-sms', savedReservation, {
        delay: delayUntilReminder, 
      });
    }

    return savedReservation;
  }

  async createWalkInReservation(dto: { branchId: string; tableId: string; partySize?: number }) {
    const { branchId, tableId, partySize = 2 } = dto;
    const now = new Date();
    const date = now.toISOString().split('T')[0];
    const startH = String(now.getHours()).padStart(2, '0');
    const startM = String(now.getMinutes()).padStart(2, '0');
    const startTime = `${startH}:${startM}`;
    const endDate = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const endH = String(endDate.getHours()).padStart(2, '0');
    const endM = String(endDate.getMinutes()).padStart(2, '0');
    const endTime = `${endH}:${endM}`;

    const newReservation = new this.reservationModel({
      branchId,
      tableIds: [tableId],
      customerName: 'Walk-in',
      customerPhone: 'N/A',
      partySize,
      date,
      startTime,
      endTime,
      status: 'Confirmed',
    });

    return newReservation.save();
  }

  async releaseTable(tableId: string) {
    return this.reservationModel.updateMany(
      { tableIds: tableId, status: 'Confirmed' },
      { $set: { status: 'Completed' } },
    );
  }

  async findAll() {
    return this.reservationModel.find().exec();
  }

  // ==========================================
  // CAPACITY ROUTING ALGORITHM
  // ==========================================

  private allocateTables(availableTables: Table[], partySize: number): Table[] | null {
    const tables2 = availableTables.filter(t => t.capacity === 2);
    const tables4 = availableTables.filter(t => t.capacity === 4);

    if (partySize <= 2) {
      if (tables2.length > 0) return [tables2[0]]; 
      if (tables4.length > 0) return [tables4[0]]; 
      return null;
    }

    if (partySize <= 4) {
      if (tables4.length > 0) return [tables4[0]]; 
      if (tables2.length >= 2) return this.findAdjacentTables(tables2, 2);
      return null;
    }

    if (partySize <= 6) {
      if (tables4.length > 0 && tables2.length > 0) {
        for (const t4 of tables4) {
          const adjacentT2 = tables2.find(t2 => Math.abs(t4.tableNumber - t2.tableNumber) === 1);
          if (adjacentT2) return [t4, adjacentT2];
        }
        return [tables4[0], tables2[0]]; 
      }
      if (tables2.length >= 3) return this.findAdjacentTables(tables2, 3);
      if (tables4.length >= 2) return this.findAdjacentTables(tables4, 2);
      return null;
    }

    return null; 
  }

  private findAdjacentTables(tables: Table[], requiredCount: number): Table[] | null {
    for (let i = 0; i <= tables.length - requiredCount; i++) {
      const group = tables.slice(i, i + requiredCount);
      const isSequential = group.every((t, idx, arr) => 
        idx === 0 || t.tableNumber === arr[idx - 1].tableNumber + 1
      );
      if (isSequential) return group;
    }
    return tables.slice(0, requiredCount);
  }

  // ==========================================
  // PROXIMITY-AWARE TIME SLOT SUGGESTION ENGINE
  // ==========================================

  private suggestAlternativeSlots(
    allTables: Table[], 
    dailyReservations: Reservation[], 
    partySize: number, 
    durationMinutes: number, 
    config: any,
    requestedDate: string,
    requestedStartTime: string
  ): string[] {
    const validAvailableMinutes: number[] = [];
    
    // Set boundaries (12:00 to 03:00 for last booking — 27:00 represents 3 AM post-midnight)
    const openMin = ReservationEngine.timeToMinutes('12:00'); 
    const closeMin = ReservationEngine.timeToMinutes('27:00'); 
    const interval = 30; 
    const requestedStartMin = ReservationEngine.timeToMinutes(requestedStartTime);

    // Get today's local date string (YYYY-MM-DD) and current time in minutes
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    
    const isToday = requestedDate === todayStr;
    const currentMins = now.getHours() * 60 + now.getMinutes();

    // 1. Gather ALL available slots for the day
    for (let time = openMin; time <= closeMin - durationMinutes; time += interval) {
      
      // CRITICAL FIX: Skip times that have already passed if booking for today
      if (isToday && time <= currentMins) {
        continue;
      }

      const checkStart = time;
      const checkEnd = time + durationMinutes;

      const availableTablesAtSlot = allTables.filter(table => {
        const tableReservations = dailyReservations.filter(r => r.tableIds.includes(table._id.toString()));
        return !ReservationEngine.isOverlapping(checkStart, checkEnd, tableReservations, config);
      });

      const possibleCombination = this.allocateTables(availableTablesAtSlot, partySize);

      if (possibleCombination && possibleCombination.length > 0) {
        validAvailableMinutes.push(time);
      }
    }

    // 2. Sort the available slots by how CLOSE they are to the user's requested time
    validAvailableMinutes.sort((a, b) => {
      const diffA = Math.abs(a - requestedStartMin);
      const diffB = Math.abs(b - requestedStartMin);
      return diffA - diffB;
    });

    // 3. Take the 3 closest options
    const topSuggestions = validAvailableMinutes.slice(0, 3);

    // 4. Sort them chronologically so they display nicely to the user (e.g., 18:00, 19:30, 20:00)
    topSuggestions.sort((a, b) => a - b);

    return topSuggestions.map(mins => ReservationEngine.minutesToTime(mins));
  }
}