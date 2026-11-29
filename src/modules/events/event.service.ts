import type {
  TCreateEventInput,
  TEventResponse,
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

export const eventService = {
  createEventInDB,
  getAllEventsFromDB,
};
