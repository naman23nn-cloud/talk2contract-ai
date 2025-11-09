import { useState } from "react";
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

const InvoiceGenerator = ({ transcription, customInstructions }: InvoiceGeneratorProps) => {
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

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

    // Header - Company Info
    doc.setFontSize(24);
    doc.setFont(undefined, 'bold');
    doc.text('INVOICE', 20, yPos);
    yPos += 10;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('Your Company Name', 20, yPos);
    yPos += 5;
    doc.text('123 Business Street', 20, yPos);
    yPos += 5;
    doc.text('City, State 12345', 20, yPos);
    yPos += 5;
    doc.text('contact@company.com | (555) 123-4567', 20, yPos);

    // Invoice Metadata (Right side)
    yPos = 20;
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.text('Invoice #:', pageWidth - 70, yPos);
    doc.setFont(undefined, 'normal');
    doc.text(invoice.invoice_number, pageWidth - 20, yPos, { align: 'right' });
    yPos += 7;
    doc.setFont(undefined, 'bold');
    doc.text('Date:', pageWidth - 70, yPos);
    doc.setFont(undefined, 'normal');
    doc.text(invoice.date, pageWidth - 20, yPos, { align: 'right' });

    yPos = 55;
    doc.line(20, yPos, pageWidth - 20, yPos);
    yPos += 10;

    // Bill To Section
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.text('BILL TO:', 20, yPos);
    yPos += 7;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('Client Name', 20, yPos);
    yPos += 5;
    doc.text('Client Address', 20, yPos);
    yPos += 5;
    doc.text('City, State', 20, yPos);
    yPos += 15;

    // Line Items Table
    doc.setFontSize(9);
    doc.setFont(undefined, 'bold');
    doc.setFillColor(240, 240, 240);
    doc.rect(20, yPos - 5, pageWidth - 40, 8, 'F');
    doc.text('Description', 22, yPos);
    doc.text('Qty', 120, yPos);
    doc.text('Unit', 140, yPos);
    doc.text('Unit Price', 160, yPos);
    doc.text('Total', pageWidth - 22, yPos, { align: 'right' });
    yPos += 8;

    doc.setFont(undefined, 'normal');
    invoice.line_items.forEach(item => {
      if (item.is_header) {
        doc.setFont(undefined, 'bold');
      }
      doc.text(item.description, 22, yPos, { maxWidth: 95 });
      doc.text(String(item.quantity), 120, yPos);
      doc.text(item.unit, 140, yPos);
      doc.text(`$${item.unit_price.toFixed(2)}`, 160, yPos);
      doc.text(`$${item.line_total.toFixed(2)}`, pageWidth - 22, yPos, { align: 'right' });
      doc.setFont(undefined, 'normal');
      yPos += 7;
    });

    yPos += 5;
    doc.line(20, yPos, pageWidth - 20, yPos);
    yPos += 10;

    // Totals Section
    const totalsX = pageWidth - 70;
    doc.setFontSize(10);
    doc.text('Subtotal:', totalsX, yPos);
    doc.text(`$${invoice.subtotal.toFixed(2)}`, pageWidth - 20, yPos, { align: 'right' });
    yPos += 10;
    
    doc.setFont(undefined, 'bold');
    doc.setFontSize(12);
    doc.setFillColor(240, 240, 240);
    doc.rect(totalsX - 5, yPos - 7, 75, 10, 'F');
    doc.text('TOTAL:', totalsX, yPos);
    doc.text(`$${invoice.total.toFixed(2)}`, pageWidth - 20, yPos, { align: 'right' });

    // Footer
    yPos = doc.internal.pageSize.height - 30;
    doc.setFont(undefined, 'normal');
    doc.setFontSize(8);
    doc.text('Payment Terms: Due upon receipt', 20, yPos);
    yPos += 5;
    doc.text('Thank you for your business!', 20, yPos);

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
        </div>
      </div>

      <ScrollArea className="flex-1">
        {invoice ? (
          <div className="space-y-6 pr-4">
            {/* Professional Invoice Header */}
            <div className="border-b pb-6">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-4xl font-bold text-primary mb-2">INVOICE</h3>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">Your Company Name</p>
                    <p>123 Business Street</p>
                    <p>City, State 12345</p>
                    <p>contact@company.com | (555) 123-4567</p>
                  </div>
                </div>
                <div className="text-right bg-muted/50 p-4 rounded-lg border">
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">Invoice Number</p>
                      <p className="font-bold text-lg">{invoice.invoice_number}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">Date</p>
                      <p className="font-medium">{invoice.date}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bill To Section */}
            <div className="bg-muted/30 p-4 rounded-lg border">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Bill To:</p>
              <div className="text-sm space-y-1">
                <p className="font-medium">Client Name</p>
                <p className="text-muted-foreground">Client Address</p>
                <p className="text-muted-foreground">City, State</p>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border rounded-lg overflow-hidden shadow-sm">
              <table className="w-full">
                <thead>
                  <tr className="bg-primary text-primary-foreground">
                    <th className="text-left p-3 text-sm font-semibold">Description</th>
                    <th className="text-right p-3 text-sm font-semibold w-20">Qty</th>
                    <th className="text-left p-3 text-sm font-semibold w-24">Unit</th>
                    <th className="text-right p-3 text-sm font-semibold w-28">Unit Price</th>
                    <th className="text-right p-3 text-sm font-semibold w-28">Total</th>
                    <th className="w-20"></th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.line_items.map((item, index) => (
                    <tr 
                      key={item.id} 
                      className={`border-t hover:bg-muted/50 transition-colors ${
                        item.is_header ? 'font-semibold bg-muted/30' : ''
                      } ${index % 2 === 0 ? 'bg-background' : 'bg-muted/20'}`}
                    >
                      <td className="p-3">
                        {item.isEditing ? (
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                            className="w-full px-2 py-1 border rounded bg-background"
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
                            className="w-full px-2 py-1 border rounded text-right bg-background"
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
                            className="w-full px-2 py-1 border rounded bg-background"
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
                            className="w-full px-2 py-1 border rounded text-right bg-background"
                          />
                        ) : (
                          `$${item.unit_price.toFixed(2)}`
                        )}
                      </td>
                      <td className="p-3 text-right font-medium">${item.line_total.toFixed(2)}</td>
                      <td className="p-3">
                        <div className="flex gap-1 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleEditLine(item.id)}
                            className="h-7 w-7 p-0 opacity-60 hover:opacity-100"
                          >
                            {item.isEditing ? <Check className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteLine(item.id)}
                            className="h-7 w-7 p-0 text-destructive opacity-60 hover:opacity-100"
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

            {/* Totals Section */}
            <div className="flex justify-end">
              <div className="w-80 space-y-3">
                <div className="flex justify-between py-2 border-t text-muted-foreground">
                  <span className="font-medium">Subtotal:</span>
                  <span className="font-medium">${invoice.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-3 bg-primary text-primary-foreground rounded-lg px-4">
                  <span className="font-bold text-lg">TOTAL:</span>
                  <span className="font-bold text-xl">${invoice.total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Footer Section */}
            <div className="border-t pt-6 mt-6 space-y-3 text-sm text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground mb-1">Payment Terms</p>
                <p>Due upon receipt</p>
              </div>
              <div>
                <p className="font-semibold text-foreground mb-1">Notes</p>
                <p>Thank you for your business!</p>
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
};

export default InvoiceGenerator;
