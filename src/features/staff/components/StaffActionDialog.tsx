import React, { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Label } from "../../../components/ui/label";
import { Textarea } from "../../../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { ROLE_LABELS } from "../../../lib/roles";
import { useSetStaffActive, useSetStaffRole } from "../hooks/useStaff";
import { ROLE_DESCRIPTIONS } from "./AddStaffModal";
import type { StaffMember, StaffRole } from "../types";

const MIN_REASON = 5;
const ALL_ROLES: StaffRole[] = ["admin", "support", "accountant"];

export type StaffAction = "role" | "active";

interface StaffActionDialogProps {
  action: StaffAction;
  target: StaffMember;
  onClose: () => void;
}

/** Change role or suspend/activate a staff member. Both need a reason of at least 5 characters. */
export const StaffActionDialog: React.FC<StaffActionDialogProps> = ({ action, target, onClose }) => {
  const [reason, setReason] = useState("");
  const [role, setRole] = useState<StaffRole>(
    ALL_ROLES.find((r) => r !== target.role) ?? "support",
  );
  const setRoleMutation = useSetStaffRole();
  const setActiveMutation = useSetStaffActive();
  const isPending = setRoleMutation.isPending || setActiveMutation.isPending;
  const name = target.full_name || target.username || "الموظف";
  const nextActive = !target.is_active;

  const handleSubmit = async () => {
    try {
      if (action === "role") {
        await setRoleMutation.mutateAsync({ userId: target.id, role, reason });
        toast.success(`تم تغيير دور ${name} إلى ${ROLE_LABELS[role]}`);
      } else {
        await setActiveMutation.mutateAsync({ userId: target.id, isActive: nextActive, reason });
        toast.success(nextActive ? "تم تنشيط الحساب" : "تم إيقاف الحساب");
      }
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تنفيذ العملية");
    }
  };

  const title =
    action === "role" ? `تغيير دور ${name}` : `${target.is_active ? "إيقاف" : "تنشيط"} حساب ${name}`;
  const confirmLabel =
    action === "role" ? "تغيير الدور" : target.is_active ? "إيقاف الحساب" : "تنشيط الحساب";

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {action === "active" && target.is_active && (
            <DialogDescription>لن يستطيع الموظف تسجيل الدخول إلى اللوحة بعد الإيقاف.</DialogDescription>
          )}
        </DialogHeader>

        {action === "role" && (
          <div className="space-y-1.5">
            <Label className="text-sm">الدور الجديد (الحالي: {ROLE_LABELS[target.role]})</Label>
            <Select value={role} onValueChange={(val) => setRole(val as StaffRole)}>
              <SelectTrigger className="text-xs h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_ROLES.filter((r) => r !== target.role).map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground leading-relaxed">{ROLE_DESCRIPTIONS[role]}</p>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="staff-action-reason" className="text-sm">
            السبب ({MIN_REASON} أحرف على الأقل)
          </Label>
          <Textarea
            id="staff-action-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            disabled={isPending}
          />
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>
            إلغاء
          </Button>
          <Button
            size="sm"
            onClick={() => void handleSubmit()}
            disabled={isPending || reason.trim().length < MIN_REASON}
          >
            {isPending ? "جارٍ التنفيذ..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
