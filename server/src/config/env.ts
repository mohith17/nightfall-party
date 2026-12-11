const rawOrigin = (process.env.CLIENT_ORIGIN ?? '*').trim();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: rawOrigin === '*' ? '*' : rawOrigin.replace(/\/$/, ''),
  cfAppId: process.env.CF_REALTIME_APP_ID ?? '',
  cfApiToken: process.env.CF_REALTIME_API_TOKEN ?? '',
  get hasCloudflareVoice(): boolean {
    return Boolean(this.cfAppId && this.cfApiToken);
  },
};