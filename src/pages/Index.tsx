import { useState } from "react";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { TranscriptionDisplay } from "@/components/TranscriptionDisplay";
import { ContractGenerator } from "@/components/ContractGenerator";

const Index = () => {
  const [transcription, setTranscription] = useState("");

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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <VoiceRecorder onTranscription={setTranscription} />
          </div>
          
          <div className="lg:col-span-1">
            <TranscriptionDisplay text={transcription} />
          </div>
          
          <div className="lg:col-span-1">
            <ContractGenerator transcription={transcription} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
