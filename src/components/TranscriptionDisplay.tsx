import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText } from "lucide-react";

interface TranscriptionDisplayProps {
  text: string;
}

export const TranscriptionDisplay = ({ text }: TranscriptionDisplayProps) => {
  return (
    <Card className="p-6 bg-card border-border h-full">
      <div className="flex items-center gap-2 mb-4">
        <FileText className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold text-foreground">Transcription</h2>
      </div>
      
      <ScrollArea className="h-[400px] w-full rounded-md border border-border p-4">
        {text ? (
          <p className="text-foreground whitespace-pre-wrap leading-relaxed">
            {text}
          </p>
        ) : (
          <p className="text-muted-foreground text-center py-8">
            Your transcribed text will appear here...
          </p>
        )}
      </ScrollArea>
    </Card>
  );
};
