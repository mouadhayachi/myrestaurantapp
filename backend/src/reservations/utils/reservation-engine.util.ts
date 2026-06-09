// src/reservations/utils/reservation-engine.util.ts

export interface ReservationConfig {
  openTime: string;         // e.g., '12:00'
  closeTime: string;        // e.g., '22:00' (Last seating)
  stepMinutes: number;      // e.g., 30 (Seating intervals)
  cleaningBufferMinutes: number; // e.g., 15 (Time to turn over table)
}

export const DEFAULT_RESERVATION_CONFIG: ReservationConfig = {
  openTime: '12:00',
  closeTime: '27:00', // 3 AM (post-midnight: 27h = 24h + 3h)
  stepMinutes: 30,
  cleaningBufferMinutes: 0, // could be adjusted table turn over buffer
};

export class ReservationEngine {
  
  /**
   * Converts a time string ('19:30') into minutes from midnight (1170)
   */
  static timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Converts minutes from midnight (1170) back to a time string ('19:30')
   */
  static minutesToTime(minutes: number): string {
    const h = Math.floor(minutes / 60).toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  }

  /**
   * Calculates required seating duration based on party size matrix
   */
  static calculateDuration(partySize: number): number {
    if (partySize === 1) return 60;  // 1 pax = 1 hour
    if (partySize === 2) return 90;  // 2 pax = 1.5 hours
    if (partySize === 3) return 105; // 3 pax = 1.75 hours
    return 120;                      // 4+ pax = 2 hours
  }

  /**
   * Checks if a target time block overlaps with any active reservations
   */
  static isOverlapping(
    startMin: number,
    endMin: number,
    existingReservations: any[],
    config: ReservationConfig
  ): boolean {
    const buffer = config.cleaningBufferMinutes;

    for (const res of existingReservations) {
      const existingStart = this.timeToMinutes(res.startTime);
      // The table is locked until its scheduled end time plus the cleaning buffer
      const existingEndWithBuffer = this.timeToMinutes(res.endTime) + buffer;
      const targetEndWithBuffer = endMin + buffer;

      // Overlap calculation including turnaround thresholds
      if (startMin < existingEndWithBuffer && targetEndWithBuffer > existingStart) {
        return true; 
      }
    }
    return false;
  }

  /**
   * Generates a list of all alternative open slots for a specific day
   */
  static findAvailableSlots(
    existingReservations: any[],
    partySize: number,
    config: ReservationConfig = DEFAULT_RESERVATION_CONFIG
  ): string[] {
    const openMin = this.timeToMinutes(config.openTime);
    const closeMin = this.timeToMinutes(config.closeTime);
    const duration = this.calculateDuration(partySize);
    const availableSlots: string[] = [];

    for (let time = openMin; time <= closeMin; time += config.stepMinutes) {
      const potentialEnd = time + duration;

      if (!this.isOverlapping(time, potentialEnd, existingReservations, config)) {
        availableSlots.push(this.minutesToTime(time));
      }
    }
    return availableSlots;
  }
}