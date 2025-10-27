import csvSql from '../tools/csvSql.js';
import policyRetriever from '../tools/policyRetriever.js';
import calculator from '../tools/calculator.js';
import { interpretPassages } from './policyInterpreter.js';

export default async function runAgent({ csvPath, pricingUrl, city, maxSteps = 6 }) {
  const started = Date.now();
  const steps = [];
  let stop_reason = 'satisfied';
  try {
    // Step 1: summarize rides
    steps.push({ type: 'Thought', text: 'Need month summary: rides, minutes, by week.' });
    const q1 = `
      SELECT 
        COUNT(*) AS rides,
        SUM(DATEDIFF('minute', started_at, ended_at)) AS total_minutes
      FROM trips;
    `;
    steps.push({ type: 'Action', tool: 'csv_sql', args: { sql: q1 } });
    const s1 = await csvSql({ csvPath, sql: q1 });
    steps.push({ type: 'Observation', data: s1 });
    if (!s1.success) throw new Error('csv_sql failed');

    const rides = s1.data.rows[0].rides || 0;
    const totalMinutes = s1.data.rows[0].total_minutes || 0;

    // weekly table
    const q2 = `
      SELECT
        strftime(started_at, '%Y-%W') AS week,
        COUNT(*) AS ride_count,
        AVG(DATEDIFF('minute', started_at, ended_at)) AS avg_minutes
      FROM trips
      GROUP BY 1
      ORDER BY 1;
    `;
    steps.push({ type: 'Action', tool: 'csv_sql', args: { sql: q2 } });
    const s2 = await csvSql({ csvPath, sql: q2 });
    steps.push({ type: 'Observation', data: s2 });
    if (!s2.success) throw new Error('weekly csv_sql failed');

    // Step 2: fetch pricing/policy
    steps.push({ type: 'Thought', text: 'Fetch pricing: membership $, included minutes, per-minute, unlock, e-bike surcharge.' });
    const queries = [
      'monthly membership price minutes included',
      'single ride price included minutes',
      'per minute unlock fee classic ebike'
    ];
    const passages = [];
    for (const q of queries) {
      steps.push({ type: 'Action', tool: 'policy_retriever', args: { url: pricingUrl, query: q, k: 4 } });
      const pr = await policyRetriever({ url: pricingUrl, query: q, k: 4 });
      steps.push({ type: 'Observation', data: pr });
      if (pr.success) passages.push(...pr.data.passages);
    }

    const policy = interpretPassages(passages);
    const centsToDollars = (x) => (x >= 50 ? x / 100 : x); // crude: "cents per minute" to $
    const perMinClassic = policy.perMinuteClassic ? centsToDollars(policy.perMinuteClassic) : null;
    const perMinEbike = policy.perMinuteEbike ? centsToDollars(policy.perMinuteEbike) : null;

    // Step 3: cost calculations
    steps.push({ type: 'Thought', text: 'Compute pay-per-use and membership costs with included minutes + surcharges.' });

    // Simplified cost model for generality:
    // - If singleRideBase exists, assume it covers includedMinutesNonMember; otherwise use unlock + perMinClassic * minutes.
    // - Membership cost = membershipMonthly + any overage beyond includedMinutesMember + e-bike surcharge if provided.
    const minutesPerRide = rides > 0 ? Math.round(totalMinutes / rides) : 0;
    const incNon = policy.includedMinutesNonMember || 0;
    const incMem = policy.includedMinutesMember || 0;

    // Pay-per-use
    let payUse = 0;
    if (policy.singleRideBase) {
      const overage = Math.max(0, minutesPerRide - incNon);
      const perMin = perMinClassic || 0;
      // rides * (base + overage * per-minute)
      const expr = `${rides} * (${policy.singleRideBase} + ${overage} * ${perMin})`;
      const calc1 = await calculator({ expression: expr });
      if (!calc1.success) throw new Error('calculator failed (payUse)');
      payUse = calc1.data.value;
      steps.push({ type: 'Observation', data: { pay_use_expr: expr, value: payUse } });
    } else {
      const unlock = policy.unlockFee || 0;
      const perMin = perMinClassic || 0;
      const expr = `${rides} * (${unlock} + ${minutesPerRide} * ${perMin})`;
      const calc1 = await calculator({ expression: expr });
      if (!calc1.success) throw new Error('calculator failed (payUse)');
      payUse = calc1.data.value;
      steps.push({ type: 'Observation', data: { pay_use_expr: expr, value: payUse } });
    }

    // Membership
    const memBase = policy.membershipMonthly || 0;
    const memOver = Math.max(0, minutesPerRide - incMem);
    const overExpr = `${rides} * (${memOver} * ${perMinClassic || 0})`;
    const overCalc = await calculator({ expression: overExpr });
    if (!overCalc.success) throw new Error('calculator failed (member overage)');

    // Optional e-bike surcharge (apply to all minutes as an upper bound if we can't detect ebike share)
    const ebikeExpr = perMinEbike ? `${totalMinutes} * ${perMinEbike}` : `0`;
    const ebikeCalc = await calculator({ expression: ebikeExpr });
    if (!ebikeCalc.success) throw new Error('calculator failed (ebike)');

    const memTotalExpr = `${memBase} + ${overCalc.data.value} + ${ebikeCalc.data.value}`;
    const memCalc = await calculator({ expression: memTotalExpr });
    if (!memCalc.success) throw new Error('calculator failed (membership total)');
    const memberCost = memCalc.data.value;

    // Decision
    const decision = memberCost < payUse ? 'Buy Monthly Membership' : 'Pay Per Ride/Minute';

    const finished = Date.now();
    return {
      decision,
      justification: [
        `Rides: ${rides}, total minutes: ${totalMinutes}, avg minutes/ride: ${minutesPerRide}.`,
        `Estimated pay-per-use: $${payUse.toFixed(2)} vs membership: $${memberCost.toFixed(2)} (monthly base $${memBase || 0}).`,
        `Assumed included minutes (member: ${incMem || 0}, non-member: ${incNon || 0}); per-minute classic ${perMinClassic || 0}${perMinClassic ? '' : ' (not found)'}, e-bike ${perMinEbike || 0}${perMinEbike ? '' : ' (not found)'}.`,
        `Citations from pricing page captured below with URL and timestamp.`
      ],
      pricingCitations: policy.citations.slice(0, 6),
      costBreakdown: {
        payPerUse: payUse,
        membership: memberCost,
        breakEvenRides: minutesPerRide > 0 && perMinClassic
          ? Math.ceil((memBase || 0) / Math.max(0.01, (policy.singleRideBase || (policy.unlockFee || 0) + minutesPerRide * perMinClassic)))
          : null,
        weekly: s2.data.rows
      },
      assumptions: [
        'If a rate was missing on the pricing page, zero was used and flagged in the justification.',
        'If e-bike share is not available in the CSV, e-bike surcharge is conservatively applied using total minutes as an upper bound.',
        'CSV is treated as one month of trips. For very large files, filter to a smaller subset before uploading, as allowed by the assignment.'
      ],
      timeline: steps,                // Thought / Action / Observation trail
      metrics: {
        steps: steps.length,
        total_ms: finished - started,
        stop_reason
      },
      source: { pricingUrl, captured_at: new Date().toISOString() }
    };
  } catch (err) {
    stop_reason = 'error';
    return {
      decision: 'Unable to Decide',
      justification: [String(err)],
      timeline: steps,
      metrics: { steps: steps.length, total_ms: Date.now() - started, stop_reason }
    };
  }
}

