"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReservationEngine = exports.DEFAULT_RESERVATION_CONFIG = void 0;
exports.DEFAULT_RESERVATION_CONFIG = {
    openTime: '12:00',
    closeTime: '27:00',
    stepMinutes: 30,
    cleaningBufferMinutes: 0,
};
class ReservationEngine {
    static timeToMinutes(time) {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    }
    static minutesToTime(minutes) {
        const h = Math.floor(minutes / 60).toString().padStart(2, '0');
        const m = (minutes % 60).toString().padStart(2, '0');
        return `${h}:${m}`;
    }
    static calculateDuration(partySize) {
        if (partySize === 1)
            return 60;
        if (partySize === 2)
            return 90;
        if (partySize === 3)
            return 105;
        return 120;
    }
    static isOverlapping(startMin, endMin, existingReservations, config) {
        const buffer = config.cleaningBufferMinutes;
        for (const res of existingReservations) {
            const existingStart = this.timeToMinutes(res.startTime);
            const existingEndWithBuffer = this.timeToMinutes(res.endTime) + buffer;
            const targetEndWithBuffer = endMin + buffer;
            if (startMin < existingEndWithBuffer && targetEndWithBuffer > existingStart) {
                return true;
            }
        }
        return false;
    }
    static findAvailableSlots(existingReservations, partySize, config = exports.DEFAULT_RESERVATION_CONFIG) {
        const openMin = this.timeToMinutes(config.openTime);
        const closeMin = this.timeToMinutes(config.closeTime);
        const duration = this.calculateDuration(partySize);
        const availableSlots = [];
        for (let time = openMin; time <= closeMin; time += config.stepMinutes) {
            const potentialEnd = time + duration;
            if (!this.isOverlapping(time, potentialEnd, existingReservations, config)) {
                availableSlots.push(this.minutesToTime(time));
            }
        }
        return availableSlots;
    }
}
exports.ReservationEngine = ReservationEngine;
//# sourceMappingURL=reservation-engine.util.js.map