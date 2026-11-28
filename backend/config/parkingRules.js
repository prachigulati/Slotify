
const parkingRules = {
    // Parking facility operating hours (24-hour format).
    operatingHours: {
        openingTime: "06:00",
        closingTime: "23:00"
    },

    // Booking duration limits.
    booking: {
        minimumDurationMinutes: 30,
        maximumDurationMinutes: 480,
        advanceBookingDays: 7,
        maximumActiveBookingsPerUser: 3
    },

    // Check-in and no-show rules.
    checkIn: {
        allowedMinutesBefore: 15,
        allowedMinutesAfter: 15,
        noShowGraceMinutes: 15
    },

    // Cancellation rules.
    cancellation: {
        freeCancellationBeforeMinutes: 60
    }
};

module.exports = parkingRules;
