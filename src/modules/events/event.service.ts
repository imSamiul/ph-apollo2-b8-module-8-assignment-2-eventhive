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

export const eventService = {
  createEventInDB,
};
