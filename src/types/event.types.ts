import type { TLoginUserResponse } from './user.types';

export type TCreateEventInput = {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
};

export type TEventResponse = {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
};

export type TEventWithOrganizer = TEventResponse & {
  organizer: Pick<TLoginUserResponse, 'id' | 'name' | 'email'>;
};

export type TUpdateEventInput = Partial<TCreateEventInput>;

export type TEventUpdatePayload = TUpdateEventInput & {
  available_seats?: number;
};
