import nodemailer, { type Transporter } from 'nodemailer';
import path from 'path';
import fs from 'fs';

export class EmailService {
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    if (process.env.DEMO_MODE === 'true') {
      this.transporter = null;
      return;
    }

    try {
      require('dotenv').config();
    } catch {}
    const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
    const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;

    if (!user || !pass) {
      this.transporter = null;
      return;
    }

    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
    } else {
      // Standard Gmail service transport
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
      });
    }
  }

  /**
   * Helper to locate the official academy logo for email inline embedding (CID attachment)
   */
  private getLogoAttachment(): { path: string; cid: string; filename: string } | null {
    const possiblePaths = [
      path.resolve(__dirname, '../assets/vka-logo.png'),
      path.resolve(__dirname, '../../../public/vka-logo.png'),
      path.resolve(process.cwd(), 'src/assets/vka-logo.png'),
      path.resolve(process.cwd(), '../public/vka-logo.png'),
      path.resolve(process.cwd(), 'public/vka-logo.png'),
      'c:/PROJECTS/xerova client projects/phonics/public/vka-logo.png',
      'c:/PROJECTS/xerova client projects/phonics/backend/src/assets/vka-logo.png'
    ];
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        return { path: p, cid: 'vkalogo', filename: 'vka-logo.png' };
      }
    }
    return null;
  }

  /**
   * Dispatches a password reset email containing the secure token link and the official academy logo.
   */
  async sendPasswordResetEmail(
    toEmail: string,
    recipientName: string,
    rawToken: string,
    requestBaseUrl?: string,
    role?: string
  ): Promise<boolean> {
    if (process.env.DEMO_MODE === 'true') return false;

    const defaultUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.CF_WORKER
        ? 'https://phonics-viji-kids-academy.workers.dev'
        : 'http://localhost:3030';
    const frontendUrl = (requestBaseUrl || process.env.FRONTEND_URL || defaultUrl).replace(/\/$/, '');
    const roleQuery = role ? `&role=${encodeURIComponent(role.toLowerCase())}` : '';
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}${roleQuery}`;
    
    // Explicitly configure from address to vijiskidsacademy@gmail.com
    const fromAddress = (process.env.SMTP_FROM || 'vijiskidsacademy@gmail.com').trim();
    const fromSender = `"Viji Kids Academy" <${fromAddress}>`;

    const logoAtt = this.getLogoAttachment();
    const attachments = logoAtt
      ? [{ filename: logoAtt.filename, path: logoAtt.path, cid: logoAtt.cid }]
      : [];

    const logoHtml = logoAtt
      ? `
        <div style="background-color: #FFFFFF; width: 92px; height: 92px; border-radius: 50%; padding: 4px; margin: 0 auto 16px auto; box-shadow: 0 4px 16px rgba(0,0,0,0.25); text-align: center; line-height: 92px;">
          <img src="cid:${logoAtt.cid}" alt="VIJIS KIDS ACADEMY" width="84" height="84" style="display: inline-block; vertical-align: middle; width: 84px; height: 84px; border-radius: 50%; object-fit: contain;" />
        </div>
      `
      : '';

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password - Viji Kids Academy</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #E2E8F0;">
          
          <!-- Header Banner with Official Website Logo -->
          <tr>
            <td style="background-color: #122144; padding: 32px 24px; text-align: center;">
              ${logoHtml}
              <h1 style="margin: 0; color: #FFFFFF; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">
                VIJIS KIDS <span style="color: #F78C6B;">ACADEMY</span>
              </h1>
              <p style="margin: 6px 0 0 0; color: #94A3B8; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">
                Phonics &amp; Early Literacy
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 36px 32px;">
              <h2 style="margin: 0 0 16px 0; color: #0F172A; font-size: 20px; font-weight: 700;">
                Password Reset Request
              </h2>
              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #334155;">
                Hello <strong>${recipientName || 'Valued Learner'}</strong>,
              </p>
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #475569;">
                We received a request to reset the password for your account associated with <strong>${toEmail}</strong>. Click the button below to set a new password:
              </p>

              <!-- CTA Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 30px 0;">
                <tr>
                  <td align="center" style="border-radius: 12px; background-color: #122144;">
                    <a href="${resetUrl}" target="_blank" style="display: inline-block; padding: 14px 32px; font-size: 15px; font-weight: bold; color: #FFFFFF; text-decoration: none; border-radius: 12px; background-color: #122144; border: 1px solid #1E293B;">
                      Reset Your Password &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Plaintext Link Fallback -->
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #64748B;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>
              <p style="margin: 0 0 24px 0; font-size: 12px; word-break: break-all;">
                <a href="${resetUrl}" target="_blank" style="color: #2563EB; text-decoration: underline;">
                  ${resetUrl}
                </a>
              </p>

              <!-- Security Notice -->
              <div style="background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 12px 16px; border-radius: 6px; margin: 24px 0 0 0;">
                <p style="margin: 0; font-size: 13px; color: #92400E; line-height: 1.5;">
                  <strong>Note:</strong> This password reset link is valid for <strong>1 hour</strong>. If you did not make this request, you can safely ignore this email; your account remains completely secure.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFC; padding: 20px 32px; border-top: 1px solid #E2E8F0; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748B;">
                Need help? Contact us at <a href="mailto:vijiskidsacademy@gmail.com" style="color: #F78C6B; text-decoration: none; font-weight: 600;">vijiskidsacademy@gmail.com</a>
              </p>
              <p style="margin: 0; font-size: 11px; color: #94A3B8;">
                &copy; ${new Date().getFullYear()} Viji Kids Academy. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const textContent = `
Hello ${recipientName || 'Valued Learner'},

We received a request to reset the password for your account associated with ${toEmail}.

Please visit the following link to set your new password:
${resetUrl}

This link is valid for 1 hour. If you did not request this change, please ignore this email.

Need assistance? Contact vijiskidsacademy@gmail.com

- Viji Kids Academy Team
    `;

    // Re-check transporter if env variables were updated at runtime
    if (!this.transporter) {
      this.initTransporter();
    }

    if (!this.transporter) {
      console.warn('[EmailService] Gmail SMTP credentials not configured in backend/.env. Set SMTP_USER and SMTP_PASS to send real emails.');
      console.log(`[EmailService:Fallback Log] Reset link for ${toEmail}: ${resetUrl}`);
      return false;
    }

    try {
      const info = await this.transporter.sendMail({
        from: fromSender,
        to: toEmail,
        replyTo: fromAddress,
        subject: 'Password Reset Instructions - Viji Kids Academy',
        text: textContent,
        html: htmlContent,
        attachments,
      });

      console.log(`[EmailService] Password reset email sent successfully to ${toEmail}. MessageId: ${info.messageId}`);
      return true;
    } catch (error: any) {
      console.error(`[EmailService] Failed to send email to ${toEmail}:`, error.message);
      return false;
    }
  }

  /**
   * Dispatches a confirmation email when password is successfully changed or reset.
   */
  async sendPasswordChangedEmail(
    toEmail: string,
    recipientName: string
  ): Promise<boolean> {
    if (process.env.DEMO_MODE === 'true') return false;

    const fromAddress = (process.env.SMTP_FROM || 'vijiskidsacademy@gmail.com').trim();
    const fromSender = `"Viji Kids Academy" <${fromAddress}>`;

    const logoAtt = this.getLogoAttachment();
    const attachments = logoAtt
      ? [{ filename: logoAtt.filename, path: logoAtt.path, cid: logoAtt.cid }]
      : [];

    const logoHtml = logoAtt
      ? `
        <div style="background-color: #FFFFFF; width: 92px; height: 92px; border-radius: 50%; padding: 4px; margin: 0 auto 16px auto; box-shadow: 0 4px 16px rgba(0,0,0,0.25); text-align: center; line-height: 92px;">
          <img src="cid:${logoAtt.cid}" alt="VIJIS KIDS ACADEMY" width="84" height="84" style="display: inline-block; vertical-align: middle; width: 84px; height: 84px; border-radius: 50%; object-fit: contain;" />
        </div>
      `
      : '';

    const timestamp = new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata'
    }).format(new Date());

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Changed - Viji Kids Academy</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #E2E8F0;">
          
          <!-- Header Banner with Official Website Logo -->
          <tr>
            <td style="background-color: #122144; padding: 32px 24px; text-align: center;">
              ${logoHtml}
              <h1 style="margin: 0; color: #FFFFFF; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">
                VIJIS KIDS <span style="color: #F78C6B;">ACADEMY</span>
              </h1>
              <p style="margin: 6px 0 0 0; color: #94A3B8; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">
                Phonics &amp; Early Literacy
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 36px 32px;">
              <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 12px; padding: 16px; margin-bottom: 24px; text-align: center;">
                <h2 style="margin: 0 0 6px 0; color: #065F46; font-size: 18px; font-weight: 700;">
                  Password Changed Successfully
                </h2>
                <p style="margin: 0; font-size: 13px; color: #047857;">
                  Your account password was updated on <strong>${timestamp} (IST)</strong>
                </p>
              </div>

              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #334155;">
                Hello <strong>${recipientName || 'Valued Learner'}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #475569;">
                This is a confirmation that the password for your Viji Kids Academy account (<strong>${toEmail}</strong>) has been changed successfully.
              </p>

              <!-- Security Notice -->
              <div style="background-color: #FEF2F2; border-left: 4px solid #EF4444; padding: 14px 18px; border-radius: 6px; margin: 24px 0 0 0;">
                <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 700; color: #991B1B;">
                  Did not make this change?
                </p>
                <p style="margin: 0; font-size: 13px; color: #B91C1C; line-height: 1.5;">
                  If you did not make this change, please immediately reset your password on the academy website or contact us at <a href="mailto:vijiskidsacademy@gmail.com" style="color: #991B1B; font-weight: bold; text-decoration: underline;">vijiskidsacademy@gmail.com</a> to secure your account.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFC; padding: 20px 32px; border-top: 1px solid #E2E8F0; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748B;">
                Questions? Contact us at <a href="mailto:vijiskidsacademy@gmail.com" style="color: #F78C6B; text-decoration: none; font-weight: 600;">vijiskidsacademy@gmail.com</a>
              </p>
              <p style="margin: 0; font-size: 11px; color: #94A3B8;">
                &copy; ${new Date().getFullYear()} Viji Kids Academy. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const textContent = `
Hello ${recipientName || 'Valued Learner'},

Your password for ${toEmail} was changed successfully on ${timestamp} (IST).

If you did not perform this change, please contact us immediately at vijiskidsacademy@gmail.com.

- Viji Kids Academy Team
    `;

    if (!this.transporter) {
      this.initTransporter();
    }

    if (!this.transporter) {
      console.warn('[EmailService] SMTP credentials not configured. Skipping confirmation email.');
      return false;
    }

    try {
      const info = await this.transporter.sendMail({
        from: fromSender,
        to: toEmail,
        replyTo: fromAddress,
        subject: 'Password Changed Successfully - Viji Kids Academy',
        text: textContent,
        html: htmlContent,
        attachments,
      });

      console.log(`[EmailService] Password changed notification email sent to ${toEmail}. MessageId: ${info.messageId}`);
      return true;
    } catch (error: any) {
      console.error(`[EmailService] Failed to send password changed email to ${toEmail}:`, error.message);
      return false;
    }
  }

  /**
   * Dispatches an official Welcome & Enrollment email to a newly registered student.
   */
  async sendStudentWelcomeEmail(
    toEmail: string,
    recipientName: string,
    studentIdNumber: string,
    gradeOrLevel?: string
  ): Promise<boolean> {
    if (process.env.DEMO_MODE === 'true') return false;

    const defaultUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.CF_WORKER
        ? 'https://phonics-viji-kids-academy.workers.dev'
        : 'http://localhost:3030';
    const frontendUrl = (process.env.FRONTEND_URL || defaultUrl).replace(/\/$/, '');
    const loginUrl = `${frontendUrl}/student/login`;

    const fromAddress = (process.env.SMTP_FROM || 'sivambigaraju97@gmail.com').trim();
    const fromSender = `"Viji Kids Academy" <${fromAddress}>`;

    const logoAtt = this.getLogoAttachment();
    const attachments = logoAtt
      ? [{ filename: logoAtt.filename, path: logoAtt.path, cid: logoAtt.cid }]
      : [];

    const logoHtml = logoAtt
      ? `
        <div style="background-color: #FFFFFF; width: 92px; height: 92px; border-radius: 50%; padding: 4px; margin: 0 auto 16px auto; box-shadow: 0 4px 16px rgba(0,0,0,0.25); text-align: center; line-height: 92px;">
          <img src="cid:${logoAtt.cid}" alt="VIJIS KIDS ACADEMY" width="84" height="84" style="display: inline-block; vertical-align: middle; width: 84px; height: 84px; border-radius: 50%; object-fit: contain;" />
        </div>
      `
      : '';

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Viji Kids Academy</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #E2E8F0;">
          
          <!-- Header Banner with Official Website Logo -->
          <tr>
            <td style="background-color: #122144; padding: 32px 24px; text-align: center;">
              ${logoHtml}
              <h1 style="margin: 0; color: #FFFFFF; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">
                VIJIS KIDS <span style="color: #F78C6B;">ACADEMY</span>
              </h1>
              <p style="margin: 6px 0 0 0; color: #94A3B8; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">
                Phonics &amp; Early Literacy
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 36px 32px;">
              <div style="background-color: #FEF3C7; border: 1px solid #FDE68A; border-radius: 12px; padding: 16px; margin-bottom: 24px; text-align: center;">
                <h2 style="margin: 0 0 6px 0; color: #92400E; font-size: 18px; font-weight: 800;">
                  Welcome to the Academy!
                </h2>
                <p style="margin: 0; font-size: 13px; color: #B45309; font-weight: 600;">
                  Your student account is now active and ready.
                </p>
              </div>

              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #334155;">
                Hello <strong>${recipientName || 'Student'}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #475569;">
                Congratulations and welcome to <strong>Viji Kids Academy</strong>! Your account has been created successfully. You can now log into your student learning portal to access live Zoom classes, study notes, worksheets, and schedule.
              </p>

              <!-- Credentials Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; margin: 20px 0; padding: 18px;">
                <tr>
                  <td style="padding: 6px 12px; font-size: 13px; color: #64748B; font-weight: 600;">Official Student ID:</td>
                  <td style="padding: 6px 12px; font-size: 14px; color: #122144; font-weight: 800; font-family: monospace;">${studentIdNumber}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 12px; font-size: 13px; color: #64748B; font-weight: 600;">Registered Email:</td>
                  <td style="padding: 6px 12px; font-size: 14px; color: #122144; font-weight: 700;">${toEmail}</td>
                </tr>
                ${gradeOrLevel ? `
                <tr>
                  <td style="padding: 6px 12px; font-size: 13px; color: #64748B; font-weight: 600;">Program / Level:</td>
                  <td style="padding: 6px 12px; font-size: 14px; color: #F78C6B; font-weight: 700;">${gradeOrLevel}</td>
                </tr>` : ''}
              </table>

              <!-- CTA Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0 20px 0;" width="100%">
                <tr>
                  <td align="center">
                    <a href="${loginUrl}" target="_blank" style="display: inline-block; padding: 14px 36px; font-size: 15px; font-weight: bold; color: #FFFFFF; text-decoration: none; border-radius: 12px; background-color: #122144; box-shadow: 0 4px 12px rgba(18,33,68,0.25);">
                      Sign In to Student Portal &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Help Info -->
              <div style="background-color: #EFF6FF; border-left: 4px solid #3B82F6; padding: 12px 16px; border-radius: 6px; margin: 24px 0 0 0;">
                <p style="margin: 0; font-size: 13px; color: #1E40AF; line-height: 1.5;">
                  <strong>Tip:</strong> You can sign in using either your <strong>Email address</strong> or your <strong>Student ID (${studentIdNumber})</strong>.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFC; padding: 20px 32px; border-top: 1px solid #E2E8F0; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748B;">
                Need help or have questions? Contact us at <a href="mailto:vijiskidsacademy@gmail.com" style="color: #F78C6B; text-decoration: none; font-weight: 600;">vijiskidsacademy@gmail.com</a>
              </p>
              <p style="margin: 0; font-size: 11px; color: #94A3B8;">
                &copy; ${new Date().getFullYear()} Viji Kids Academy. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const textContent = `
Hello ${recipientName || 'Student'},

Welcome to Viji Kids Academy!

Your student account is now active:
- Student ID: ${studentIdNumber}
- Email: ${toEmail}
${gradeOrLevel ? `- Level: ${gradeOrLevel}` : ''}

Sign in to your Student Portal here:
${loginUrl}

If you have any questions, reach out to vijiskidsacademy@gmail.com.

Best regards,
Viji Kids Academy Team
    `;

    if (!this.transporter) {
      this.initTransporter();
    }

    if (!this.transporter) {
      console.warn('[EmailService] SMTP credentials not configured. Skipping welcome email.');
      return false;
    }

    try {
      const info = await this.transporter.sendMail({
        from: fromSender,
        to: toEmail,
        replyTo: fromAddress,
        subject: `Welcome to Viji Kids Academy! Your Student ID: ${studentIdNumber}`,
        text: textContent,
        html: htmlContent,
        attachments,
      });

      console.log(`[EmailService] Student welcome email sent successfully to ${toEmail}. MessageId: ${info.messageId}`);
      return true;
    } catch (error: any) {
      console.error(`[EmailService] Failed to send student welcome email to ${toEmail}:`, error.message);
      return false;
    }
  }
}

export const emailService = new EmailService();
