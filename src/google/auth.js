import fs from 'fs';
import { google } from 'googleapis';
import { config } from '../config.js';

let oauthClient = null;

/**
 * מחזיר OAuth2 client. אם קיים קובץ token טעון אותו.
 */
export function getOAuthClient() {
  if (oauthClient) return oauthClient;

  oauthClient = new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri
  );

  if (fs.existsSync(config.google.tokenPath)) {
    try {
      const tokens = JSON.parse(fs.readFileSync(config.google.tokenPath, 'utf8'));
      oauthClient.setCredentials(tokens);
    } catch (err) {
      console.error('[google] כשל בטעינת token:', err.message);
    }
  }

  // שמירה אוטומטית של token מרוענן
  oauthClient.on('tokens', (tokens) => {
    const current = oauthClient.credentials || {};
    const merged = { ...current, ...tokens };
    fs.writeFileSync(config.google.tokenPath, JSON.stringify(merged, null, 2));
  });

  return oauthClient;
}

export function isAuthorized() {
  const client = getOAuthClient();
  return Boolean(client.credentials && (client.credentials.access_token || client.credentials.refresh_token));
}

export function getAuthUrl() {
  const client = getOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // מבטיח שנקבל refresh_token
    scope: config.google.scopes,
  });
}

export async function handleCallback(code) {
  const client = getOAuthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  fs.writeFileSync(config.google.tokenPath, JSON.stringify(tokens, null, 2));
  return tokens;
}
