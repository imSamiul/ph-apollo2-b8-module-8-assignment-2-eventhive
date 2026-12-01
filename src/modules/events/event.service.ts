import { AppError } from '../../errors/AppError';
import type {
  TCreateEventInput,
  TEventResponse,
  TEventUpdatePayload,
  TEventWithOrganizer,
  TUpdateEventInput,
} from '../../types/event.types';
import { bookingRepository } from '../bookings/booking.repository';
import { eventRepository } from './event.repository';

async function createEventInDB(
  data: TCreateEventInput,
  organizerId: number,
): Promise<TEventResponse> {
  return eventRepository.createEvent({ ...data, organizer_id: organizerId });
}

async function getAllEventsFromDB(search?: string): Promise<TEventResponse[]> {
  return eventRepository.getAllEvents(search);
}

async function getEventByIdFromDB(id: number): Promise<TEventWithOrganizer> {
  const event = await eventRepository.getEventById(id);
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  return event;
}

async function updateEventInDB(
  eventId: number,
  organizerId: number,
  updatePayload: TUpdateEventInput,
): Promise<TEventResponse> {
  const existingEvent = await eventRepository.getEventById(eventId);
  if (!existingEvent) {
    throw new AppError(404, 'Event not found');
  }
  if (existingEvent.organizer_id !== organizerId) {
    throw new AppError(403, 'You are not authorized to update this event');
  }

  const dataToUpdate: TEventUpdatePayload = { ...updatePayload };
  if (updatePayload.total_seats !== undefined) {
    const sold =
      await bookingRepository.getConfirmedTicketsCountByEventId(eventId);
    if (updatePayload.total_seats < sold) {
      throw new AppError(
        400,
        `Total seats cannot be less than already sold tickets (${sold})`,
      );
    }
    dataToUpdate.available_seats = updatePayload.total_seats - sold;
  }

  const updatedEvent = await eventRepository.updateEventById(
    eventId,
    dataToUpdate,
  );

  if (!updatedEvent) {
    throw new AppError(500, 'Failed to update event');
  }

  return updatedEvent;
}

async function deleteEventFromDB(
  eventId: number,
  organizerId: number,
): Promise<void> {
  const existingEvent = await eventRepository.getEventById(eventId);
  if (!existingEvent) {
    throw new AppError(404, 'Event not found');
  }
  if (existingEvent.organizer_id !== organizerId) {
    throw new AppError(403, 'You are not authorized to delete this event');
  }
  const confirmedTickets =
    await bookingRepository.getConfirmedTicketsCountByEventId(eventId);
  if (confirmedTickets > 0) {
    throw new AppError(
      400,
      `Cannot delete event with confirmed bookings (${confirmedTickets} tickets sold)`,
    );
  }

  await eventRepository.deleteEventById(eventId);
}

export const eventService = {
  createEventInDB,
  getAllEventsFromDB,
  getEventByIdFromDB,
  updateEventInDB,
  deleteEventFromDB,
};
