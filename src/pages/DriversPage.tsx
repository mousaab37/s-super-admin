import React, { useCallback, useEffect, useState } from "react";
import {
  Bike,
  Users,
  CheckCircle2,
  Clock,
  Plus,
} from "lucide-react";
import { PageHeader } from "../components/shared/PageHeader";
import { Button } from "../components/ui/button";
import { DriversTable } from "../features/drivers/components/DriversTable";
import { AddDriverModal } from "../features/drivers/components/AddDriverModal";
import { driversApi, type DriverRow } from "../features/drivers/api/driversApi";

export const DriversPage: React.FC = () => {
  const [isAddDriverOpen, setIsAddDriverOpen] = useState(false);
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setDrivers(await driversApi.getDrivers());
    } catch (err) {
      console.error("Failed to load drivers:", err);
      setError("تعذّر تحميل الكباتن");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const totalDrivers = drivers.length;
  const onlineCount = drivers.filter((d) => d.isOnline).length;
  const onDeliveryCount = drivers.filter((d) => d.activeOrderNumber !== null).length;
  const availableCount = drivers.filter(
    (d) => d.isOnline && d.isActive && !d.activeOrderNumber,
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="إدارة كباتن التوصيل (Drivers & Fleet)"
        subtitle="متابعة أسطول التوصيل، حالة الاتصال، إيقاف وتنشيط الكباتن، وإضافة كباتن جدد."
        actions={
          <Button
            onClick={() => setIsAddDriverOpen(true)}
            size="sm"
            className="gap-2 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة كابتن توصيل جديد</span>
          </Button>
        }
      />


      {/* Couriers Table */}
      <div className="pt-2">
        <DriversTable
          drivers={drivers}
          isLoading={isLoading}
          error={error}
          reload={reload}
        />
      </div>

      {/* Add Courier Modal */}
      <AddDriverModal
        isOpen={isAddDriverOpen}
        onClose={() => {
          setIsAddDriverOpen(false);
          void reload();
        }}
      />
    </div>
  );
};
