import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card";
import { Star, Store } from "lucide-react";
import { formatCurrency } from "../../../lib/utils";
import { restaurantsSupabaseApi } from "../../restaurants/api/restaurantsSupabaseApi";
import type { Restaurant } from "../../../types";

export const TopRestaurantsWidget: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    restaurantsSupabaseApi.getRestaurants().then(({ data }) => {
      if (data) setRestaurants(data);
      setIsLoading(false);
    });
  }, []);

  return (
    <Card className="border shadow-xs">
      <CardHeader className="pb-3">
        <div>
          <CardTitle className="text-base font-semibold">المطاعم والشركاء التجاريين</CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            قائمة الشركاء التجاريين الحقيقيين المسجلين في Supabase
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="py-8 text-center text-xs text-muted-foreground animate-pulse">
            جارٍ تحميل المطاعم من Supabase...
          </div>
        ) : restaurants.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground space-y-2">
            <Store className="w-8 h-8 text-muted-foreground/40 mx-auto" />
            <p>لا توجد مطاعم مسجلة حتى الآن في قاعدة بيانات Supabase.</p>
            <p className="text-[11px] text-muted-foreground">
              يمكن إدارة وإضافة المطاعم من القائمة الجانبية.
            </p>
          </div>
        ) : (
          <div className="divide-y text-xs">
            {restaurants.slice(0, 5).map((rst, index) => (
              <div key={rst.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono font-bold text-muted-foreground w-4 text-center shrink-0">
                    #{index + 1}
                  </span>
                  <img
                    src={
                      rst.logoUrl ||
                      "https://images.unsplash.com/photo-1550547660-d9450f859349?w=150&auto=format&fit=crop&q=80"
                    }
                    alt={rst.restaurantName}
                    className="w-10 h-10 rounded-lg object-cover border shrink-0 bg-muted"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-foreground truncate">{rst.restaurantName}</p>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground mt-0.5">
                      <span>{rst.categoryName || "تصنيف عام"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1 font-mono text-amber-600 dark:text-amber-400">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {Number(rst.rating || 5.0).toFixed(1)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>عمولة {rst.commissionRate}%</span>
                    </div>
                  </div>
                </div>

                <div className="text-end shrink-0">
                  <span
                    className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium ${
                      rst.isOpen
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {rst.isOpen ? "مفتوح للطلب" : "مغلق"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
