import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../errors/AppError';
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

async function getAllEvents(req: Request, res: Response, next: NextFunction) {
  try {
    const rawSearch = req.query.search;
    const search =
      typeof rawSearch === 'string' && rawSearch.trim() !== ''
        ? rawSearch.trim()
        : undefined;

    const events = await eventService.getAllEventsFromDB(search);
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Events retrieved successfully',
      data: events,
    });
  } catch (error) {
    next(error);
  }
}

async function getEventById(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'Invalid event ID');
    }
    const event = await eventService.getEventByIdFromDB(id);
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Event retrieved successfully',
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

async function updateEvent(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'Invalid event ID');
    }

    const organizerId = req.user!.id;
    const updatedEvent = await eventService.updateEventInDB(
      id,
      organizerId,
      req.body,
    );

    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Event updated successfully',
      data: updatedEvent,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteEvent(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'Invalid event ID');
    }
    const organizerId = req.user!.id;
    await eventService.deleteEventFromDB(id, organizerId);
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Event deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

export const eventController = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
