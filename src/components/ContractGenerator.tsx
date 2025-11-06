import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Download, Loader2, Trash2, Edit2, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { jsPDF } from "jspdf";

interface ContractGeneratorProps {
  transcription: string;
  customInstructions?: string;
}

interface ContractSection {
  id: string;
  title: string;
  content: string;
  isEditing: boolean;
}

export const ContractGenerator = ({ transcription, customInstructions }: ContractGeneratorProps) => {
  const [contract, setContract] = useState("");
  const [sections, setSections] = useState<ContractSection[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  // Parse contract into sections whenever it changes
  useEffect(() => {
    if (contract) {
      const parsedSections = parseContractIntoSections(contract);
      setSections(parsedSections);
    }
  }, [contract]);

  const parseContractIntoSections = (text: string): ContractSection[] => {
    const lines = text.split('\n');
    const sections: ContractSection[] = [];
    let currentSection: { title: string; content: string[] } | null = null;

    lines.forEach((line) => {
      // Check if line is a main heading (starts with number like "1.", "2.", etc.)
      if (/^\d+\.\s+/.test(line)) {
        // Save previous section if exists
        if (currentSection) {
          sections.push({
            id: `section-${sections.length}`,
            title: currentSection.title,
            content: currentSection.content.join('\n'),
            isEditing: false,
          });
        }
        // Start new section
        currentSection = { title: line, content: [] };
      } else if (currentSection) {
        // Add line to current section
        currentSection.content.push(line);
      }
    });

    // Save last section
    if (currentSection) {
      sections.push({
        id: `section-${sections.length}`,
        title: currentSection.title,
        content: currentSection.content.join('\n'),
        isEditing: false,
      });
    }

    return sections;
  };

  const toggleEditSection = (id: string) => {
    setSections(sections.map(s => 
      s.id === id ? { ...s, isEditing: !s.isEditing } : s
    ));
  };

  const updateSectionContent = (id: string, newContent: string) => {
    setSections(sections.map(s => 
      s.id === id ? { ...s, content: newContent } : s
    ));
  };

  const deleteSection = (id: string) => {
    setSections(sections.filter(s => s.id !== id));
  };

  const renderStyledContract = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, index) => {
      // Main headings: lines starting with numbers like "1.", "2.", etc.
      if (/^\d+\.\s+/.test(line)) {
        return (
          <div key={index} className="bg-gray-200 px-3 py-2 mt-6 mb-3 rounded">
            <p className="font-bold text-[18px] text-gray-900 uppercase">
              {line}
            </p>
          </div>
        );
      }
      // Subheadings: lines with colons like "Parties:", "Effective Date:", etc.
      if (line.includes(':') && !line.startsWith(' ')) {
        const colonIndex = line.indexOf(':');
        const label = line.substring(0, colonIndex + 1);
        const content = line.substring(colonIndex + 1);
        
        return (
          <p key={index} className="mt-2 mb-1">
            <span className="font-bold">{label}</span>
            {content && <span className="italic">{content}</span>}
          </p>
        );
      }
      // Regular lines
      return line.trim() ? (
        <p key={index} className="italic mb-1">
          {line}
        </p>
      ) : (
        <br key={index} />
      );
    });
  };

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
        body: { 
          transcription,
          customInstructions: customInstructions || ""
        }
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
    // Rebuild contract from current sections
    const currentContract = sections
      .map(s => `${s.title}\n${s.content}`)
      .join('\n\n');
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - 2 * margin;
    
    // Add professional header with line
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('CONTRACT AGREEMENT', pageWidth / 2, margin + 5, { align: 'center' });
    
    // Add horizontal line under title
    doc.setLineWidth(0.5);
    doc.line(margin, margin + 10, pageWidth - margin, margin + 10);
    
    // Add date
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, pageWidth / 2, margin + 17, { align: 'center' });
    
    // Add contract content with professional spacing
    doc.setFontSize(11);
    doc.setFont(undefined, 'normal');
    const lines = doc.splitTextToSize(currentContract, maxWidth);
    
    let y = margin + 30;
    lines.forEach((line: string) => {
      if (y + 10 > pageHeight - margin) {
        doc.addPage();
        y = margin + 10;
      }
      doc.text(line, margin, y);
      y += 6;
    });
    
    // Add footer line on last page
    const finalY = Math.min(y + 10, pageHeight - margin - 5);
    doc.setLineWidth(0.3);
    doc.line(margin, finalY, pageWidth - margin, finalY);
    
    doc.save(`contract-${Date.now()}.pdf`);
    
    toast({
      title: "PDF Downloaded",
      description: "Contract has been saved as PDF",
    });
  };

  const downloadAsImage = () => {
    // Rebuild contract from current sections
    const currentContract = sections
      .map(s => `${s.title}\n${s.content}`)
      .join('\n\n');
    
    // Create a canvas to render the contract
    const content = document.getElementById('contract-content');
    if (!content) return;
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Set canvas size for high quality
    canvas.width = 1200;
    canvas.height = Math.max(1600, content.scrollHeight * 2);
    
    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Professional title
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 32px serif';
    ctx.textAlign = 'center';
    ctx.fillText('CONTRACT AGREEMENT', canvas.width / 2, 80);
    
    // Title underline
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(100, 100);
    ctx.lineTo(canvas.width - 100, 100);
    ctx.stroke();
    
    // Date
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#666';
    const dateText = `Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`;
    ctx.fillText(dateText, canvas.width / 2, 130);
    
    // Contract content
    ctx.font = '16px serif';
    ctx.fillStyle = '#1a1a1a';
    ctx.textAlign = 'left';
    
    const lines = currentContract.split('\n');
    let y = 180;
    const lineHeight = 24;
    const maxWidth = canvas.width - 200;
    
    lines.forEach(line => {
      const words = line.split(' ');
      let currentLine = '';
      
      words.forEach(word => {
        const testLine = currentLine + word + ' ';
        const metrics = ctx.measureText(testLine);
        
        if (metrics.width > maxWidth && currentLine !== '') {
          ctx.fillText(currentLine, 100, y);
          currentLine = word + ' ';
          y += lineHeight;
        } else {
          currentLine = testLine;
        }
      });
      
      ctx.fillText(currentLine, 100, y);
      y += lineHeight;
    });
    
    // Footer line
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(100, y + 20);
    ctx.lineTo(canvas.width - 100, y + 20);
    ctx.stroke();
    
    // Footer text
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#999';
    ctx.textAlign = 'center';
    ctx.fillText('This document was automatically generated', canvas.width / 2, y + 45);
    
    // Download
    const link = document.createElement('a');
    link.download = `contract-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    
    toast({
      title: "Image Downloaded",
      description: "Contract has been saved as PNG",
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
            <>
              <Button
                onClick={downloadContract}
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
          <div id="contract-content" className="bg-white p-12 shadow-sm font-helvetica">
            <div className="border-b-2 border-gray-800 pb-3 mb-6">
              <h3 className="text-2xl font-bold text-center text-gray-900 tracking-wide">CONTRACT AGREEMENT</h3>
            </div>
            <p className="text-xs text-center text-gray-600 mb-8 font-medium">
              Generated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <div className="text-gray-900 leading-relaxed text-sm max-w-4xl mx-auto space-y-4">
              {sections.map((section) => (
                <div key={section.id} className="relative group">
                  <div className="bg-gray-200 px-3 py-2 rounded flex items-center justify-between">
                    <p className="font-bold text-[18px] text-gray-900 uppercase flex-1">
                      {section.title}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toggleEditSection(section.id)}
                        className="h-8 w-8 p-0"
                      >
                        {section.isEditing ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Edit2 className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteSection(section.id)}
                        className="h-8 w-8 p-0 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {section.isEditing ? (
                    <Textarea
                      value={section.content}
                      onChange={(e) => updateSectionContent(section.id, e.target.value)}
                      className="mt-2 min-h-[150px] font-normal text-sm"
                    />
                  ) : (
                    <div className="mt-2 px-3">
                      {renderStyledContract(section.content)}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="border-t border-gray-300 mt-8 pt-4">
              <p className="text-xs text-center text-gray-500">This document was automatically generated</p>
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
