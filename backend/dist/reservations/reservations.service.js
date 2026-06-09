"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReservationsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const bullmq_1 = require("@nestjs/bullmq");
const bullmq_2 = require("bullmq");
const mongoose_2 = require("mongoose");
const reservation_schema_1 = require("./schemas/reservation.schema");
const reservation_engine_util_1 = require("./utils/reservation-engine.util");
const table_schema_1 = require("../tables/schemas/table.schema");
let ReservationsService = class ReservationsService {
    reservationModel;
    tableModel;
    reservationsQueue;
    constructor(reservationModel, tableModel, reservationsQueue) {
        this.reservationModel = reservationModel;
        this.tableModel = tableModel;
        this.reservationsQueue = reservationsQueue;
    }
    async createReservation(createDto) {
        const { branchId, date, startTime, partySize, customerName, customerPhone } = createDto;
        const config = reservation_engine_util_1.DEFAULT_RESERVATION_CONFIG;
        const duration = reservation_engine_util_1.ReservationEngine.calculateDuration(partySize);
        const startMin = reservation_engine_util_1.ReservationEngine.timeToMinutes(startTime);
        const endMin = startMin + duration;
        const allTables = await this.tableModel.find({ branchId, isActive: true }).sort({ tableNumber: 1 });
        const dailyReservations = await this.reservationModel.find({
            branchId,
            date,
            status: 'Confirmed'
        });
        const availableTables = allTables.filter(table => {
            const tableReservations = dailyReservations.filter(r => r.tableIds.includes(table._id.toString()));
            const hasOverlap = reservation_engine_util_1.ReservationEngine.isOverlapping(startMin, endMin, tableReservations, config);
            return !hasOverlap;
        });
        const selectedTables = this.allocateTables(availableTables, partySize);
        if (!selectedTables || selectedTables.length === 0) {
            const suggestedSlots = this.suggestAlternativeSlots(allTables, dailyReservations, partySize, duration, config, date, startTime);
            if (suggestedSlots.length > 0) {
                throw new common_1.BadRequestException({
                    message: `No available tables for a group of ${partySize} at ${startTime}.`,
                    suggestedSlots: suggestedSlots
                });
            }
            else {
                throw new common_1.BadRequestException({
                    message: `No other slots available for today. Please try changing the day!`,
                    suggestedSlots: []
                });
            }
        }
        const newReservation = new this.reservationModel({
            branchId,
            tableIds: selectedTables.map(t => t._id.toString()),
            customerName,
            customerPhone,
            partySize,
            date,
            startTime,
            endTime: reservation_engine_util_1.ReservationEngine.minutesToTime(endMin),
            status: 'Confirmed'
        });
        const savedReservation = await newReservation.save();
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
    async createWalkInReservation(dto) {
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
    async releaseTable(tableId) {
        return this.reservationModel.updateMany({ tableIds: tableId, status: 'Confirmed' }, { $set: { status: 'Completed' } });
    }
    async findAll() {
        return this.reservationModel.find().exec();
    }
    allocateTables(availableTables, partySize) {
        const tables2 = availableTables.filter(t => t.capacity === 2);
        const tables4 = availableTables.filter(t => t.capacity === 4);
        if (partySize <= 2) {
            if (tables2.length > 0)
                return [tables2[0]];
            if (tables4.length > 0)
                return [tables4[0]];
            return null;
        }
        if (partySize <= 4) {
            if (tables4.length > 0)
                return [tables4[0]];
            if (tables2.length >= 2)
                return this.findAdjacentTables(tables2, 2);
            return null;
        }
        if (partySize <= 6) {
            if (tables4.length > 0 && tables2.length > 0) {
                for (const t4 of tables4) {
                    const adjacentT2 = tables2.find(t2 => Math.abs(t4.tableNumber - t2.tableNumber) === 1);
                    if (adjacentT2)
                        return [t4, adjacentT2];
                }
                return [tables4[0], tables2[0]];
            }
            if (tables2.length >= 3)
                return this.findAdjacentTables(tables2, 3);
            if (tables4.length >= 2)
                return this.findAdjacentTables(tables4, 2);
            return null;
        }
        return null;
    }
    findAdjacentTables(tables, requiredCount) {
        for (let i = 0; i <= tables.length - requiredCount; i++) {
            const group = tables.slice(i, i + requiredCount);
            const isSequential = group.every((t, idx, arr) => idx === 0 || t.tableNumber === arr[idx - 1].tableNumber + 1);
            if (isSequential)
                return group;
        }
        return tables.slice(0, requiredCount);
    }
    suggestAlternativeSlots(allTables, dailyReservations, partySize, durationMinutes, config, requestedDate, requestedStartTime) {
        const validAvailableMinutes = [];
        const openMin = reservation_engine_util_1.ReservationEngine.timeToMinutes('12:00');
        const closeMin = reservation_engine_util_1.ReservationEngine.timeToMinutes('27:00');
        const interval = 30;
        const requestedStartMin = reservation_engine_util_1.ReservationEngine.timeToMinutes(requestedStartTime);
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const todayStr = `${year}-${month}-${day}`;
        const isToday = requestedDate === todayStr;
        const currentMins = now.getHours() * 60 + now.getMinutes();
        for (let time = openMin; time <= closeMin - durationMinutes; time += interval) {
            if (isToday && time <= currentMins) {
                continue;
            }
            const checkStart = time;
            const checkEnd = time + durationMinutes;
            const availableTablesAtSlot = allTables.filter(table => {
                const tableReservations = dailyReservations.filter(r => r.tableIds.includes(table._id.toString()));
                return !reservation_engine_util_1.ReservationEngine.isOverlapping(checkStart, checkEnd, tableReservations, config);
            });
            const possibleCombination = this.allocateTables(availableTablesAtSlot, partySize);
            if (possibleCombination && possibleCombination.length > 0) {
                validAvailableMinutes.push(time);
            }
        }
        validAvailableMinutes.sort((a, b) => {
            const diffA = Math.abs(a - requestedStartMin);
            const diffB = Math.abs(b - requestedStartMin);
            return diffA - diffB;
        });
        const topSuggestions = validAvailableMinutes.slice(0, 3);
        topSuggestions.sort((a, b) => a - b);
        return topSuggestions.map(mins => reservation_engine_util_1.ReservationEngine.minutesToTime(mins));
    }
};
exports.ReservationsService = ReservationsService;
exports.ReservationsService = ReservationsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(reservation_schema_1.Reservation.name)),
    __param(1, (0, mongoose_1.InjectModel)(table_schema_1.Table.name)),
    __param(2, (0, bullmq_1.InjectQueue)('reservations-queue')),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        bullmq_2.Queue])
], ReservationsService);
//# sourceMappingURL=reservations.service.js.map