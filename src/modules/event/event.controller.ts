import { RequestHandler } from "express";
import { sendSuccess } from "../../utils/response";
import * as eventService from "./event.service";

export const createEvent: RequestHandler = async (req, res) => {
  // organizer_id comes from the verified token, never from the request body.
  const event = await eventService.createEvent(req.user.id, req.body);
  sendSuccess(res, 201, "Event created successfully", event);
};

export const getEvents: RequestHandler = async (req, res) => {
  const search = req.query.search as string | undefined;
  const events = await eventService.getEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
};

export const getEventById: RequestHandler = async (req, res) => {
  const event = await eventService.getEventById(Number(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
};

export const updateEvent: RequestHandler = async (req, res) => {
  const event = await eventService.updateEvent(
    Number(req.params.id),
    req.user.id,
    req.body,
  );
  sendSuccess(res, 200, "Event updated successfully", event);
};

export const deleteEvent: RequestHandler = async (req, res) => {
  await eventService.deleteEvent(Number(req.params.id), req.user.id);
  sendSuccess(res, 200, "Event deleted successfully", null);
};
