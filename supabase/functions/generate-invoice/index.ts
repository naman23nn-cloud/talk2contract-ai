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

    const prompt = `You are a STRICT extractor that creates line items from invoices. Use ONLY facts explicitly present in the inputs.

CRITICAL BILLING CONTEXT:
- Understand WHEN the pricing applies (immediate/today vs. future/ongoing)
- ONLY include pricing that applies to the CURRENT billing period
- If pricing is discussed for future work, ongoing retainers, or later phases, DO NOT include it in this invoice
- Look for temporal indicators: "now", "today", "this month", "upfront", "deposit" vs. "monthly", "ongoing", "per month", "future"

CRITICAL STRUCTURE:
1. If there's a main package/service with a total price that applies NOW, create it as a line_item
2. ONLY create sub-line_items if the transcription EXPLICITLY breaks down the pricing for individual deliverables
3. DO NOT infer or distribute pricing across deliverables unless explicitly stated
4. DO NOT include recurring/monthly fees unless this invoice represents that billing period

Each line_item must have:
- description: specific deliverable or package name
- quantity: how many (default to 1 if not specified)
- unit: what's being counted ("package", "episodes", "hours", "posts", "sessions")
- unit_price: price per unit (ONLY if explicitly stated)
- line_total: total for this line item
- is_header: true for main package (if sub-items exist), false/null otherwise

CRITICAL: Only break down costs if the transcription explicitly mentions individual prices for deliverables.
If only a total package price is mentioned, create a single line_item for the entire package.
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

    // Parse the invoice JSON and set current date
    let parsedInvoice;
    try {
      const jsonMatch = invoiceData.match(/```json\n([\s\S]*?)\n```/) || 
                       invoiceData.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : invoiceData;
      parsedInvoice = JSON.parse(jsonStr);
      
      // Always use current date
      const currentDate = new Date().toISOString().split('T')[0];
      parsedInvoice.date = currentDate;
      
    } catch (parseError) {
      console.error('Failed to parse invoice JSON:', parseError);
      parsedInvoice = invoiceData; // Fall back to raw data
    }

    console.log('Invoice generated successfully');

    return new Response(JSON.stringify({ invoice: JSON.stringify(parsedInvoice) }), {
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
