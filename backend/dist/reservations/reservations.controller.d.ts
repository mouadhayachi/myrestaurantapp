import { ReservationsService } from './reservations.service';
export declare class ReservationsController {
    private readonly reservationsService;
    constructor(reservationsService: ReservationsService);
    createWalkIn(dto: {
        branchId: string;
        tableId: string;
        partySize?: number;
    }): Promise<import("mongoose").Document<unknown, {}, import("./schemas/reservation.schema").Reservation, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/reservation.schema").Reservation & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    releaseTable(tableId: string): Promise<import("mongoose").UpdateWriteOpResult>;
    create(createReservationDto: any): Promise<import("mongoose").Document<unknown, {}, import("./schemas/reservation.schema").Reservation, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/reservation.schema").Reservation & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    findAll(): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/reservation.schema").Reservation, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/reservation.schema").Reservation & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
}
