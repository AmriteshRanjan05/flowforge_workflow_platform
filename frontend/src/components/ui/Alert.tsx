import { AlertCircle, CheckCircle2 } from "lucide-react";

interface AlertProps {
  variant?: "error" | "success" | "info";
  title?: string;
  message: string;
}

const styles = {
  error: "border-rose-200 bg-rose-50 text-rose-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  info: "border-indigo-200 bg-indigo-50 text-indigo-900",
};

export function Alert({ variant = "error", title, message }: AlertProps) {
  const Icon = variant === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm flex items-start gap-2.5 ${styles[variant]}`}
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <div>
        {title && <p className="font-medium">{title}</p>}
        <p>{message}</p>
      </div>
    </div>
  );
}
