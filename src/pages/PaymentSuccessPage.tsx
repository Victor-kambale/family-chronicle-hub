import { CheckCircle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { playSuccessSound } from "@/lib/sounds";

const PaymentSuccessPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const txnId = searchParams.get("txn");

  useEffect(() => {
    playSuccessSound();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-full bg-[hsl(142,71%,45%)]/15 flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="h-8 w-8 text-[hsl(142,71%,45%)]" />
        </div>
        <h1 className="font-display text-3xl font-bold text-foreground mb-2">Payment Successful!</h1>
        <p className="text-muted-foreground mb-6">Thank you for your payment. A confirmation has been sent to your email.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button onClick={() => navigate("/dashboard")} size="lg">Go to Dashboard</Button>
          {txnId && (
            <Button
              variant="outline"
              size="lg"
              className="gap-2"
              onClick={() => window.open(`/receipt/${txnId}`, "_blank")}
            >
              <FileText className="h-4 w-4" />
              View Receipt
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentSuccessPage;
