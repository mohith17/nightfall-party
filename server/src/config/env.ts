const rawOrigin = (process.env.CLIENT_ORIGIN ?? '*').trim();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: rawOrigin === '*' ? '*' : rawOrigin.replace(/\/$/, ''),
  // Public URL used inside push alerts so tapping the notification opens the exact room
  clientPublicUrl: (process.env.CLIENT_PUBLIC_URL ?? 'https://afterhours.pages.dev').trim().replace(/\/$/, ''),
  livekitUrl: (process.env.LIVEKIT_URL ?? '').trim().replace(/\/$/, ''),
  livekitApiKey: (process.env.LIVEKIT_API_KEY ?? '').trim(),
  livekitApiSecret: (process.env.LIVEKIT_API_SECRET ?? '').trim(),

  // Talk-to-Dev Push (ntfy.sh) & Gmail (Resend) — kept strictly on server, never sent to browser
  devAvailable: (process.env.DEV_AVAILABLE ?? 'true').toLowerCase() !== 'false',
  devNtfyUrl: (process.env.DEV_NTFY_URL ?? 'https://ntfy.sh').trim().replace(/\/$/, ''),
  devNtfyTopic: (process.env.DEV_NTFY_TOPIC ?? '').trim(), // Make this long & random like a password!
  devWhatsappPhone: (process.env.DEV_WHATSAPP_PHONE ?? '').trim(),
  devCallmebotKey: (process.env.DEV_CALLMEBOT_APIKEY ?? '').trim(),
  resendApiKey: (process.env.RESEND_API_KEY ?? '').trim(),
  devEmail: (process.env.DEV_EMAIL ?? '').trim(),

  get hasLiveKit(): boolean {
    return Boolean(this.livekitUrl && this.livekitApiKey && this.livekitApiSecret);
  },
};