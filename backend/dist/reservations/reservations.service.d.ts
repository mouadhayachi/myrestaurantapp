import { Queue } from 'bullmq';
import { Model } from 'mongoose';
import { Reservation } from './schemas/reservation.schema';
import { Table } from '../tables/schemas/table.schema';
export declare class ReservationsService {
    private reservationModel;
    private tableModel;
    private reservationsQueue;
    constructor(reservationModel: Model<Reservation>, tableModel: Model<Table>, reservationsQueue: Queue);
    createReservation(createDto: any): Promise<import("mongoose").Document<unknown, {}, Reservation, {}, import("mongoose").DefaultSchemaOptions> & Reservation & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    createWalkInReservation(dto: {
        branchId: string;
        tableId: string;
        partySize?: number;
    }): Promise<import("mongoose").Document<unknown, {}, Reservation, {}, import("mongoose").DefaultSchemaOptions> & Reservation & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    releaseTable(tableId: string): Promise<import("mongoose").UpdateWriteOpResult>;
    findAll(): Promise<(import("mongoose").Document<unknown, {}, Reservation, {}, import("mongoose").DefaultSchemaOptions> & Reservation & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    private allocateTables;
    private findAdjacentTables;
    private suggestAlternativeSlots;
}
