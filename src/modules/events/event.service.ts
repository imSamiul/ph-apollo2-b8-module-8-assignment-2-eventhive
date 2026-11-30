import { AppError } from '../../errors/AppError';
import type {
  TCreateEventInput,
  TEventResponse,
  TEventWithOrganizer,
} from '../../types/event.types';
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

export const eventService = {
  createEventInDB,
  getAllEventsFromDB,
  getEventByIdFromDB,
};
