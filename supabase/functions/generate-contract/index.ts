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

FORMATTING RULES:
- Use "Label: Value" format consistently (e.g., "Parties: John Doe and Jane Smith")
- Break information into separate lines with clear labels
- Use bullet points with dashes (-) when listing multiple items
- Never write long paragraph blobs - always break into labeled components
- Each piece of information should be on its own line with a clear label

REQUIRED OUTPUT FORMAT FOR ALL 10 SECTIONS:
Each section must follow this structured, labeled format:

Section 1 - Agreement Overview:
Parties: [Value]
Effective Date: [Value]
Purpose: [Value]

Section 2 - Scope of Work:
Services: [Value]
Deliverables:
- [Item 1]
- [Item 2]
Deadline: [Value]

Section 3 - Payment Terms:
Total Fee: [Value]
Schedule: [Value]
Method: [Value]
Late Payments: [Value]

Section 4 - Responsibilities:
Client Responsibilities:
- [Item 1]
- [Item 2]
Service Provider Responsibilities:
- [Item 1]
- [Item 2]

Section 5 - Ownership & Usage Rights:
Final Deliverables: [Value]
Client Usage: [Value]
Provider Usage: [Value]

Section 6 - Confidentiality:
Confidential Information: [Value]
Obligations: [Value]
Exceptions: [Value]

Section 7 - Term & Termination:
Contract Duration: [Value]
Termination Notice: [Value]
Outstanding Payments: [Value]

Section 8 - Liability & Warranty:
Quality Standards: [Value]
Liability Limit: [Value]
Warranties: [Value]

Section 9 - Governing Law:
Governing Law: [Value]
Jurisdiction: [Value]
Dispute Resolution: [Value]

Section 10 - Signatures:
Service Provider: ___________________ Date: _______
Client: ____________________________ Date: _______

CONTRACT BASELINE TEMPLATE:

1. Agreement Overview
Parties: [Service Provider Name] and [Client Name]
Effective Date: [Date]
Purpose: Outline the services, deliverables, and terms of this agreement.

2. Scope of Work
Services: [Description of services]
Deliverables:
- [Deliverable 1]
- [Deliverable 2]
- [Deliverable 3]
Deadline: [Date or timeframe]

3. Payment Terms
Total Fee: [Amount]
Schedule: [e.g., 50% upfront, 50% upon completion]
Method: [e.g., Stripe, Bank Transfer]
Late Payments: [Penalty or grace period if any]

4. Responsibilities
Client Responsibilities:
- Provide all necessary materials
- Give timely feedback and approvals
- Make payments as scheduled

Service Provider Responsibilities:
- Deliver services with professional care
- Meet agreed deadlines
- Maintain quality standards

5. Ownership & Usage Rights
Final Deliverables: [Who owns the final work]
Client Usage: [How client can use the work]
Provider Usage: [Portfolio/marketing rights for provider]

6. Confidentiality
Confidential Information: [What is considered confidential]
Obligations: Neither party will share private or sensitive information without written consent
Exceptions: [Any exceptions to confidentiality]

7. Term & Termination
Contract Duration: [Start and End date]
Termination Notice: Either party may terminate with written notice
Outstanding Payments: Payments due up to termination remain payable

8. Liability & Warranty
Quality Standards: Work will be completed with reasonable skill and care
Liability Limit: Limited to the total contract amount
Warranties: [Specific warranties provided]

9. Governing Law
Governing Law: [Province/State, Country]
Jurisdiction: [Where disputes will be resolved]
Dispute Resolution: Both parties will first try to resolve issues through discussion

10. Signatures
Service Provider: ___________________ Date: _______
Client: ____________________________ Date: _______

INSTRUCTIONS FOR MAPPING:
- Listen for party names, dates, services, amounts, deadlines in the transcription
- Place each piece of information in its most logical section
- Add professional context around raw information
- If the speaker says "I want a video contract for $5000", map "$5000" to section 3 (Payment Terms) with proper context
- If services are mentioned, detail them in section 2 (Scope of Work) with bullet points
- Use reasonable defaults for standard clauses if not mentioned
- Keep all sections even if some remain with placeholders
- DO NOT create sub-sections with decimal numbering (avoid 1.1, 2.1, 8.1, etc.)
- Always use "Label: Value" format for single items
- Always use bullet points with dashes (-) for lists
- Break information into clear, labeled lines - never write paragraph blobs
- Keep the contract clean, readable, and highly structured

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
