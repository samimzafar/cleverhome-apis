import express from "express";
import authRoutes from "./modules/user/interfaces/http/routes/auth.routes";
import addressRoutes from "./modules/user/interfaces/http/routes/address.routes";
import systemRoutes from "./modules/system/interfaces/http/routes/system.routes";
import taskRoutes from "./modules/task/interfaces/http/routes/task.routes";
import notificationRoutes from "./modules/notifications/interfaces/http/routes/notifications.routes";
import subscriptionRoutes from "./modules/subscription/interfaces/http/routes/subscription.routes";
import paymentMethodRoutes from "./modules/subscription/interfaces/http/routes/setupIntent.Routes";
import shoppingListRoutes from "./modules/shoppingList/interfaces/http/routes/shopping-list.routes";
import { storeFinderRoutes } from "./modules/store-finder/interfaces/http/routes/store-finder.routes";
import aiRoutes from "./modules/ai-assistant/interfaces/http/routes/ai.routes";
import { APP_CONSTANTS } from "./constants/AppConstant/app.constants";
import "./config/Env/.env";
import profileRoutes from "./modules/user/interfaces/http/routes/profile.routes";
import webhookRoutes from './modules/subscription/interfaces/http/routes/revenueCat.webhook.routes';
import revenueWebhookRoutes from './modules/subscription/interfaces/http/routes/revenueCat.webhook.routes';

import cors from "cors";
import healthRoutes from "./modules/user/interfaces/http/routes/health.routes";
import { TaskSchedulerService } from "./modules/task/infrastructure/services/task-scheduler.service";
import { taskNotificationService } from "./services/taskNotification.service";
import { prisma } from "./config/Prisma/prisma";
import { defaultLimiter } from "./middleware/rate-limit.middleware";
import { assertPrismaConnection } from "./config/Prisma/prisma-health";
// import { swaggerService } from "./services/swagger.service"; // Import swagger service

// Export the instances to be used by health check
export let taskSchedulerServiceInstance: TaskSchedulerService | null = null;
export let taskNotificationServiceInstance = taskNotificationService;

async function bootstrap() {
  try {
    // Assert database connection first
    await assertPrismaConnection();

    // Initialize the task scheduler
    taskSchedulerServiceInstance = new TaskSchedulerService();

    try {
      await taskSchedulerServiceInstance.initialize();
    } catch (err) {
      console.error("❌ Failed to initialize Task Scheduler Service:", err);
      taskSchedulerServiceInstance = null;
    }

    // Initialize the task notification service
    try {
      await taskNotificationService.initialize();
    } catch (err) {
      console.error("❌ Failed to initialize Task Notification Service:", err);
    }

    const app = express();


    // stripe-webhook
    // app.use('/webhook', webhookRoutes);

    // Middleware setup
    app.set("trust proxy", true); 
    app.use(express.json());
    app.use(cors()); 
    app.use(defaultLimiter);

    // revenuecat-webhook
    app.use('/webhook',revenueWebhookRoutes);

    // API Routes
    app.use("/auth/users", authRoutes);
    app.use("/profile", profileRoutes);
    app.use("/address", addressRoutes);
    app.use("/systems", systemRoutes);
    app.use("/tasks", taskRoutes);
    app.use("/health", healthRoutes);
    app.use("/notifications", notificationRoutes);
    app.use("/subscription", subscriptionRoutes);
    app.use("/webhook", webhookRoutes); 
    app.use("/payment-methods", paymentMethodRoutes);
    app.use("/shopping-list", shoppingListRoutes);
    app.use("/near-by-store", storeFinderRoutes);
    app.use("/ai", aiRoutes); // ✅ New AI Assistant rou

    // Setup Swagger Documentation (no session required)
    // swaggerService.setupSwagger(app, Number(APP_CONSTANTS.PORT));

    // Start server
    app.listen(APP_CONSTANTS.PORT, () => {
      console.log(`✅ Server is running on port ${APP_CONSTANTS.PORT}`);
      console.log(`🤖 AI Assistant available at: /ai/generate`);
      console.log(`🔍 AI Health check available at: /ai/health`);
    });

    // Register shutdown handler
    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (err) {
    console.error("❌ Fatal startup error:", err);
    process.exit(1);
  }
}

async function gracefulShutdown() {
  console.log("🛑 Shutting down application...");

  // Shutdown task scheduler if it exists
  if (taskSchedulerServiceInstance) {
    taskSchedulerServiceInstance.shutdown();
  }

  // Shutdown task notification service
  taskNotificationService.shutdown();

  // Close database connection
  await prisma.$disconnect();

  process.exit(0);
}

bootstrap().catch((err) => {
  console.error("❌ Fatal bootstrap error:", err);
  process.exit(1);
});