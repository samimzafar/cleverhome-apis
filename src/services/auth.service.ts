// // src/services/Mail.service.ts
// import { google } from 'googleapis';
// import nodemailer from 'nodemailer';
// import { APP_CONSTANTS } from '../constants/AppConstant/app.constants';

// export class MailService {
//   private oAuth2Client;

//   constructor() {
//     this.validateEnv();
//     this.oAuth2Client = new google.auth.OAuth2(
//       APP_CONSTANTS.GOOGLE_CLIENT_ID,
//       APP_CONSTANTS.GOOGLE_CLIENT_SECRET,
//       'https://developers.google.com/oauthplayground'
//     );

//     this.oAuth2Client.setCredentials({
//       refresh_token: APP_CONSTANTS.GOOGLE_REFRESH_TOKEN,
//     });
//   }

//   private validateEnv(): void {
//     const required = [
//       'GOOGLE_CLIENT_ID',
//       'GOOGLE_CLIENT_SECRET',
//       'GOOGLE_REFRESH_TOKEN',
//       'GMAIL_USER',
//     ];
//     const missing = required.filter((key) => !process.env[key]);
//     if (missing.length > 0) {
//       throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
//     }
//   }

//   private async getAccessToken(): Promise<string> {
//     try {
//       const res = await this.oAuth2Client.getAccessToken();
//       if (!res.token) {
//         throw new Error('No access token returned from Google');
//       }
//       return res.token;
//     } catch (error: any) {
//       console.error('❌ Failed to get access token:', error);
//       throw new Error(`OAuth2 error: ${error.message}`);
//     }
//   }

//   async sendOtp(recipientEmail: string, otp: string): Promise<void> {
//     try {
//       console.log(`📨 Sending OTP to ${recipientEmail}...`);
//       const accessToken = await this.getAccessToken();

//       const transport = nodemailer.createTransport({
//         service: 'gmail',
//         auth: {
//           type: 'OAuth2',
//           user: APP_CONSTANTS.GMAIL_USER,
//           clientId: APP_CONSTANTS.GOOGLE_CLIENT_ID,
//           clientSecret: APP_CONSTANTS.GOOGLE_CLIENT_SECRET,
//           refreshToken: APP_CONSTANTS.GOOGLE_REFRESH_TOKEN,
//           accessToken,
//         },
//       });

//       const mailOptions = {
//         from: `CleverHome <${APP_CONSTANTS.GMAIL_USER}>`,
//         to: recipientEmail,
//         subject: 'Your OTP Code',
//         text: `Your OTP is: ${otp}`,
//       };

//       const result = await transport.sendMail(mailOptions);
//       console.log('✅ Email sent:', result.response);
//     } catch (error: any) {
//       console.error('❌ Error sending OTP email:', error);
//       throw new Error(`Failed to send OTP email: ${error.message}`);
//     }
//   }

//   async sendTestEmail(): Promise<void> {
//     await this.sendOtp(APP_CONSTANTS.GMAIL_USER, '123456');
//   }
// }
