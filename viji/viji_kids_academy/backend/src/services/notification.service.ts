import { prisma } from '../db';
import { NotificationType } from '@prisma/client';

export type DeliveryChannel = 'IN_APP' | 'EMAIL' | 'WHATSAPP_SMS';

export interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, any>;
  channels?: DeliveryChannel[];
}

export interface MultiChannelDispatchResult {
  inAppDelivered: boolean;
  emailDispatched: boolean;
  whatsAppDispatched: boolean;
  errors?: string[];
}

/**
 * Extensible multi-channel notification dispatcher supporting In-App, Email, and WhatsApp/SMS.
 */
class NotificationService {
  /**
   * Create an in-app notification and dispatch to requested channels (Email, WhatsApp/SMS).
   */
  async send(params: CreateNotificationParams): Promise<MultiChannelDispatchResult> {
    const { userId, type, title, message, metadata, channels = ['IN_APP'] } = params;
    const result: MultiChannelDispatchResult = {
      inAppDelivered: false,
      emailDispatched: false,
      whatsAppDispatched: false,
      errors: [],
    };

    try {
      // 1. In-App Notification (Always stored in database for user inbox)
      if (channels.includes('IN_APP')) {
        await prisma.notification.create({
          data: {
            userId,
            type,
            title,
            message,
            metadata: metadata || undefined,
            isRead: false,
          },
        });
        result.inAppDelivered = true;
      }

      // 2. Multi-channel architecture: Email Channel Dispatcher
      if (channels.includes('EMAIL')) {
        try {
          await this.dispatchEmail(userId, title, message, type);
          result.emailDispatched = true;
        } catch (err: any) {
          result.errors?.push(`Email delivery failed: ${err.message}`);
        }
      }

      // 3. Multi-channel architecture: WhatsApp / SMS Channel Dispatcher
      if (channels.includes('WHATSAPP_SMS')) {
        try {
          await this.dispatchWhatsApp(userId, title, message, type);
          result.whatsAppDispatched = true;
        } catch (err: any) {
          result.errors?.push(`WhatsApp delivery failed: ${err.message}`);
        }
      }
    } catch (error: any) {
      console.error('Failed to create notification:', error);
      result.errors?.push(error.message);
    }

    return result;
  }

  /**
   * Send notification to multiple users simultaneously
   */
  async sendMany(userIds: string[], params: Omit<CreateNotificationParams, 'userId'>): Promise<void> {
    for (const userId of userIds) {
      await this.send({ ...params, userId });
    }
  }

  /**
   * Pluggable Email Dispatcher
   * Ready for SMTP / SendGrid / AWS SES integration
   */
  private async dispatchEmail(userId: string, title: string, message: string, type: NotificationType): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });

    if (!user || !user.email) return;

    // Log structured email dispatch event
    console.log(`[Notification:Email] Sending to ${user.email} (${user.name}) [${type}]: ${title}`);
    // Future integration point:
    // await mailer.sendMail({ to: user.email, subject: title, text: message });
  }

  /**
   * Pluggable WhatsApp / SMS Dispatcher
   * Ready for Twilio / WhatsApp Cloud API integration
   */
  private async dispatchWhatsApp(userId: string, title: string, message: string, type: NotificationType): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, name: true },
    });

    if (!user || !user.phone) return;

    // Log structured WhatsApp dispatch event
    console.log(`[Notification:WhatsApp] Sending to ${user.phone} (${user.name}) [${type}]: ${title} - ${message}`);
    // Future integration point:
    // await whatsAppClient.sendMessage(user.phone, `${title}\n\n${message}`);
  }
}

export const notificationService = new NotificationService();
