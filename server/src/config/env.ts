const rawOrigin = (process.env.CLIENT_ORIGIN ?? '*').trim();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: rawOrigin === '*' ? '*' : rawOrigin.replace(/\/$/, ''),
  clientPublicUrl: (process.env.CLIENT_PUBLIC_URL ?? 'https://nightfall-party.pages.dev').trim().replace(/\/$/, ''),
  livekitUrl: (process.env.LIVEKIT_URL ?? '').trim().replace(/\/$/, ''),
  livekitApiKey: (process.env.LIVEKIT_API_KEY ?? '').trim(),
  livekitApiSecret: (process.env.LIVEKIT_API_SECRET ?? '').trim(),

  adminPin: (process.env.ADMIN_PIN ?? '1123').trim(),
  devAvailable: (process.env.DEV_AVAILABLE ?? 'true').toLowerCase() !== 'false',
  resendApiKey: (process.env.RESEND_API_KEY ?? '').trim(),
  devEmail: (process.env.DEV_EMAIL ?? '').trim(),

  supabaseUrl: (process.env.SUPABASE_URL ?? '').trim().replace(/\/$/, ''),
  supabaseSecretKey: (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim(),

  // Phase 5B: Razorpay UPI Checkout + Optional Direct UPI Fallback
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID ?? '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET ?? '').trim(),
  devUpiId: (process.env.DEV_UPI_ID ?? '').trim(),
  devUpiName: (process.env.DEV_UPI_NAME ?? 'AfterHours Dev').trim(),

  get hasLiveKit(): boolean {
    return Boolean(this.livekitUrl && this.livekitApiKey && this.livekitApiSecret);
  },
  get hasSupabase(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseSecretKey);
  },
  get hasRazorpay(): boolean {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  },
};