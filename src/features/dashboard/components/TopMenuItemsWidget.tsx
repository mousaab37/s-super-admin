import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../../components/ui/card";
import { UtensilsCrossed } from "lucide-react";
import { formatCurrency } from "../../../lib/utils";
import { supabase } from "../../../lib/supabase/client";

interface MenuItemWithRestaurant {
  id: string;
  name: string;
  price: number;
  imageUrl?: string | null;
  restaurantName: string;
}

export const TopMenuItemsWidget: React.FC = () => {
  const [items, setItems] = useState<MenuItemWithRestaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("menu_items")
      .select("id, name, price, image_url, restaurant:restaurants(restaurant_name)")
      .limit(6)
      .then(({ data, error }) => {
        if (!error && data) {
          setItems(
            data.map((i: any) => ({
              id: String(i.id),
              name: i.name,
              price: Number(i.price || 0),
              imageUrl: i.image_url,
              restaurantName: i.restaurant?.restaurant_name || "مطعم مسجل",
            }))
          );
        }
        setIsLoading(false);
      });
  }, []);

  return (
    <Card className="border shadow-xs">
      <CardHeader className="pb-3">
        <div>
          <CardTitle className="text-base font-semibold">الأصناف وقوائم الطعام</CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            الوجبات والأصناف المسجلة في Supabase (menu_items)
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="py-8 text-center text-xs text-muted-foreground animate-pulse">
            جارٍ تحميل الأصناف من Supabase...
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground space-y-2">
            <UtensilsCrossed className="w-8 h-8 text-muted-foreground/40 mx-auto" />
            <p>لا توجد أصناف أو وجبات طعام مسجلة حتى الآن في Supabase.</p>
            <p className="text-[11px] text-muted-foreground">
              يمكنك إضافة الأصناف وقوائم الطعام عبر إدارة المطاعم.
            </p>
          </div>
        ) : (
          <div className="divide-y text-xs">
            {items.map((item, index) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono font-bold text-muted-foreground w-4 text-center shrink-0">
                    #{index + 1}
                  </span>
                  <img
                    src={
                      item.imageUrl ||
                      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=150&auto=format&fit=crop&q=80"
                    }
                    alt={item.name}
                    className="w-10 h-10 rounded-lg object-cover border shrink-0 bg-muted"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{item.name}</p>
                    <p className="text-muted-foreground truncate mt-0.5">
                      {item.restaurantName}
                    </p>
                  </div>
                </div>

                <div className="text-end shrink-0">
                  <p className="font-mono font-bold text-foreground">
                    {formatCurrency(item.price)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
