
const Slot = require("../models/Slot");
const Booking = require("../models/Booking");
const parkingRules = require("../config/parkingRules");

const timeToMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

const getIndiaDate = () => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
};

const getIndiaTime = () => {
    return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).format(new Date());
};

const isValidDate = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
        return false;
    }

    const parsed = new Date(`${date}T00:00:00.000Z`);

    return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date
    );
};

const validateBookingPeriod = (bookingDate, startTime, endTime) => {
    if (!isValidDate(bookingDate)) {
        return "Please provide a valid booking date.";
    }

    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

    if (
        !timePattern.test(startTime || "") ||
        !timePattern.test(endTime || "")
    ) {
        return "Please provide valid start and end times.";
    }

    const start = timeToMinutes(startTime);
    const end = timeToMinutes(endTime);

    if (end <= start) {
        return "End time must be later than start time.";
    }

    const duration = end - start;
    const rules = parkingRules.booking;

    if (duration < rules.minimumDurationMinutes) {
        return `Minimum booking duration is ${rules.minimumDurationMinutes} minutes.`;
    }

    if (duration > rules.maximumDurationMinutes) {
        return `Maximum booking duration is ${rules.maximumDurationMinutes} minutes.`;
    }

    const opening = timeToMinutes(
        parkingRules.operatingHours.openingTime
    );

    const closing = timeToMinutes(
        parkingRules.operatingHours.closingTime
    );

    if (start < opening || end > closing) {
        return "The requested time is outside parking operating hours.";
    }

    const today = getIndiaDate();

    if (bookingDate < today) {
        return "Past dates cannot be booked.";
    }

    const maxDate = new Date(`${today}T00:00:00.000Z`);

    maxDate.setUTCDate(
        maxDate.getUTCDate() + rules.advanceBookingDays
    );

    if (bookingDate > maxDate.toISOString().slice(0, 10)) {
        return `Bookings can only be made ${rules.advanceBookingDays} days in advance.`;
    }

    if (
        bookingDate === today &&
        start <= timeToMinutes(getIndiaTime())
    ) {
        return "The selected start time must be in the future.";
    }

    return null;
};

const checkSlotAvailability = async ({
    slotNumber,
    bookingDate,
    startTime,
    endTime,
    session = null
}) => {
    const validationError = validateBookingPeriod(
        bookingDate,
        startTime,
        endTime
    );

    if (validationError) {
        return {
            available: false,
            reason: validationError
        };
    }

    // Find active slots, including older records without isActive.
    let slotQuery = Slot.findOne({
        slotNumber,
        isActive: { $ne: false }
    });

    if (session) {
        slotQuery = slotQuery.session(session);
    }

    const slot = await slotQuery;

    if (!slot) {
        return {
            available: false,
            reason: "Parking slot does not exist or is inactive."
        };
    }

    if (slot.status === "Maintenance") {
        return {
            available: false,
            reason: "This parking slot is under maintenance."
        };
    }

    if (slot.status === "Occupied") {
        return {
            available: false,
            reason: "This parking slot is physically occupied."
        };
    }

    // Check overlapping reservations and vehicles currently checked in.
    let bookingQuery = Booking.findOne({
        slotId: slotNumber,
        $or: [
            {
                bookingDate,
                status: { $in: ["reserved", "confirmed"] },
                startTime: { $lt: endTime },
                endTime: { $gt: startTime }
            },
            {
                status: "checked_in",
                checkedOutAt: null
            }
        ]
    });

    if (session) {
        bookingQuery = bookingQuery.session(session);
    }

    const conflictingBooking = await bookingQuery;

    if (conflictingBooking) {
        return {
            available: false,
            reason: "This slot is already reserved or occupied during the requested period."
        };
    }

    return {
        available: true,
        reason: "Slot is available for the requested period.",
        slot
    };
};

module.exports = {
    checkSlotAvailability,
    validateBookingPeriod,
    timeToMinutes
};
