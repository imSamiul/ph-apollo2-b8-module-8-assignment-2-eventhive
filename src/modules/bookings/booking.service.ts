import { AppError } from '../../errors/AppError';
import type {
  TBookingWithEvent,
  TCreateTicketBookingResponse,
} from '../../types/booking.types';
import { eventRepository } from '../events/event.repository';
import { bookingRepository } from './booking.repository';

async function createBookingInDB(payload: {
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
}): Promise<TCreateTicketBookingResponse> {
  const existingEvent = await eventRepository.getEventById(payload.event_id);
  if (!existingEvent) {
    throw new AppError(404, 'Event not found');
  }
  if (existingEvent.organizer_id === payload.attendee_id) {
    throw new AppError(
      403,
      'Organizers cannot book tickets for their own events',
    );
  }
  if (new Date(existingEvent.date).getTime() <= Date.now()) {
    throw new AppError(400, 'Cannot book tickets for past events');
  }
  if (existingEvent.available_seats < payload.tickets_booked) {
    throw new AppError(400, 'Insufficient available seats for this event');
  }

  const totalPrice = Number(
    (Number(existingEvent.price) * payload.tickets_booked).toFixed(2),
  );
  const newAvailableSeats =
    existingEvent.available_seats - payload.tickets_booked;

  await eventRepository.updateEventById(payload.event_id, {
    available_seats: newAvailableSeats,
  });

  return bookingRepository.createTicketBooking({
    event_id: payload.event_id,
    attendee_id: payload.attendee_id,
    tickets_booked: payload.tickets_booked,
    total_price: totalPrice,
  });
}

async function getBookingsByUserIdFromDB(
  userId: number,
): Promise<TBookingWithEvent[]> {
  return bookingRepository.getBookingsByUserId(userId);
}

async function cancelBookingFromDB(
  userId: number,
  bookingId: number,
): Promise<TCreateTicketBookingResponse> {
  const bookingDetails = await bookingRepository.getBookingById(bookingId);
  if (!bookingDetails) {
    throw new AppError(404, 'Booking not found');
  }
  if (bookingDetails.attendee_id !== userId) {
    throw new AppError(403, 'You are not authorized to cancel this booking');
  }
  if (bookingDetails.status === 'cancelled') {
    throw new AppError(409, 'Booking is already cancelled');
  }

  const event = await eventRepository.getEventById(bookingDetails.event_id);
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  if (new Date(event.date).getTime() <= Date.now()) {
    throw new AppError(400, 'Cannot cancel booking for past events');
  }

  await eventRepository.updateEventById(bookingDetails.event_id, {
    available_seats: event.available_seats + bookingDetails.tickets_booked,
  });
  return bookingRepository.cancelBooking(bookingDetails.id);
}

export const bookingService = {
  createBookingInDB,
  getBookingsByUserIdFromDB,
  cancelBookingFromDB,
};
