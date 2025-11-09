import { useState, useRef } from "react";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { TranscriptionDisplay } from "@/components/TranscriptionDisplay";
import { ContractGenerator } from "@/components/ContractGenerator";
import InvoiceGenerator from "@/components/InvoiceGenerator";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const Index = () => {
  const [transcription, setTranscription] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const contractRef = useRef<any>(null);
  const invoiceRef = useRef<any>(null);
  const { toast } = useToast();

  const handleGenerateBoth = async () => {
    if (!transcription.trim()) {
      toast({
        title: "No transcription",
        description: "Please record and transcribe your voice first",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      await Promise.all([
        contractRef.current?.generate(),
        invoiceRef.current?.generate()
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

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

        <div className="mb-6 flex justify-center">
          <Button
            onClick={handleGenerateBoth}
            disabled={isGenerating || !transcription}
            size="lg"
            className="bg-primary hover:bg-primary/90"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5 mr-2" />
                Generate Contract & Invoice
              </>
            )}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <VoiceRecorder onTranscription={setTranscription} />
          </div>
          
          <div>
            <TranscriptionDisplay text={transcription} onChange={setTranscription} />
          </div>
        </div>
        
        <Card className="p-6">
          <Tabs defaultValue="contract" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="contract">Contract</TabsTrigger>
              <TabsTrigger value="invoice">Invoice</TabsTrigger>
            </TabsList>
            
            <TabsContent value="contract">
              <ContractGenerator 
                ref={contractRef}
                transcription={transcription} 
                customInstructions={customInstructions}
                hideGenerateButton
              />
            </TabsContent>
            
            <TabsContent value="invoice">
              <InvoiceGenerator 
                ref={invoiceRef}
                transcription={transcription} 
                customInstructions={customInstructions}
                hideGenerateButton
              />
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
};

export default Index;
