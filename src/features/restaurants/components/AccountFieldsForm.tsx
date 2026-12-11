import React from "react";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { SyrianPhoneInput } from "../../../components/shared/SyrianPhoneInput";
import type { AccountFields } from "../api/accountsApi";

/** Name / phone (+963) / username inputs shared by the driver and merchant edit dialogs. */
export const AccountFieldsForm: React.FC<{
  value: AccountFields;
  onChange: (v: AccountFields) => void;
  disabled?: boolean;
}> = ({ value, onChange, disabled }) => (
  <div className="space-y-3">
    <div className="space-y-1.5">
      <Label htmlFor="acc-name" className="text-xs font-semibold">
        الاسم الكامل
      </Label>
      <Input
        id="acc-name"
        value={value.fullName}
        maxLength={80}
        disabled={disabled}
        onChange={(e) => onChange({ ...value, fullName: e.target.value })}
      />
    </div>
    <SyrianPhoneInput
      label="رقم الهاتف"
      value={value.phone}
      disabled={disabled}
      onChange={(full) => onChange({ ...value, phone: full })}
    />
    <div className="space-y-1.5">
      <Label htmlFor="acc-username" className="text-xs font-semibold">
        اسم المستخدم (يتغيّر معه اسم الدخول)
      </Label>
      <Input
        id="acc-username"
        dir="ltr"
        value={value.username}
        maxLength={30}
        disabled={disabled}
        onChange={(e) => onChange({ ...value, username: e.target.value.toLowerCase() })}
      />
    </div>
  </div>
);
