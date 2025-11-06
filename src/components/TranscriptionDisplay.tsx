import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { FileText } from "lucide-react";

interface TranscriptionDisplayProps {
  text: string;
  onChange: (text: string) => void;
}

export const TranscriptionDisplay = ({ text, onChange }: TranscriptionDisplayProps) => {
  return (
    <Card className="p-6 bg-card border-border h-full">
      <div className="flex items-center gap-2 mb-4">
        <FileText className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold text-foreground">Transcription</h2>
      </div>
      
      <Textarea
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Your transcribed text will appear here, or you can paste/type directly..."
        className="min-h-[400px] resize-none font-normal leading-relaxed"
      />
    </Card>
  );
};
