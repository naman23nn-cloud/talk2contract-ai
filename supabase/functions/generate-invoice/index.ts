import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { transcription, customInstructions } = await req.json();
    console.log('Generating invoice from transcription:', transcription.substring(0, 100));

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const prompt = `You are a STRICT extractor that creates hierarchical line items from packages. Use ONLY facts explicitly present in the inputs.

CRITICAL STRUCTURE:
1. If there's a main package/service, create it as a header line_item with the total package price
2. Then break down each deliverable/service component as separate sub-line_items under that package
3. Each deliverable mentioned (episodes, trailers, reels, consultations, etc.) becomes its own line_item

Each line_item must have:
- description: specific deliverable (e.g., "Episode Production", "Show Notes", "Social Media Content")
- quantity: how many (e.g., 8 episodes, 4 consultations)
- unit: what's being counted ("episodes", "hours", "posts", "sessions")
- unit_price: price per unit (infer reasonable breakdown from total if not stated)
- line_total: total for this specific deliverable
- is_header: true for main package, false/null for sub-items

Break down the total package cost across the deliverables. If specific prices aren't mentioned, distribute the total logically.
Amounts must be numbers only (no currency symbols, no commas).

TRANSCRIPTION:
${transcription}

${customInstructions ? `\nADDITIONAL INSTRUCTIONS:\n${customInstructions}` : ''}

Generate a properly structured invoice in JSON format with the following structure:
{
  "invoice_number": "INV-[generate unique number]",
  "date": "[current date]",
  "line_items": [
    {
      "description": "Main Package Name",
      "quantity": 1,
      "unit": "package",
      "unit_price": [total price],
      "line_total": [total price],
      "is_header": true
    },
    {
      "description": "Specific Deliverable 1",
      "quantity": [number],
      "unit": "[unit type]",
      "unit_price": [price per unit],
      "line_total": [quantity * unit_price],
      "is_header": false
    }
  ],
  "subtotal": [sum of all line_totals],
  "total": [subtotal + any fees/taxes if mentioned]
}`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: 'You are a professional invoice generator that creates structured invoices from conversation transcriptions.' },
          { role: 'user', content: prompt }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const invoiceData = data.choices[0].message.content;

    console.log('Invoice generated successfully');

    return new Response(JSON.stringify({ invoice: invoiceData }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in generate-invoice function:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
