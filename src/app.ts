import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.route";
import eventRoutes from "./modules/event/event.route";
import bookingRoutes from "./modules/booking/booking.route";

const app = express();
app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;