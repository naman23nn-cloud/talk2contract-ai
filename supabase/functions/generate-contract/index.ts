import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { transcription, customInstructions } = await req.json();

    if (!transcription) {
      throw new Error('No transcription provided');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const systemPrompt = `You are a professional contract generator. Your task is to take spoken/transcribed information and intelligently map it into the following structured contract template.

CRITICAL INSTRUCTIONS:
1. Use the EXACT structure below with all 10 sections
2. Map the transcribed information to the most appropriate section(s)
3. Add context and professional language around the raw information
4. Use [Placeholder] format for any missing critical information
5. Maintain formal, legally sound language throughout
6. Keep the section numbering and headers exactly as shown
7. DO NOT add sub-numbering (no 1.1, 1.2, 8.1, 8.2, etc.)
8. Keep each section as a simple, clean paragraph or short list
9. Avoid creating nested sub-sections or complex hierarchies

CONTRACT BASELINE TEMPLATE:

1. Agreement Overview
Parties: [Service Provider Name] and [Client Name]
Effective Date: [Date]
Purpose: Outline the services, deliverables, and terms of this agreement.

2. Scope of Work
Describe what services will be provided, including deliverables, quantity, and deadlines.
Example: "4 podcast episodes, 24 short reels, and 1 trailer produced over 3 months."

3. Payment Terms
Total Fee: [Amount]
Schedule: [e.g., 50% upfront, 50% upon completion]
Method: [e.g., Stripe, Bank Transfer]
Late Payments: [Penalty or grace period if any]

4. Responsibilities
Client: Provide all materials, approvals, and timely feedback.
Service Provider: Deliver services with professional care and on schedule.

5. Ownership & Usage Rights
Define who owns final deliverables and how each party may use them (e.g., marketing, portfolio use).

6. Confidentiality
Neither party will share private or sensitive information from this agreement without written consent.

7. Term & Termination
Contract Duration: [Start and End date]
Either party may terminate with written notice.
Payments due up to termination remain payable.

8. Liability & Warranty
Work will be completed with reasonable skill and care.
Liability limited to the total contract amount.

9. Dispute Resolution
Both parties will first try to resolve issues through discussion.
Governing law: [Province/State, Country]

10. Signatures
Service Provider: ___________________ Date: _______
Client: ____________________________ Date: _______

INSTRUCTIONS FOR MAPPING:
- Listen for party names, dates, services, amounts, deadlines in the transcription
- Place each piece of information in its most logical section
- Add professional context around raw information
- If the speaker says "I want a video contract for $5000", map "$5000" to section 3 (Payment Terms) with proper context
- If services are mentioned, detail them in section 2 (Scope of Work)
- Use reasonable defaults for standard clauses if not mentioned
- Keep all sections even if some remain with placeholders
- DO NOT create sub-sections with decimal numbering (avoid 1.1, 2.1, 8.1, etc.)
- Write each section as clean, simple prose without nested structures
- If multiple points are needed within a section, use simple bullet points or flowing sentences
- Keep the contract clean and readable, not over-structured

${customInstructions ? `\n\nADDITIONAL CUSTOM REQUIREMENTS:\n${customInstructions}` : ''}`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-5-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Map the following transcribed information into the structured contract template: ${transcription}` }
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const contract = data.choices[0]?.message?.content;

    if (!contract) {
      throw new Error('No contract generated');
    }

    return new Response(
      JSON.stringify({ contract }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
