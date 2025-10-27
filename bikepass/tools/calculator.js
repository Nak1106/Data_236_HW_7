import { evaluate } from 'mathjs';

export default async function calculator({ expression, units }) {
  const start = Date.now();
  if (!/^[0-9+\-*/().\s]+$/.test(expression)) {
    return { success: false, error: 'Expression rejected by whitelist.' };
  }
  try {
    const value = Number(evaluate(expression));
    return {
      success: true,
      data: { value, units },
      ts: new Date().toISOString(),
      latency_ms: Date.now() - start
    };
  } catch (err) {
    return { success: false, error: String(err), ts: new Date().toISOString() };
  }
}

