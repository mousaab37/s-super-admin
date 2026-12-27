import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
} from "../ui/alert-dialog";
import { AlertTriangle, Info, Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";

interface ConfirmDialogProps {
  open?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "default";
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  isOpen,
  onOpenChange,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = "destructive",
  isLoading = false,
  onConfirm,
}) => {
  const isDialogOpen = open !== undefined ? open : Boolean(isOpen);
  const [isPending, setIsPending] = useState(false);
  // The ref blocks a second click that lands before the re-render.
  const pendingRef = useRef(false);
  const isBusy = isLoading || isPending;
  const handleOpenChange = (val: boolean) => {
    if (!val && (isLoading || pendingRef.current)) return;
    if (onOpenChange) onOpenChange(val);
    if (!val && onClose) onClose();
  };
  const { t } = useTranslation();

  const handleConfirm = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (pendingRef.current) return;
    pendingRef.current = true;
    setIsPending(true);
    try {
      await onConfirm();
    } finally {
      pendingRef.current = false;
      setIsPending(false);
    }
  };

  return (
    <AlertDialog open={isDialogOpen} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-md rounded-lg">
        <AlertDialogHeader className="gap-3">
          <div
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-lg shrink-0",
              variant === "destructive"
                ? "bg-destructive/15 text-destructive"
                : "bg-primary/15 text-primary"
            )}
          >
            {variant === "destructive" ? (
              <AlertTriangle className="h-6 w-6 stroke-[2]" />
            ) : (
              <Info className="h-6 w-6 stroke-[2]" />
            )}
          </div>
          <div>
            <AlertDialogTitle className="text-lg font-semibold text-start">
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-1 text-sm text-muted-foreground text-start leading-relaxed">
              {description}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter className="mt-4 gap-2">
          <AlertDialogCancel
            disabled={isBusy}
            onClick={() => handleOpenChange(false)}
          >
            {cancelLabel || t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={isBusy}
            onClick={handleConfirm}
            className={cn(
              "gap-2",
              variant === "destructive"
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{confirmLabel || t("common.confirm")}</span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
