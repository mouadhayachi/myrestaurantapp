export interface ReservationConfig {
    openTime: string;
    closeTime: string;
    stepMinutes: number;
    cleaningBufferMinutes: number;
}
export declare const DEFAULT_RESERVATION_CONFIG: ReservationConfig;
export declare class ReservationEngine {
    static timeToMinutes(time: string): number;
    static minutesToTime(minutes: number): string;
    static calculateDuration(partySize: number): number;
    static isOverlapping(startMin: number, endMin: number, existingReservations: any[], config: ReservationConfig): boolean;
    static findAvailableSlots(existingReservations: any[], partySize: number, config?: ReservationConfig): string[];
}
