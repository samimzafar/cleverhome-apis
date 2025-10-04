import axios from "axios";
import { Request, Response } from "express";
import { prisma } from "../../../../../config/Prisma/prisma";
import { APP_CONSTANTS } from "../../../../../constants/AppConstant/app.constants";

export const handleRevenueCatWebhook = async (req: Request, res: Response) => {
  res.sendStatus(200);

  const { event } = req.body;
  const userId = event.app_user_id;
  console.log("📦 Event type:", event.type);
  console.log("🔔 Webhook received for user:", userId);
  try {
    const response = await axios.get(
      `https://api.revenuecat.com/v1/subscribers/${userId}`,
      {
        headers: {
          Authorization: `Bearer ${APP_CONSTANTS.RC_API_KEY}`,
        },
      }
    );
    const entitlements = response.data.subscriber.entitlements;
    const [firstKey] = Object.keys(entitlements);
    let isSubscribed = false;
    let subscriptionExpiresAt = null;
    let productId = null;
    let subscriptionType = null;
    let revenuecatUserId = null;
    if (firstKey) {
      const ent = entitlements[firstKey];
      isSubscribed = new Date(ent.expires_date) > new Date();
      subscriptionExpiresAt = new Date(ent.expires_date);
      subscriptionType = ent.product_identifier;
      productId = ent.product_plan_identifier?.includes("monthly")
        ? "pro:pro-monthly"
        : ent.product_plan_identifier?.includes("yearly")
        ? "pro:pro-yearly"
        : "unknown";
      revenuecatUserId = userId;
    }
    await prisma.user.update({
      where: { id: userId },
      data: {
        isSubscribed,
        subscriptionExpiresAt,
        productId,
        subscriptionType,
        revenuecatUserId,
      },
    });
    console.log("✅ Subscription updated successfully via userId");
  } catch (error) {
    console.error("❌ Webhook processing failed", error);
  }
};

export const getSubscriptionStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  const userId = req.user?.id;
  if (!userId) {
    res.status(400).json({ error: "userId is required" });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    revenuecatUserId: user.revenuecatUserId,
    isSubscribed: user.isSubscribed,
    plan: user.subscriptionType,
    productId: user.productId,
    expiresAt: user.subscriptionExpiresAt,
  });
};