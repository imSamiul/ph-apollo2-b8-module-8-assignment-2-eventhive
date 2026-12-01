export type TTicketBooking = {
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: number;
  status: 'confirmed' | 'cancelled';
};
export type TCreateTicketBookingInput = Omit<TTicketBooking, 'status'>;
export type TCreateTicketBookingResponse = Omit<
  TTicketBooking,
  'total_price'
> & {
  id: number;
  total_price: string;
  created_at: Date;
  updated_at: Date;
};
