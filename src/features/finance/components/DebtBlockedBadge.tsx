import React from "react";
import { Badge } from "../../../components/ui/badge";

/** يميّز الكابتن الموقوف عن الطلبات الآلية بسبب تجاوز سقف الدين. */
export const DebtBlockedBadge: React.FC<{ title?: string }> = ({ title }) => (
  <Badge variant="destructive" title={title}>
    موقوف عن الطلبات (دين)
  </Badge>
);
