import { NextResponse } from 'next/server';
import { getGeminiConfig } from '@/lib/ai/client';

export async function GET() {
  const { apiKey, model } = getGeminiConfig();
  return NextResponse.json({
    status: 'ok',
    aiConfigured: Boolean(apiKey),
    model,
    timestamp: new Date().toISOString(),
  });
}
