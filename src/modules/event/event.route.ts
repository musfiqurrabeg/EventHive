import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as eventController from "./event.controller";
import {
  createEventSchema,
  idParamSchema,
  searchQuerySchema,
  updateEventSchema,
} from "./event.validation";

const router = Router();

// Public
router.get("/", validate({ query: searchQuerySchema }), eventController.getEvents);
router.get("/:id", validate({ params: idParamSchema }), eventController.getEventById);

// Organizers only
router.post(
  "/",
  authenticate,
  authorize("organizer"),
  validate({ body: createEventSchema }),
  eventController.createEvent,
);

// Owner only: the service checks "exists (404), then owner (403)"
router.patch(
  "/:id",
  authenticate,
  validate({ params: idParamSchema, body: updateEventSchema }),
  eventController.updateEvent,
);
router.delete(
  "/:id",
  authenticate,
  validate({ params: idParamSchema }),
  eventController.deleteEvent,
);

export default router;
