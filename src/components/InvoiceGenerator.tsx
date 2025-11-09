import { useState, forwardRef, useImperativeHandle } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, FileText, Download, Pencil, Check, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import jsPDF from "jspdf";

interface InvoiceGeneratorProps {
  transcription: string;
  customInstructions?: string;
  hideGenerateButton?: boolean;
}

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  line_total: number;
  is_header: boolean;
  isEditing: boolean;
}

interface InvoiceData {
  invoice_number: string;
  date: string;
  line_items: LineItem[];
  subtotal: number;
  total: number;
}

const InvoiceGenerator = forwardRef(({ transcription, customInstructions, hideGenerateButton }: InvoiceGeneratorProps, ref) => {
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  useImperativeHandle(ref, () => ({
    generate: generateInvoice
  }));

  const generateInvoice = async () => {
    if (!transcription.trim()) {
      toast({
        title: "No transcription",
        description: "Please record your voice first to generate an invoice.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-invoice', {
        body: { transcription, customInstructions }
      });

      if (error) throw error;

      // Parse the JSON response
      let invoiceData;
      try {
        const jsonMatch = data.invoice.match(/```json\n([\s\S]*?)\n```/) || 
                         data.invoice.match(/\{[\s\S]*\}/);
        const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : data.invoice;
        invoiceData = JSON.parse(jsonStr);
      } catch (parseError) {
        console.error('Parse error:', parseError);
        throw new Error('Failed to parse invoice data');
      }

      // Add IDs and editing state to line items
      invoiceData.line_items = invoiceData.line_items.map((item: any, idx: number) => ({
        ...item,
        id: `line-${idx}`,
        isEditing: false
      }));

      setInvoice(invoiceData);
      toast({
        title: "Invoice generated",
        description: "Your invoice has been created successfully.",
      });
    } catch (error: any) {
      console.error('Error generating invoice:', error);
      toast({
        title: "Generation failed",
        description: error.message || "Failed to generate invoice. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleEditLine = (id: string) => {
    if (!invoice) return;
    setInvoice({
      ...invoice,
      line_items: invoice.line_items.map(item => 
        item.id === id ? { ...item, isEditing: !item.isEditing } : item
      )
    });
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: any) => {
    if (!invoice) return;
    setInvoice({
      ...invoice,
      line_items: invoice.line_items.map(item => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          // Recalculate line_total if quantity or unit_price changed
          if (field === 'quantity' || field === 'unit_price') {
            updated.line_total = updated.quantity * updated.unit_price;
          }
          return updated;
        }
        return item;
      })
    });
  };

  const deleteLine = (id: string) => {
    if (!invoice) return;
    setInvoice({
      ...invoice,
      line_items: invoice.line_items.filter(item => item.id !== id)
    });
  };

  const downloadInvoicePDF = () => {
    if (!invoice) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    let yPos = 20;

    // Header
    doc.setFontSize(20);
    doc.text('INVOICE', pageWidth / 2, yPos, { align: 'center' });
    yPos += 15;

    // Invoice details
    doc.setFontSize(10);
    doc.text(`Invoice #: ${invoice.invoice_number}`, 20, yPos);
    doc.text(`Date: ${invoice.date}`, pageWidth - 20, yPos, { align: 'right' });
    yPos += 15;

    // Table header
    doc.setFontSize(9);
    doc.setFont(undefined, 'bold');
    doc.text('Description', 20, yPos);
    doc.text('Qty', 120, yPos);
    doc.text('Unit', 140, yPos);
    doc.text('Unit Price', 160, yPos);
    doc.text('Total', pageWidth - 20, yPos, { align: 'right' });
    yPos += 7;

    // Line
    doc.line(20, yPos, pageWidth - 20, yPos);
    yPos += 5;

    // Line items
    doc.setFont(undefined, 'normal');
    invoice.line_items.forEach(item => {
      if (item.is_header) {
        doc.setFont(undefined, 'bold');
      }
      doc.text(item.description, 20, yPos);
      doc.text(String(item.quantity), 120, yPos);
      doc.text(item.unit, 140, yPos);
      doc.text(`$${item.unit_price.toFixed(2)}`, 160, yPos);
      doc.text(`$${item.line_total.toFixed(2)}`, pageWidth - 20, yPos, { align: 'right' });
      doc.setFont(undefined, 'normal');
      yPos += 7;
    });

    // Totals
    yPos += 5;
    doc.line(120, yPos, pageWidth - 20, yPos);
    yPos += 7;
    doc.setFont(undefined, 'bold');
    doc.text('Subtotal:', 140, yPos);
    doc.text(`$${invoice.subtotal.toFixed(2)}`, pageWidth - 20, yPos, { align: 'right' });
    yPos += 7;
    doc.text('Total:', 140, yPos);
    doc.text(`$${invoice.total.toFixed(2)}`, pageWidth - 20, yPos, { align: 'right' });

    doc.save(`invoice-${invoice.invoice_number}.pdf`);
    toast({
      title: "Invoice downloaded",
      description: "Your invoice PDF has been saved.",
    });
  };

  return (
    <Card className="p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          <h2 className="text-xl font-semibold">Invoice Generator</h2>
        </div>
        <div className="flex gap-2">
          {invoice && (
            <Button
              onClick={downloadInvoicePDF}
              variant="outline"
              size="sm"
            >
              <Download className="h-4 w-4 mr-2" />
              PDF
            </Button>
          )}
          {!hideGenerateButton && (
            <Button
              onClick={generateInvoice}
              disabled={isGenerating || !transcription}
              size="sm"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                'Generate Invoice'
              )}
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        {invoice ? (
          <div className="space-y-4 pr-4">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-2xl font-bold">INVOICE</h3>
                <p className="text-sm text-muted-foreground">#{invoice.invoice_number}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Date</p>
                <p className="font-medium">{invoice.date}</p>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-3 text-sm font-semibold">Description</th>
                    <th className="text-right p-3 text-sm font-semibold w-20">Qty</th>
                    <th className="text-left p-3 text-sm font-semibold w-24">Unit</th>
                    <th className="text-right p-3 text-sm font-semibold w-28">Unit Price</th>
                    <th className="text-right p-3 text-sm font-semibold w-28">Total</th>
                    <th className="w-20"></th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.line_items.map((item) => (
                    <tr key={item.id} className={`border-t hover:bg-muted/50 ${item.is_header ? 'font-semibold bg-muted/30' : ''}`}>
                      <td className="p-3">
                        {item.isEditing ? (
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                            className="w-full px-2 py-1 border rounded"
                          />
                        ) : (
                          item.description
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {item.isEditing ? (
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => updateLineItem(item.id, 'quantity', parseFloat(e.target.value))}
                            className="w-full px-2 py-1 border rounded text-right"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="p-3">
                        {item.isEditing ? (
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) => updateLineItem(item.id, 'unit', e.target.value)}
                            className="w-full px-2 py-1 border rounded"
                          />
                        ) : (
                          item.unit
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {item.isEditing ? (
                          <input
                            type="number"
                            value={item.unit_price}
                            onChange={(e) => updateLineItem(item.id, 'unit_price', parseFloat(e.target.value))}
                            className="w-full px-2 py-1 border rounded text-right"
                          />
                        ) : (
                          `$${item.unit_price.toFixed(2)}`
                        )}
                      </td>
                      <td className="p-3 text-right">${item.line_total.toFixed(2)}</td>
                      <td className="p-3">
                        <div className="flex gap-1 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleEditLine(item.id)}
                            className="h-7 w-7 p-0"
                          >
                            {item.isEditing ? <Check className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteLine(item.id)}
                            className="h-7 w-7 p-0 text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <div className="w-64 space-y-2">
                <div className="flex justify-between py-2 border-t">
                  <span className="font-medium">Subtotal:</span>
                  <span>${invoice.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2 border-t-2 border-foreground font-bold text-lg">
                  <span>Total:</span>
                  <span>${invoice.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="text-center">
              <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Generate an invoice to see it here</p>
            </div>
          </div>
        )}
      </ScrollArea>
    </Card>
  );
});

InvoiceGenerator.displayName = 'InvoiceGenerator';

export default InvoiceGenerator;
