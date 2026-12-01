import React from "react";
import { Badge } from "../../../components/ui/badge";
import type { PromoFunder } from "../../../types";

export const RESTAURANT_FUNDED_HINT = "أنشأه المطعم من تطبيقه";

interface FunderBadgeProps {
  funder: PromoFunder;
}

export const FunderBadge: React.FC<FunderBadgeProps> = ({ funder }) =>
  funder === "platform" ? (
    <Badge variant="info">المنصة</Badge>
  ) : (
    <Badge variant="secondary" title={RESTAURANT_FUNDED_HINT}>
      المطعم
    </Badge>
  );
