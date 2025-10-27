export function interpretPassages(passages) {
  const found = {
    membershipMonthly: null,
    includedMinutesMember: null,
    includedMinutesNonMember: null,
    perMinuteClassic: null,
    perMinuteEbike: null,
    unlockFee: null,
    singleRideBase: null,
    citations: []
  };
  const capture = (txt, key, rxps) => {
    for (const r of rxps) {
      const m = txt.match(r);
      if (m && !found[key]) {
        found[key] = Number(m[1] || m[2]);
        console.log(`[policyInterpreter] Found ${key}: ${found[key]} from "${txt.substring(0, 100)}"`);
      }
    }
  };
  for (const p of passages) {
    const t = p.text;
    // Annual membership (convert to monthly)
    if (!found.membershipMonthly) {
      const annualMatch = t.match(/\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*year/i);
      if (annualMatch) {
        found.membershipMonthly = Math.round(Number(annualMatch[1]) / 12 * 100) / 100;
        console.log(`[policyInterpreter] Found annual membership: $${annualMatch[1]}/year = $${found.membershipMonthly}/month`);
      }
    }
    // Monthly membership
    capture(t, 'membershipMonthly', [
      /\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*month/i,
      /\$([0-9]+(?:\.[0-9]{1,2})?)\s*monthly/i
    ]);
    // Single ride base price
    capture(t, 'singleRideBase', [
      /\$([0-9]+(?:\.[0-9]{1,2})?)\s+for\s+\d+\s*mins?/i,
      /single\s+ride[^\$]{0,30}\$([0-9]+(?:\.[0-9]{1,2})?)/i
    ]);
    // Included minutes - look for "30 minutes" or "45-minute rides"
    capture(t, 'includedMinutesNonMember', [
      /for\s+(\d+)\s*mins?/i,
      /(\d+)\s*min(?:ute)?s?\s+(?:ride|included)/i
    ]);
    capture(t, 'includedMinutesMember', [
      /unlimited\s+(\d+)[-\s]?minute\s+rides/i,
      /(\d+)[-\s]?minute\s+rides\s+on\s+classic/i
    ]);
    // Per-minute rates
    capture(t, 'perMinuteClassic', [
      /additional\s+\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*min(?:ute)?/i,
      /\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*min(?:ute)?/i,
      /([0-9]+(?:\.[0-9]{1,2})?)\s*cents?\s*per\s*minute/i
    ]);
    // E-bike typically costs more - look for specific ebike mentions
    if (t.toLowerCase().includes('ebike') || t.toLowerCase().includes('e-bike')) {
      capture(t, 'perMinuteEbike', [
        /\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*min(?:ute)?/i,
        /([0-9]+(?:\.[0-9]{1,2})?)\s*cents?\s*per\s*minute/i
      ]);
    }

    found.citations.push({ text: t, source: p.source, score: p.score });
  }

  // Defaults if not found
  if (!found.includedMinutesNonMember && found.singleRideBase) {
    found.includedMinutesNonMember = 30; // Citi Bike default
  }
  if (!found.includedMinutesMember) {
    found.includedMinutesMember = 45; // Citi Bike member default
  }
  if (!found.perMinuteClassic) {
    found.perMinuteClassic = 0.38; // Citi Bike default from pricing page
  }

  console.log('[policyInterpreter] Final extracted values:', JSON.stringify(found, null, 2));
  return found;
}