import type { NextFunction, Request, Response } from 'express';
import { sendResponse } from '../../utils/sendResponse';
import { eventService } from './event.service';

async function createEvent(req: Request, res: Response, next: NextFunction) {
  try {
    const newEvent = await eventService.createEventInDB(req.body, req.user!.id);
    return sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Event created successfully',
      data: newEvent,
    });
  } catch (error) {
    next(error);
  }
}

export const eventController = {
  createEvent,
};
