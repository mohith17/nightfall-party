export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? '*',
  cfAppId: process.env.CF_REALTIME_APP_ID ?? '',
  cfApiToken: process.env.CF_REALTIME_API_TOKEN ?? '',
  get hasCloudflareVoice(): boolean {
    return Boolean(this.cfAppId && this.cfApiToken);
  },
};