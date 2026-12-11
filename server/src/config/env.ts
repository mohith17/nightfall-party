const rawOrigin = (process.env.CLIENT_ORIGIN ?? '*').trim();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: rawOrigin === '*' ? '*' : rawOrigin.replace(/\/$/, ''),
  livekitUrl: (process.env.LIVEKIT_URL ?? '').trim().replace(/\/$/, ''),
  livekitApiKey: (process.env.LIVEKIT_API_KEY ?? '').trim(),
  livekitApiSecret: (process.env.LIVEKIT_API_SECRET ?? '').trim(),
  get hasLiveKit(): boolean {
    return Boolean(this.livekitUrl && this.livekitApiKey && this.livekitApiSecret);
  },
};