import { useState } from "react";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { TranscriptionDisplay } from "@/components/TranscriptionDisplay";
import { ContractGenerator } from "@/components/ContractGenerator";
import InvoiceGenerator from "@/components/InvoiceGenerator";

const Index = () => {
  const [transcription, setTranscription] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <header className="mb-8 text-center">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-2">
            Contract Generator
          </h1>
          <p className="text-muted-foreground">
            Speak your terms, generate your contract
          </p>
        </header>

        <div className="mb-6">
          <label htmlFor="custom-instructions" className="block text-sm font-medium mb-2">
            Custom Instructions (Optional)
          </label>
          <textarea
            id="custom-instructions"
            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            placeholder="e.g., Include confidentiality clauses, specify jurisdiction as California, add 30-day payment terms..."
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2">
            <VoiceRecorder onTranscription={setTranscription} />
          </div>
          
          <div className="lg:col-span-1">
            <TranscriptionDisplay text={transcription} onChange={setTranscription} />
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <ContractGenerator 
              transcription={transcription} 
              customInstructions={customInstructions}
            />
          </div>
          
          <div>
            <InvoiceGenerator 
              transcription={transcription} 
              customInstructions={customInstructions}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
