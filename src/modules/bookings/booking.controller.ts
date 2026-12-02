import type { NextFunction, Request, Response } from 'express';
import { sendResponse } from '../../utils/sendResponse';
import { bookingService } from './booking.service';

async function bookEventTicket(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const booking = await bookingService.createBookingInDB({
      event_id: req.body.event_id,
      attendee_id: req.user!.id,
      tickets_booked: req.body.tickets_booked,
    });
    return sendResponse(res, {
      success: true,
      statusCode: 201,
      message: 'Tickets booked successfully',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}

async function getBookingsByUserId(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const bookings = await bookingService.getBookingsByUserIdFromDB(
      req.user!.id,
    );
    return sendResponse(res, {
      success: true,
      statusCode: 200,
      message: 'Bookings retrieved successfully',
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
}
async function cancelBooking(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingService.cancelBookingFromDB(
      req.user!.id,
      Number(req.params.id),
    );
    return sendResponse(res, {
      success: true,
      statusCode: 200,
      message: 'Booking cancelled successfully',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}

export const bookingController = {
  bookEventTicket,
  getBookingsByUserId,
  cancelBooking,
};
