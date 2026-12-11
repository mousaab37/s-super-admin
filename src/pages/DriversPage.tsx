import React, { useCallback, useEffect, useState } from "react";
import {
  Bike,
  Users,
  CheckCircle2,
  Clock,
  Plus,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/shared/PageHeader";
import { MetricCard } from "../components/shared/MetricCard";
import { Button } from "../components/ui/button";
import { DriversTable } from "../features/drivers/components/DriversTable";
import { AddDriverModal } from "../features/drivers/components/AddDriverModal";
import { driversApi, type DriverRow } from "../features/drivers/api/driversApi";
import { useCan } from "../lib/roles";
import { getPlatformSettings } from "../features/settings/api/platformSettingsApi";

export const DriversPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const canCreate = useCan("drivers.create");
  const [isAddDriverOpen, setIsAddDriverOpen] = useState(false);
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [minOffers, setMinOffers] = useState(10);
  const [ratingMinCount, setRatingMinCount] = useState(10);
  const [ratingGraceCount, setRatingGraceCount] = useState(20);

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

  useEffect(() => {
    void getPlatformSettings().then(({ data, error: settingsError }) => {
      if (settingsError) return;
      if (data.acceptanceMinOffers > 0) setMinOffers(data.acceptanceMinOffers);
      if (data.ratingMinCount > 0) setRatingMinCount(data.ratingMinCount);
      if (data.ratingGraceCount > 0) setRatingGraceCount(data.ratingGraceCount);
    });
  }, []);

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
        title="إدارة كباتن التوصيل"
        actions={
          canCreate ? (<Button
            onClick={() => setIsAddDriverOpen(true)}
            size="sm"
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة كابتن توصيل جديد</span>
          </Button>) : null
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard title="الكل" value={totalDrivers} icon={Users} />
        <MetricCard title="متصل الآن" value={onlineCount} icon={Bike} valueClassName="text-success" />
        <MetricCard title="في مهمة توصيل" value={onDeliveryCount} icon={Clock} valueClassName="text-warning" />
        <MetricCard title="متاح" value={availableCount} icon={CheckCircle2} />
      </div>

      {/* Couriers Table */}
      <div className="pt-2">
        <DriversTable
          drivers={drivers}
          isLoading={isLoading}
          error={error}
          reload={reload}
          minOffers={minOffers}
          ratingMinCount={ratingMinCount}
          ratingGraceCount={ratingGraceCount}
          initialSearch={searchParams.get("search") ?? ""}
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
