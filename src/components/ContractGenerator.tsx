import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sparkles, Download, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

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

  const downloadAsPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - 2 * margin;
    
    // Add title
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text('CONTRACT AGREEMENT', pageWidth / 2, margin, { align: 'center' });
    
    // Add date
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, margin + 10, { align: 'center' });
    
    // Add contract content
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(contract, maxWidth);
    
    let y = margin + 25;
    lines.forEach((line: string) => {
      if (y + 10 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 7;
    });
    
    doc.save(`contract-${Date.now()}.pdf`);
    
    toast({
      title: "PDF Downloaded",
      description: "Contract has been saved as PDF",
    });
  };

  const downloadAsImage = async () => {
    const element = document.getElementById('contract-content');
    if (!element) return;
    
    try {
      const canvas = await html2canvas(element, {
        backgroundColor: '#ffffff',
        scale: 2,
      });
      
      const link = document.createElement('a');
      link.download = `contract-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      toast({
        title: "Image Downloaded",
        description: "Contract has been saved as PNG",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate image",
        variant: "destructive",
      });
    }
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
            <>
              <Button
                onClick={downloadAsPDF}
                variant="outline"
                className="border-border"
              >
                <Download className="h-4 w-4 mr-2" />
                PDF
              </Button>
              <Button
                onClick={downloadAsImage}
                variant="outline"
                className="border-border"
              >
                <Download className="h-4 w-4 mr-2" />
                Image
              </Button>
            </>
          )}
        </div>
      </div>
      
      <ScrollArea className="h-[400px] w-full rounded-md border border-border p-4">
        {contract ? (
          <div id="contract-content" className="bg-background p-6">
            <h3 className="text-lg font-bold text-center mb-2">CONTRACT AGREEMENT</h3>
            <p className="text-xs text-center text-muted-foreground mb-6">
              Generated: {new Date().toLocaleDateString()}
            </p>
            <div className="text-foreground whitespace-pre-wrap leading-relaxed text-sm">
              {contract}
            </div>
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
