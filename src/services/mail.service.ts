// src/services/mail.service.ts - Using Gmail API instead of SMTP
import { google } from 'googleapis';
import { OAuth2Service } from './OAuth.service';
import { APP_CONSTANTS } from '../constants/AppConstant/app.constants';


type OtpType = 'register' | 'forgot-password' | 'delete-account';

export class MailService {
  private oauth2Service: OAuth2Service;
  private gmail: any;

  constructor() {
    this.oauth2Service = new OAuth2Service();
    this.initializeGmailAPI();
  }

  private async initializeGmailAPI(): Promise<void> {
    try {
      console.log('🔧 Initializing Gmail API...');
      
      // Get OAuth2 client from the OAuth2Service
      const oauth2Client = new google.auth.OAuth2(
        APP_CONSTANTS.GOOGLE_CLIENT_ID,
        APP_CONSTANTS.GOOGLE_CLIENT_SECRET,
        'https://developers.google.com/oauthplayground'
      );

      oauth2Client.setCredentials({
        refresh_token: APP_CONSTANTS.GOOGLE_REFRESH_TOKEN,
      });

      // Initialize Gmail API
      this.gmail = google.gmail({ version: 'v1', auth: oauth2Client });
      console.log('✅ Gmail API initialized successfully');
      
    } catch (error: any) {
      console.error('❌ Error initializing Gmail API:', error);
      throw new Error(`Failed to initialize Gmail API: ${error.message}`);
    }
  }

  private createEmailMessage(to: string, subject: string, htmlContent: string): string {
    const emailLines = [
      `From: "CleverHome" <${APP_CONSTANTS.GMAIL_USER}>`,
      `To: ${to}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=utf-8',
      '',
      htmlContent
    ];

    const email = emailLines.join('\r\n');
    
    // Convert to base64url format (required by Gmail API)
    return Buffer.from(email)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  async sendOtp(email: string, otp: string, type: OtpType = 'register'): Promise<void> {
  try {
    console.log(`📨 Starting Gmail API email send process...`);
    console.log(`- To: ${email}`);
    console.log(`- Type: ${type}`);
    console.log(`- OTP: ${otp}`);

    if (!this.gmail) {
      await this.initializeGmailAPI();
    }

    const subject =
      type === 'forgot-password'
        ? 'Reset Your Password'
        : type === 'delete-account'
        ? 'Confirm Account Deletion'
        : 'Verify Your Email';

    const htmlContent =
      type === 'forgot-password'
        ? this.generateForgotPasswordTemplate(otp)
        : type === 'delete-account'
        ? this.generateDeleteAccountTemplate(otp)
        : this.generateRegistrationTemplate(otp);

    const encodedMessage = this.createEmailMessage(email, subject, htmlContent);

    console.log('📤 Sending email via Gmail API...');

    const result = await this.gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });

    console.log('✅ Email sent successfully via Gmail API!');
    console.log('Message ID:', result.data.id);
    console.log('Thread ID:', result.data.threadId);
  } catch (error: any) {
    console.error(`❌ Error sending ${type} OTP email to ${email}:`);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      status: error.status,
      errors: error.errors,
    });

    throw new Error(`Failed to send email via Gmail API: ${error.message}`);
  }
}


  // Test method to verify Gmail API connection
  async testConnection(): Promise<boolean> {
    try {
      console.log('🧪 Testing Gmail API connection...');
      
      if (!this.gmail) {
        await this.initializeGmailAPI();
      }

      // Test by getting user profile
      const profile = await this.gmail.users.getProfile({
        userId: 'me',
      });

      console.log('✅ Gmail API connection test successful');
      console.log('Email address:', profile.data.emailAddress);
      console.log('Messages total:', profile.data.messagesTotal);
      console.log('Threads total:', profile.data.threadsTotal);
      
      return true;
    } catch (error: any) {
      console.error('❌ Gmail API connection test failed:', error.message);
      return false;
    }
  }

  // Test method to send actual email
  async sendTestEmail(toEmail: string): Promise<void> {
    try {
      console.log('🧪 Sending test email via Gmail API...');
      await this.sendOtp(toEmail, '1234', 'register');
      console.log('✅ Test email sent successfully');
    } catch (error) {
      console.error('❌ Test email failed:', error);
      throw error;
    }
  }

  // Method to check Gmail API quota/limits
  async checkQuota(): Promise<void> {
    try {
      console.log('📊 Checking Gmail API quota...');
      
      if (!this.gmail) {
        await this.initializeGmailAPI();
      }

      const profile = await this.gmail.users.getProfile({
        userId: 'me',
      });

      console.log('✅ Gmail API quota check successful');
      console.log('Current email:', profile.data.emailAddress);
      
      // Note: Gmail API has generous limits:
      // - 1 billion quota units per day
      // - 250 quota units per user per second
      // - Each send operation costs 100 quota units
      console.log('📝 Daily quota allows ~10 million emails');
      
    } catch (error: any) {
      console.error('❌ Gmail API quota check failed:', error.message);
      throw error;
    }
  }

  private generateRegistrationTemplate(otp: string): string {
    return `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                  background: linear-gradient(135deg, #CC00FF, #C042F4E5, #8C66EEED, #6184E9F5);
                  padding: 40px; color: white; border-radius: 12px;">
        <div style="max-width: 500px; margin: auto; background: rgba(255,255,255,0.1); padding: 30px; border-radius: 10px;">
          <h2>🔐 One-Time Password (OTP)</h2>
          <p>Use the following code to complete your registration with <strong>Clever Home</strong>:</p>
          <div style="font-size: 32px; font-weight: bold; text-align: center; background: white; color: #CC00FF; padding: 10px; border-radius: 6px; margin: 20px 0;">${otp}</div>
          <p>This code is valid for <strong>10 minutes</strong>.</p>
          <p style="font-size: 12px; color: rgba(255,255,255,0.7); margin-top: 20px;">
            If you didn't request this code, please ignore this email.
          </p>
        </div>
      </div>
    `;
  }

  private generateForgotPasswordTemplate(otp: string): string {
    return `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                  background: linear-gradient(135deg, #CC00FF, #C042F4E5, #8C66EEED, #6184E9F5);
                  padding: 40px; color: white; border-radius: 12px;">
        <div style="max-width: 500px; margin: auto; background: rgba(255,255,255,0.1); padding: 30px; border-radius: 10px;">
          <h2>🔁 Reset Your Password</h2>
          <p>You recently requested to reset your password for <strong>Clever Home</strong>. Use the code below to proceed:</p>
          <div style="font-size: 32px; font-weight: bold; text-align: center; background: white; color: #CC00FF; padding: 10px; border-radius: 6px; margin: 20px 0;">${otp}</div>
          <p>This OTP is valid for <strong>10 minutes</strong>.</p>
          <p>If you didn't request this, please ignore this message and your password will remain unchanged.</p>
          <p style="font-size: 12px; color: rgba(255,255,255,0.7); margin-top: 20px;">
            For security reasons, this link will expire in 10 minutes.
          </p>
        </div>
      </div>
    `;
  }
  private generateDeleteAccountTemplate(otp: string): string {
  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background: linear-gradient(135deg, #FF5C5C, #FF6F61, #F55D3E, #FF1E00);
                padding: 40px; color: white; border-radius: 12px;">
      <div style="max-width: 500px; margin: auto; background: rgba(255,255,255,0.1); padding: 30px; border-radius: 10px;">
        <h2>🗑️ Confirm Account Deletion</h2>
        <p>Use the following code to confirm the deletion of your <strong>Clever Home</strong> account:</p>
        <div style="font-size: 32px; font-weight: bold; text-align: center; background: white; color: #FF1E00; padding: 10px; border-radius: 6px; margin: 20px 0;">${otp}</div>
        <p>This code is valid for <strong>10 minutes</strong>.</p>
        <p style="font-size: 12px; color: rgba(255,255,255,0.7); margin-top: 20px;">
          If you didn’t request this, you can safely ignore this message. Your account will not be deleted.
        </p>
      </div>
    </div>
  `;
}

}