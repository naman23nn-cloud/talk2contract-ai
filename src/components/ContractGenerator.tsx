import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sparkles, Download, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ContractGeneratorProps {
  transcription: string;
}

export const ContractGenerator = ({ transcription }: ContractGeneratorProps) => {
  const [contract, setContract] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const generateContract = async () => {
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
      const { data, error } = await supabase.functions.invoke('generate-contract', {
        body: { transcription }
      });

      if (error) throw error;

      if (data?.contract) {
        setContract(data.contract);
        toast({
          title: "Contract generated",
          description: "Your contract has been created successfully",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate contract",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadContract = () => {
    const element = document.createElement("a");
    const file = new Blob([contract], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `contract-${Date.now()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    
    toast({
      title: "Downloaded",
      description: "Contract has been saved to your device",
    });
  };

  return (
    <Card className="p-6 bg-card border-border h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-accent" />
          <h2 className="text-xl font-semibold text-foreground">Generated Contract</h2>
        </div>
        
        <div className="flex gap-2">
          <Button
            onClick={generateContract}
            disabled={isGenerating || !transcription}
            className="bg-primary hover:bg-primary/90"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate
              </>
            )}
          </Button>
          
          {contract && (
            <Button
              onClick={downloadContract}
              variant="outline"
              className="border-border"
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          )}
        </div>
      </div>
      
      <ScrollArea className="h-[400px] w-full rounded-md border border-border p-4">
        {contract ? (
          <div className="text-foreground whitespace-pre-wrap leading-relaxed font-mono text-sm">
            {contract}
          </div>
        ) : (
          <p className="text-muted-foreground text-center py-8">
            Click "Generate" to create your contract from the transcription...
          </p>
        )}
      </ScrollArea>
    </Card>
  );
};
