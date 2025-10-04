// src/services/OAuth.service.ts - Enhanced for Gmail API
import { google } from 'googleapis';
import { APP_CONSTANTS } from '../constants/AppConstant/app.constants';

export class OAuth2Service {
  private oauth2Client;
  private readonly GMAIL_SCOPES = [
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.readonly'
  ];

  constructor() {
    // Validate required environment variables
    this.validateEnvironmentVariables();
    
    this.oauth2Client = new google.auth.OAuth2(
      APP_CONSTANTS.GOOGLE_CLIENT_ID,
      APP_CONSTANTS.GOOGLE_CLIENT_SECRET,
      'https://developers.google.com/oauthplayground' // Redirect URL
    );

    this.oauth2Client.setCredentials({
      refresh_token: APP_CONSTANTS.GOOGLE_REFRESH_TOKEN,
    });
  }

  private validateEnvironmentVariables(): void {
    const required = [
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET', 
      'GOOGLE_REFRESH_TOKEN',
      'GMAIL_USER'
    ];

    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    console.log('✅ All OAuth2 environment variables are present');
  }

  async getAccessToken(): Promise<string> {
    try {
      console.log('🔐 Requesting new access token for Gmail API...');
      console.log('📋 Using Client ID:', APP_CONSTANTS.GOOGLE_CLIENT_ID?.substring(0, 20) + '...');
      
      const accessTokenResponse = await this.oauth2Client.getAccessToken();
      
      if (!accessTokenResponse.token) {
        throw new Error('Failed to obtain access token - no token in response');
      }

      console.log('✅ Access token obtained successfully');
      console.log('🔍 Token scopes should include:', this.GMAIL_SCOPES.join(', '));
      
      return accessTokenResponse.token;
    } catch (error: any) {
      console.error('❌ Error getting access token:', error);
      
      // Provide specific error messages for common issues
      if (error.message.includes('deleted_client')) {
        console.error('🚨 SOLUTION: Your OAuth2 client was deleted. You need to:');
        console.error('1. Create new OAuth2 credentials in Google Cloud Console');
        console.error('2. Enable Gmail API in the Google Cloud Console');
        console.error('3. Generate a new refresh token with Gmail scopes');
        console.error('4. Update your environment variables');
      } else if (error.message.includes('invalid_client')) {
        console.error('🚨 SOLUTION: Invalid client credentials. Check your:');
        console.error('1. GOOGLE_CLIENT_ID');
        console.error('2. GOOGLE_CLIENT_SECRET');
        console.error('3. Make sure Gmail API is enabled in Google Cloud Console');
      } else if (error.message.includes('invalid_grant')) {
        console.error('🚨 SOLUTION: Invalid refresh token. You need to:');
        console.error('1. Go to https://developers.google.com/oauthplayground');
        console.error('2. In Step 1, select Gmail API v1 scopes:');
        console.error('   - https://www.googleapis.com/auth/gmail.send');
        console.error('   - https://www.googleapis.com/auth/gmail.readonly');
        console.error('3. Complete the OAuth2 flow and get a new refresh token');
        console.error('4. Update GOOGLE_REFRESH_TOKEN in your .env file');
      } else if (error.message.includes('insufficient_scope')) {
        console.error('🚨 SOLUTION: Insufficient OAuth2 scopes. Required scopes:');
        this.GMAIL_SCOPES.forEach(scope => console.error(`   - ${scope}`));
        console.error('Generate a new refresh token with these scopes');
      }
      
      throw new Error(`OAuth2 token error: ${error.message}`);
    }
  }

  async refreshAccessToken(): Promise<void> {
    try {
      console.log('🔄 Refreshing access token...');
      await this.oauth2Client.getAccessToken();
      console.log('✅ Access token refreshed successfully');
    } catch (error: any) {
      console.error('❌ Error refreshing access token:', error);
      throw new Error(`Failed to refresh token: ${error.message}`);
    }
  }

  // Get the OAuth2 client for use with Gmail API
  getOAuth2Client() {
    return this.oauth2Client;
  }

  // Enhanced test method with Gmail API specific diagnostics
  async testConnection(): Promise<boolean> {
    try {
      console.log('🧪 Starting OAuth2 connection test for Gmail API...');
      console.log('📋 Configuration check:');
      console.log('- Client ID present:', !!APP_CONSTANTS.GOOGLE_CLIENT_ID);
      console.log('- Client Secret present:', !!APP_CONSTANTS.GOOGLE_CLIENT_SECRET);
      console.log('- Refresh Token present:', !!APP_CONSTANTS.GOOGLE_REFRESH_TOKEN);
      console.log('- Gmail User present:', !!APP_CONSTANTS.GMAIL_USER);
      
      const token = await this.getAccessToken();
      console.log('✅ OAuth2 connection test successful');
      console.log('📝 Token preview:', token.substring(0, 20) + '...');
      
      // Test Gmail API access
      await this.testGmailAPIAccess();
      
      return true;
    } catch (error: any) {
      console.error('❌ OAuth2 connection test failed:', error.message);
      return false;
    }
  }

  // Test Gmail API access specifically
  private async testGmailAPIAccess(): Promise<void> {
    try {
      console.log('🧪 Testing Gmail API access...');
      
      const gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
      const profile = await gmail.users.getProfile({ userId: 'me' });
      
      console.log('✅ Gmail API access successful');
      console.log('📧 Connected email:', profile.data.emailAddress);
      console.log('📊 Total messages:', profile.data.messagesTotal);
      
    } catch (error: any) {
      console.error('❌ Gmail API access failed:', error.message);
      
      if (error.code === 403) {
        console.error('🚨 Gmail API not enabled or insufficient permissions');
        console.error('1. Enable Gmail API in Google Cloud Console');
        console.error('2. Ensure OAuth2 consent screen is configured');
        console.error('3. Required scopes:', this.GMAIL_SCOPES.join(', '));
      }
      
      throw error;
    }
  }

  // Method to validate token without making requests
  async validateCredentials(): Promise<{ valid: boolean; error?: string }> {
    try {
      await this.getAccessToken();
      return { valid: true };
    } catch (error: any) {
      return { 
        valid: false, 
        error: error.message 
      };
    }
  }

  // Generate authorization URL for manual token generation
  generateAuthUrl(): string {
    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: this.GMAIL_SCOPES,
      prompt: 'consent'
    });
    
    console.log('🔗 Authorization URL for manual token generation:');
    console.log(authUrl);
    console.log('📝 Required scopes:', this.GMAIL_SCOPES.join(', '));
    
    return authUrl;
  }

  // Helper method to check required scopes
  getRequiredScopes(): string[] {
    return [...this.GMAIL_SCOPES];
  }
}