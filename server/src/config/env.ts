const rawOrigin = (process.env.CLIENT_ORIGIN ?? '*').trim();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: rawOrigin === '*' ? '*' : rawOrigin.replace(/\/$/, ''),
  clientPublicUrl: (process.env.CLIENT_PUBLIC_URL ?? 'https://afterhours.pages.dev').trim().replace(/\/$/, ''),
  livekitUrl: (process.env.LIVEKIT_URL ?? '').trim().replace(/\/$/, ''),
  livekitApiKey: (process.env.LIVEKIT_API_KEY ?? '').trim(),
  livekitApiSecret: (process.env.LIVEKIT_API_SECRET ?? '').trim(),

  // Admin verification PIN (defaults to 1123; override via ADMIN_PIN in Render if you ever change it)
  adminPin: (process.env.ADMIN_PIN ?? '1123').trim(),

  // Talk-to-Dev ntfy.sh Push & Resend Gmail — kept strictly server-side
  devAvailable: (process.env.DEV_AVAILABLE ?? 'true').toLowerCase() !== 'false',
  devNtfyUrl: (process.env.DEV_NTFY_URL ?? 'https://ntfy.sh').trim().replace(/\/$/, ''),
  devNtfyTopic: (process.env.DEV_NTFY_TOPIC ?? '').trim(),
  devNtfyToken: (process.env.DEV_NTFY_TOKEN ?? '').trim(), // Optional ntfy access token
  resendApiKey: (process.env.RESEND_API_KEY ?? '').trim(),
  devEmail: (process.env.DEV_EMAIL ?? '').trim(),

  get hasLiveKit(): boolean {
    return Boolean(this.livekitUrl && this.livekitApiKey && this.livekitApiSecret);
  },
};