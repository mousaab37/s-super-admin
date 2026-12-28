import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Switch } from "../../../components/ui/switch";
import { Badge } from "../../../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  Store,
  UserCheck,
  UserPlus,
  ShieldCheck,
  Copy,
  Check,
  Eye,
  EyeOff,
  Upload,
  Image as ImageIcon,
  Loader2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import {
  restaurantFormSchema,
  restaurantEditSchema,
  type RestaurantFormData,
} from "../schemas/restaurantSchemas";
import { uploadRestaurantImage, validateImageSize } from "../../../lib/storage/imageUpload";
import { buildRestaurantUpdates } from "../restaurantUpdates";
import { restaurantsSupabaseApi, restaurantSaveErrorMessage } from "../api/restaurantsSupabaseApi";
import { createVendorAccount } from "../api/accountsApi";
import { getPlatformSettings } from "../../settings/api/platformSettingsApi";
import { RestaurantLocationPicker } from "./RestaurantLocationPicker";
import { SyrianPhoneInput, extractSyriaLocalDigits } from "../../../components/shared/SyrianPhoneInput";
import { useAuthStore } from "../../../store/authStore";
import { supabase } from "../../../lib/supabase/client";
import type { Restaurant, Category } from "../../../types";
import { hasPermission } from "../../../lib/roles";

interface RestaurantFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantToEdit?: Restaurant | null;
  /** حساب تاجر أُنشئ بلا مطعم: يبدأ المعالج من الخطوة 2 */
  pendingVendor?: { id: string; fullName: string } | null;
  onSuccess?: (restaurant: Restaurant) => void;
}

// Default Coordinates for Deir ez-Zor (دير الزور)
const DEIR_ALZOR_DEFAULT = {
  latitude: 35.3359,
  longitude: 40.1408,
  address: "دير الزور، سوريا",
};

export const RestaurantFormModal: React.FC<RestaurantFormModalProps> = ({
  isOpen,
  onClose,
  restaurantToEdit,
  pendingVendor,
  onSuccess,
}) => {
  const { user } = useAuthStore();

  // Categories come from Supabase only
  const [availableCategories, setAvailableCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState<boolean>(false);
  const [defaultCommission, setDefaultCommission] = useState<number>(15);

  // Wizard Step state: Step 1 = Create User in Supabase Auth, Step 2 = Add Restaurant Details
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isCreatingUser, setIsCreatingUser] = useState<boolean>(false);

  // Vendor User form state (Step 1)
  const [vendorFullName, setVendorFullName] = useState<string>("");
  const [vendorUsername, setVendorUsername] = useState<string>("");
  const [vendorPassword, setVendorPassword] = useState<string>("");
  const [vendorPhone, setVendorPhone] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [createdVendorUserId, setCreatedVendorUserId] = useState<string>("");

  // Success summary modal state to display vendor credentials
  const [createdVendorInfo, setCreatedVendorInfo] = useState<{
    restaurantName: string;
    vendorName: string;
    username: string;
    password?: string;
    phone: string;
    role: string;
  } | null>(null);
  const [copiedCredentials, setCopiedCredentials] = useState<boolean>(false);

  // Restaurant contact phone state
  const [restaurantPhone, setRestaurantPhone] = useState<string>("");

  const canEditRestaurant = hasPermission(user, "restaurants.edit");
  const canEditCommission = hasPermission(user, "commissions.edit");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    getFieldState,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<RestaurantFormData>({
    resolver: zodResolver(restaurantToEdit ? restaurantEditSchema : restaurantFormSchema),
    defaultValues: {
      restaurantName: "",
      restaurantDescription: "",
      categoryId: "",
      address: "",
      latitude: DEIR_ALZOR_DEFAULT.latitude,
      longitude: DEIR_ALZOR_DEFAULT.longitude,
      phone: "+963",
      preparationTimeMinutes: 25,
      minimumOrder: 15,
      commissionRate: 15.0,
      logoUrl: "",
      isOpen: true,
      isActive: true,
      isFeatured: false,
      isFamiliarBrand: false,
      priceMatches: true,
      pickupEnabled: true,
    },
  });

  const watchCategoryId = watch("categoryId");
  const watchIsOpen = watch("isOpen");
  const watchIsActive = watch("isActive");
  const watchIsFeatured = watch("isFeatured");
  const watchIsFamiliarBrand = watch("isFamiliarBrand");
  const watchPriceMatches = watch("priceMatches");
  const watchPickupEnabled = watch("pickupEnabled");
  const watchLatitude = watch("latitude") || DEIR_ALZOR_DEFAULT.latitude;
  const watchLongitude = watch("longitude") || DEIR_ALZOR_DEFAULT.longitude;
  const watchAddress = watch("address");

  // Load platform categories (Supabase only) and the default commission rate
  useEffect(() => {
    async function loadPlatformCategories() {
      const { data: supaCats, error } = await supabase
        .from("categories")
        .select("id, category_name, image_url, created_at")
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Failed to load categories in modal:", error);
        setCategoriesError(true);
        setAvailableCategories([]);
        return;
      }

      setCategoriesError(false);
      setAvailableCategories(
        (supaCats || []).map((c: any) => ({
          id: String(c.id),
          categoryName: c.category_name,
          imageUrl: c.image_url || "",
          restaurantCount: 0,
          createdAt: c.created_at || new Date().toISOString(),
        }))
      );
    }

    async function loadDefaultCommission() {
      const { data, error } = await getPlatformSettings();
      const rate = data.defaultCommissionRate;
      setDefaultCommission(!error && Number.isFinite(rate) && rate >= 0 ? rate : 15);
    }

    if (isOpen) {
      loadPlatformCategories();
      loadDefaultCommission();
    }
  }, [isOpen]);

  useEffect(() => {
    const defaultCatId = availableCategories[0]?.id || "";
    if (restaurantToEdit) {
      // Editing existing restaurant goes directly to restaurant details (Step 2)
      setCurrentStep(2);
      const restPhone = restaurantToEdit.phone || "+963";
      setRestaurantPhone(restPhone);

      reset({
        restaurantName: restaurantToEdit.restaurantName,
        restaurantDescription: restaurantToEdit.restaurantDescription || "",
        categoryId: restaurantToEdit.categoryId || "",
        address: restaurantToEdit.address || DEIR_ALZOR_DEFAULT.address,
        latitude: restaurantToEdit.latitude || DEIR_ALZOR_DEFAULT.latitude,
        longitude: restaurantToEdit.longitude || DEIR_ALZOR_DEFAULT.longitude,
        phone: restPhone,
        preparationTimeMinutes: restaurantToEdit.preparationTimeMinutes,
        minimumOrder: restaurantToEdit.minimumOrder,
        commissionRate: restaurantToEdit.commissionRate,
        logoUrl: restaurantToEdit.logoUrl || "",
        isOpen: restaurantToEdit.isOpen,
        isActive: restaurantToEdit.isActive,
        isFeatured: restaurantToEdit.isFeatured,
        isFamiliarBrand: restaurantToEdit.isFamiliarBrand,
        priceMatches: restaurantToEdit.priceMatches,
        pickupEnabled: restaurantToEdit.pickupEnabled,
      });
      setImagePreview(restaurantToEdit.logoUrl || "");
      setCreatedVendorInfo(null);
    } else {
      // New restaurant starts at Step 1 (Create User), or Step 2 for an existing restaurant-less vendor
      setCurrentStep(pendingVendor ? 2 : 1);
      setRestaurantPhone("");
      setVendorFullName(pendingVendor?.fullName ?? "");
      setVendorUsername("");
      setVendorPassword("");
      setVendorPhone("");
      setCreatedVendorUserId(pendingVendor?.id ?? "");
      setShowPassword(false);
      setCreatedVendorInfo(null);
      setCopiedCredentials(false);

      reset({
        restaurantName: "",
        restaurantDescription: "",
        categoryId: defaultCatId,
        address: "",
        latitude: DEIR_ALZOR_DEFAULT.latitude,
        longitude: DEIR_ALZOR_DEFAULT.longitude,
        phone: "+963",
        preparationTimeMinutes: 25,
        minimumOrder: 15,
        commissionRate: defaultCommission,
        logoUrl: "",
        isOpen: true,
        isActive: true,
        isFeatured: false,
        isFamiliarBrand: false,
        priceMatches: true,
        pickupEnabled: true,
      });
      setImagePreview("");
    }
    setImageFile(null);
    // Categories and the default commission are left out: their arrival must not wipe what was typed.
  }, [restaurantToEdit, pendingVendor, isOpen, reset]);

  // Create mode only: apply the late-arriving defaults to fields the user has not touched.
  useEffect(() => {
    const firstCatId = availableCategories[0]?.id;
    if (!restaurantToEdit && firstCatId && !getFieldState("categoryId").isDirty) {
      setValue("categoryId", firstCatId);
    }
  }, [restaurantToEdit, pendingVendor, isOpen, availableCategories, getFieldState, setValue]);

  useEffect(() => {
    if (!restaurantToEdit && !getFieldState("commissionRate").isDirty) {
      setValue("commissionRate", defaultCommission);
    }
  }, [restaurantToEdit, pendingVendor, isOpen, defaultCommission, getFieldState, setValue]);

  const handleUsernameChange = (val: string) => {
    setVendorUsername(val.replace(/\s+/g, "").toLowerCase());
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validation = validateImageSize(file);
      if (!validation.valid) {
        toast.error(validation.error!);
        e.target.value = "";
        return;
      }
      setImageFile(file);
      const preview = URL.createObjectURL(file);
      setImagePreview(preview);
      toast.success(`تم اختيار صورة المطعم (${validation.formattedSize}) بنجاح.`);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdVendorInfo) return;
    const textToCopy = `🏪 بيانات حساب تاجر المنصة:\nاسم المطعم: ${createdVendorInfo.restaurantName}\nالمالك: ${createdVendorInfo.vendorName}\nاسم المستخدم: ${createdVendorInfo.username}\nكلمة المرور: ${createdVendorInfo.password || "••••••••"}\nرقم الهاتف: ${createdVendorInfo.phone}\nالرتبة: ${createdVendorInfo.role}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedCredentials(true);
    toast.success("تم نسخ بيانات الدخول إلى الحافظة.");
    setTimeout(() => setCopiedCredentials(false), 2500);
  };

  // STEP 1 HANDLER: creates the vendor account through the admin-create-user Edge Function
  const handleStep1CreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!vendorFullName.trim()) {
      toast.error("يرجى إدخال اسم صاحب المطعم (التاجر).");
      return;
    }
    if (!/^[a-z0-9_.]{3,30}$/.test(vendorUsername.trim())) {
      toast.error("اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ و . فقط (3–30)");
      return;
    }
    if (vendorPassword.length < 8) {
      toast.error("كلمة المرور 8 أحرف على الأقل");
      return;
    }
    const vendorLocalDigits = extractSyriaLocalDigits(vendorPhone);
    if (!vendorPhone || vendorLocalDigits.length < 8) {
      toast.error("يرجى إدخال رقم هاتف سوري صالح لصاحب المطعم (+963).");
      return;
    }

    setIsCreatingUser(true);

    try {
      const account = await createVendorAccount({
        username: vendorUsername.trim(),
        password: vendorPassword,
        full_name: vendorFullName.trim(),
        phone: vendorPhone.trim(),
      });

      setCreatedVendorUserId(account.user_id);

      // Pre-fill restaurant phone if not set yet
      if (!restaurantPhone) {
        setRestaurantPhone(vendorPhone);
        setValue("phone", vendorPhone, { shouldValidate: true, shouldDirty: true });
      }

      toast.success(
        `الخطوة 1 مكتملة: تم إنشاء حساب التاجر "${vendorFullName}". انتقل الآن للخطوة 2 لإضافة تفاصيل المطعم.`
      );
      setCurrentStep(2);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذّر إنشاء الحساب";
      toast.error(msg);
    } finally {
      setIsCreatingUser(false);
    }
  };

  // STEP 2 HANDLER: Saves Restaurant Details & Links to the Created Vendor User
  const onSubmitRestaurantDetails = async (data: RestaurantFormData) => {
    try {
      // Check restaurant contact phone
      const phoneDigits = extractSyriaLocalDigits(data.phone);
      if (!data.phone || phoneDigits.length < 8) {
        toast.error("يرجى إدخال رقم هاتف تجاري سوري صالح للمطعم (+963).");
        return;
      }

      let finalImageUrl = data.logoUrl || imagePreview;
      let uploadedLogoUrl: string | undefined;

      // Upload image to Supabase storage bucket `restaurant-images` if provided
      if (imageFile) {
        setIsUploading(true);
        const tempId = restaurantToEdit?.id || `rst_new_${Date.now()}`;
        try {
          const uploadRes = await uploadRestaurantImage(imageFile, tempId);
          finalImageUrl = uploadRes.url;
          uploadedLogoUrl = uploadRes.url;
        } catch (uploadErr) {
          console.warn("Storage upload error:", uploadErr);
          toast.error("تعذّر رفع الصورة");
          setIsUploading(false);
          return;
        } finally {
          setIsUploading(false);
        }
      }

      const selectedCat = availableCategories.find((c) => c.id === data.categoryId);

      if (restaurantToEdit) {
        // Updating existing restaurant (commission changes only via CommissionRateModal)
        const payloadUpdates = buildRestaurantUpdates({
          original: restaurantToEdit,
          data,
          dirty: dirtyFields,
          uploadedLogoUrl,
          canEditRestaurant,
        });
        if (Object.keys(payloadUpdates).length === 0) {
          toast.info("لا توجد تغييرات");
          return;
        }

        const { data: updatedSupabase, error: updateError } =
          await restaurantsSupabaseApi.updateRestaurant(restaurantToEdit.id, payloadUpdates);

        if (updateError || !updatedSupabase) {
          const areaMsg = restaurantSaveErrorMessage(updateError);
          if (areaMsg) {
            toast.error(areaMsg);
            return;
          }
          if (String(updateError?.message || "").includes("PRIVILEGED_COLUMNS_LOCKED")) {
            toast.error("ليست لديك صلاحية تعديل هذه الصفة");
            return;
          }
          const isDenied =
            updateError?.code === "42501" ||
            updateError?.code === "PGRST116" ||
            String(updateError?.message || "").includes("row-level security");
          toast.error(
            isDenied
              ? "ليست لديك صلاحية لهذه العملية."
              : `تعذّر حفظ تعديلات المطعم: ${updateError?.message || "خطأ غير متوقع"}`
          );
          return;
        }

        onSuccess?.(updatedSupabase);
        toast.success(`تم تحديث بيانات مطعم "${data.restaurantName}" بنجاح.`);
        onClose();
      } else {
        // Step 2 Finalization: link the new restaurant to the real vendor account
        if (!createdVendorUserId) {
          toast.error("أنشئ حساب التاجر أولاً (الخطوة 1).");
          setCurrentStep(1);
          return;
        }

        const payloadNew = {
          restaurantName: data.restaurantName.trim(),
          restaurantDescription: data.restaurantDescription,
          categoryId: data.categoryId,
          categoryName: selectedCat?.categoryName,
          address: data.address,
          latitude: data.latitude,
          longitude: data.longitude,
          phone: data.phone,
          preparationTimeMinutes: data.preparationTimeMinutes,
          minimumOrder: data.minimumOrder,
          commissionRate: data.commissionRate,
          logoUrl: finalImageUrl,
          thumbnailUrl: finalImageUrl,
          isOpen: data.isOpen,
          isActive: data.isActive,
          isFeatured: data.isFeatured,
          isFamiliarBrand: data.isFamiliarBrand,
          priceMatches: data.priceMatches,
          pickupEnabled: data.pickupEnabled,
          ownerId: createdVendorUserId,
          ownerName: vendorFullName || "التاجر المعتمد",
        };

        const { data: createdSupabase, error: createError } =
          await restaurantsSupabaseApi.createRestaurant({
            ...payloadNew,
            owner_id: createdVendorUserId,
          });

        if (createError || !createdSupabase) {
          const areaMsg = restaurantSaveErrorMessage(createError);
          if (areaMsg) {
            toast.error(areaMsg);
            return;
          }
          toast.error(`تعذّر إنشاء المطعم: ${createError?.message || "خطأ غير متوقع"}`);
          return;
        }

        onSuccess?.(createdSupabase);
        toast.success(`تمت إضافة مطعم "${data.restaurantName}" بنجاح وربطه بالتاجر.`);

        // Open credential summary screen
        setCreatedVendorInfo({
          restaurantName: data.restaurantName,
          vendorName: vendorFullName || "صاحب المطعم",
          username: vendorUsername,
          password: vendorPassword,
          phone: vendorPhone || data.phone,
          role: "vendor (تاجر / شريك)",
        });
      }
    } catch (err: unknown) {
      setIsUploading(false);
      const msg = err instanceof Error ? err.message : "حدث خطأ أثناء حفظ بيانات المطعم";
      toast.error(msg);
    }
  };

  // Closing after the account was created but before the restaurant was saved
  const handleClose = () => {
    if (!restaurantToEdit && !pendingVendor && createdVendorUserId && !createdVendorInfo) {
      toast.warning(`تم إنشاء حساب بلا مطعم: ${vendorUsername}`);
    }
    onClose();
  };

  return (
    <>
      {/* Main 2-Step Restaurant Modal */}
      <Dialog open={isOpen && !createdVendorInfo} onOpenChange={handleClose}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6 box-border text-start">
          <DialogHeader className="pb-3 border-b space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                {currentStep === 1 ? <UserPlus className="w-4 h-4" /> : <Store className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold truncate">
                  {restaurantToEdit
                    ? "تعديل بيانات المطعم"
                    : currentStep === 1
                    ? "الخطوة 1: إنشاء حساب التاجر"
                    : "الخطوة 2: إضافة تفاصيل وبيانات المطعم"}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                  {restaurantToEdit
                    ? "تعديل معلومات المتجر وموقعه في دير الزور."
                    : currentStep === 1
                    ? "إنشاء حساب صاحب المطعم أولاً ثم ربطه بمتجر المطعم."
                    : "إدخال بيانات المتجر، الموقع الجغرافي في دير الزور، ورقم الهاتف التجاري."}
                </DialogDescription>
              </div>
            </div>

            {/* Stepper Indicator Bar (Only shown when adding a new restaurant) */}
            {!restaurantToEdit && (
              <div className="grid grid-cols-2 gap-2 pt-2.5">
                <div
                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs transition-colors ${
                    currentStep === 1
                      ? "border-primary bg-primary/10 text-primary font-bold"
                      : "border-success/30 bg-success/5 text-success-strong"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      currentStep === 1
                        ? "bg-primary text-primary-foreground"
                        : "bg-success-soft text-success-strong"
                    }`}
                  >
                    {createdVendorUserId ? "✓" : "1"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">1. حساب التاجر</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {createdVendorUserId ? "تم الإنشاء بنجاح" : "اسم المستخدم وكلمة المرور"}
                    </p>
                  </div>
                </div>

                <div
                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs transition-colors ${
                    currentStep === 2
                      ? "border-primary bg-primary/10 text-primary font-bold"
                      : "border-border bg-muted/30 text-muted-foreground"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      currentStep === 2
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground border"
                    }`}
                  >
                    2
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">2. تفاصيل المطعم</p>
                    <p className="text-xs text-muted-foreground truncate">
                      الاسم، خريطة دير الزور، الهاتف
                    </p>
                  </div>
                </div>
              </div>
            )}
          </DialogHeader>

          {/* ============================================================== */}
          {/* STEP 1: CREATE USER IN SUPABASE DB AUTH                         */}
          {/* ============================================================== */}
          {!restaurantToEdit && currentStep === 1 && (
            <form onSubmit={handleStep1CreateUser} className="space-y-4 pt-2 text-xs w-full max-w-full min-w-0 box-border">
              <div className="p-3.5 rounded-lg border border-info/30 bg-info/5 space-y-3 w-full min-w-0 box-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-info shrink-0" />
                    <span className="font-bold text-xs text-info">
                      بيانات تسجيل دخول صاحب المطعم في قاعدة البيانات
                    </span>
                  </div>
                  <Badge variant="info" className="shrink-0">
                    الدور: vendor (تاجر)
                  </Badge>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  سيتم إنشاء حساب التاجر عبر الخادم بصلاحية تاجر (vendor)، دون أن تتغيّر جلستك الحالية، ليتمكن من الدخول لإدارة فرعه.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 w-full min-w-0">
                  {/* Vendor Full Name */}
                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">اسم صاحب المطعم / التاجر *</Label>
                    <Input
                      placeholder="مثال: محمد الأحمد"
                      value={vendorFullName}
                      onChange={(e) => setVendorFullName(e.target.value)}
                      className="text-xs h-9 bg-background"
                      required
                    />
                  </div>

                  {/* Vendor Username */}
                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">اسم المستخدم للدخول *</Label>
                    <Input
                      placeholder="مثال: vendor_forat"
                      value={vendorUsername}
                      onChange={(e) => handleUsernameChange(e.target.value)}
                      dir="ltr"
                      className="text-xs h-9 font-mono bg-background"
                      required
                    />
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      يدخل صاحب المطعم إلى تطبيق المطعم باسم المستخدم: {vendorUsername || "username"}@sombs.internal
                    </p>
                  </div>

                  {/* Vendor Password */}
                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">كلمة مرور حساب التاجر *</Label>
                    <div className="relative w-full min-w-0">
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder="كلمة مرور الدخول (8 أحرف على الأقل)"
                        value={vendorPassword}
                        onChange={(e) => setVendorPassword(e.target.value)}
                        dir="ltr"
                        className="text-xs h-9 pe-9 font-mono bg-background w-full"
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Vendor Syrian Phone with locked +963 */}
                <div className="w-full min-w-0">
                  <SyrianPhoneInput
                    label="رقم هاتف صاحب المطعم (سوريا) *"
                    value={vendorPhone}
                    onChange={(fullPhone) => setVendorPhone(fullPhone)}
                    placeholder="9X XXX XXXX"
                    required
                    helperText="الرمز +963 ثابت ومغلق. اكتب أرقام الهاتف المحلية فقط."
                  />
                </div>
              </div>

              <DialogFooter className="pt-3 border-t gap-2 sm:gap-0">
                <Button type="button" variant="outline" size="sm" onClick={handleClose}>
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isCreatingUser}
                  className="gap-1.5 font-medium"
                >
                  {isCreatingUser && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>إنشاء المستخدم ومتابعة تفاصيل المطعم</span>
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* ============================================================== */}
          {/* STEP 2: RESTAURANT DETAILS & LEAFLET DEIR EZ-ZOR MAP           */}
          {/* ============================================================== */}
          {(restaurantToEdit || currentStep === 2) && (
            <form
              onSubmit={handleSubmit(onSubmitRestaurantDetails)}
              className="space-y-4 pt-2 text-xs w-full max-w-full min-w-0 box-border overflow-x-hidden"
            >
              {/* Hidden fields for backend coordinates and phone */}
              <input type="hidden" {...register("latitude", { valueAsNumber: true })} />
              <input type="hidden" {...register("longitude", { valueAsNumber: true })} />
              <input type="hidden" {...register("phone")} />

              {/* Success Badge from Step 1 */}
              {!restaurantToEdit && createdVendorUserId && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-success/30 bg-success/5 text-xs w-full min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-success-strong shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-success-strong text-xs truncate">
                        تم إنشاء حساب التاجر: {vendorFullName}{vendorUsername && ` (@${vendorUsername})`}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        سيتم ربط المطعم تلقائياً بهذا الحساب في قاعدة البيانات.
                      </p>
                    </div>
                  </div>

                  {!pendingVendor && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentStep(1)}
                      className="h-6 text-xs text-muted-foreground hover:text-foreground shrink-0"
                    >
                      تعديل بيانات التاجر
                    </Button>
                  )}
                </div>
              )}

              {/* Restaurant General Information */}
              <div className="space-y-3.5 w-full min-w-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full min-w-0">
                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">اسم المطعم / المتجر *</Label>
                    <Input
                      placeholder="مثال: مطعم الفرات، دير الزور"
                      {...register("restaurantName")}
                      className="text-xs h-9 w-full"
                    />
                    {errors.restaurantName && (
                      <p className="text-destructive text-xs mt-1">{errors.restaurantName.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">التصنيف الرئيسي *</Label>
                    <Select
                      value={watchCategoryId}
                      onValueChange={(val) => {
                        // Radix can emit "" while the options are still loading.
                        if (val) setValue("categoryId", val, { shouldValidate: true, shouldDirty: true });
                      }}
                    >
                      <SelectTrigger className="text-xs h-9 w-full">
                        <SelectValue placeholder="اختر التصنيف الرئيسي" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCategories.map((c) => (
                          <SelectItem key={c.id} value={c.id} className="text-xs">
                            {c.categoryName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {categoriesError && (
                      <p className="text-destructive text-xs mt-1">تعذّر تحميل التصنيفات</p>
                    )}
                    {errors.categoryId && (
                      <p className="text-destructive text-xs mt-1">{errors.categoryId.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <Label className="text-xs">وصف المطعم والنبذة التعريفية</Label>
                  <Input
                    placeholder="مشاوي الفرات، كباب ومأكولات شرقية وشاورما..."
                    {...register("restaurantDescription")}
                    className="text-xs h-9 w-full"
                  />
                </div>

                {/* Syrian Commercial Phone & Detailed Address */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full min-w-0">
                  {/* Syrian Phone with locked +963 */}
                  <div className="min-w-0">
                    <SyrianPhoneInput
                      label="رقم هاتف المطعم التجاري (سوريا) *"
                      value={restaurantPhone}
                      onChange={(fullPhone) => {
                        setRestaurantPhone(fullPhone);
                        setValue("phone", fullPhone, { shouldValidate: true, shouldDirty: true });
                      }}
                      placeholder="9X XXX XXXX"
                      required
                      error={errors.phone?.message}
                      helperText="الرمز +963 ثابت ومغلق. اكتب أرقام الهاتف التجارية فقط."
                    />
                  </div>

                  {/* Detailed Address - Auto-filled from Leaflet Map Pin */}
                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">العنوان التفصيلي *</Label>
                    <Input
                      placeholder="مثال: دير الزور، حي القصور، شارع النهر"
                      {...register("address")}
                      className="text-xs h-9 w-full"
                    />
                    {errors.address ? (
                      <p className="text-destructive text-xs mt-1">{errors.address.message}</p>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        يتم استخراج الحي والشارع تلقائياً بالعربية عند تحريك المؤشر على الخريطة أدناه.
                      </p>
                    )}
                  </div>
                </div>

                {/* Section: Leaflet Interactive Map Location Picker (Centered on Deir ez-Zor, NO coordinates shown!) */}
                <div className="pt-1 w-full min-w-0 overflow-hidden">
                  <RestaurantLocationPicker
                    latitude={watchLatitude}
                    longitude={watchLongitude}
                    onChange={({ latitude, longitude }) => {
                      setValue("latitude", latitude, { shouldValidate: true, shouldDirty: true });
                      setValue("longitude", longitude, { shouldValidate: true, shouldDirty: true });
                    }}
                    onAddressDetected={(arabicAddress) => {
                      setValue("address", arabicAddress, { shouldValidate: true, shouldDirty: true });
                    }}
                    currentAddress={watchAddress}
                    currentAreaName={restaurantToEdit?.areaKnown ? restaurantToEdit.areaName : undefined}
                  />
                </div>

                {/* Section: Operations & Commission */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1 w-full min-w-0">
                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">متوسط وقت التجهيز (بالدقائق)</Label>
                    <Input
                      type="number"
                      {...register("preparationTimeMinutes", { valueAsNumber: true })}
                      className="text-xs font-mono h-9 w-full"
                    />
                    {errors.preparationTimeMinutes && (
                      <p className="text-destructive text-xs mt-1">{errors.preparationTimeMinutes.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <Label className="text-xs">الحد الأدنى للطلب</Label>
                    <Input
                      type="number"
                      step="0.5"
                      {...register("minimumOrder", { valueAsNumber: true })}
                      className="text-xs font-mono h-9 w-full"
                    />
                    {errors.minimumOrder && (
                      <p className="text-destructive text-xs mt-1">{errors.minimumOrder.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">نسبة العمولة (%)</Label>
                      {restaurantToEdit ? (
                        <span className="text-xs text-muted-foreground font-medium">
                          (للقراءة — تُعدَّل من زر العمولة)
                        </span>
                      ) : !canEditCommission ? (
                        <span className="text-xs text-warning-strong font-medium">
                          (لا تملك صلاحية تعديل العمولة)
                        </span>
                      ) : null}
                    </div>
                    <Input
                      type="number"
                      step="0.5"
                      readOnly={!!restaurantToEdit || !canEditCommission}
                      {...register("commissionRate", { valueAsNumber: true })}
                      className="text-xs font-mono h-9 w-full"
                    />
                    {errors.commissionRate && (
                      <p className="text-destructive text-xs mt-1">{errors.commissionRate.message}</p>
                    )}
                  </div>
                </div>

                {/* Section: Image Upload */}
                <div className="space-y-2 p-3 border rounded-lg bg-muted/20 w-full min-w-0 box-border">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">شعار أو صورة واجهة المطعم</Label>
                    <span className="text-xs text-muted-foreground font-mono bg-background px-1.5 py-0.5 rounded border">
                      أقل من 2MB
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center gap-3 w-full min-w-0">
                    <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-border bg-card shrink-0 flex items-center justify-center">
                      {imagePreview ? (
                        <img src={imagePreview} alt="شعار المطعم" className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-muted-foreground/50" />
                      )}
                    </div>

                    <div className="flex-1 w-full min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-input bg-background hover:bg-muted text-xs font-medium transition-colors shrink-0">
                          <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>اختيار صورة من الجهاز (أقل من 2MB)</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageFileChange}
                            className="hidden"
                          />
                        </label>
                        {imageFile && (
                          <span className="text-xs text-success-strong font-medium truncate">
                            ✓ {imageFile.name}
                          </span>
                        )}
                      </div>
                      <Input
                        placeholder="أو ضع رابط صورة مباشر (https://...)"
                        {...register("logoUrl")}
                        onChange={(e) => {
                          register("logoUrl").onChange(e);
                          if (!imageFile) setImagePreview(e.target.value);
                        }}
                        className="text-xs h-8 w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Status Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 w-full min-w-0">
                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background min-w-0">
                    <div>
                      <p className="text-xs font-semibold">استقبال الطلبات</p>
                      <p className="text-xs text-muted-foreground">مفتوح حالياً للزبائن</p>
                    </div>
                    <Switch
                      checked={watchIsOpen}
                      onCheckedChange={(val) => setValue("isOpen", val, { shouldDirty: true })}
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background min-w-0">
                    <div>
                      <p className="text-xs font-semibold">الاستلام من المطعم</p>
                      <p className="text-xs text-muted-foreground">عند الإيقاف يصبح التوصيل إلزامياً. الطلبات الحالية لا تتأثر.</p>
                    </div>
                    <Switch
                      aria-label="الاستلام من المطعم"
                      checked={watchPickupEnabled}
                      disabled={!canEditRestaurant}
                      onCheckedChange={(val) => setValue("pickupEnabled", val, { shouldDirty: true })}
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background min-w-0">
                    <div>
                      <p className="text-xs font-semibold">تفعيل المطعم</p>
                      <p className="text-xs text-muted-foreground">نشط على المنصة</p>
                    </div>
                    <Switch
                      checked={watchIsActive}
                      onCheckedChange={(val) => setValue("isActive", val, { shouldDirty: true })}
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background min-w-0">
                    <div>
                      <p className="text-xs font-semibold">مطعم مميز</p>
                      <p className="text-xs text-muted-foreground">ظهور بالواجهة الأولى</p>
                    </div>
                    <Switch
                      checked={watchIsFeatured}
                      onCheckedChange={(val) => setValue("isFeatured", val, { shouldDirty: true })}
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background min-w-0">
                    <div>
                      <p className="text-xs font-semibold">علامة مألوفة</p>
                      <p className="text-xs text-muted-foreground">تظهر في قسم علامات مألوفة</p>
                    </div>
                    <Switch
                      checked={watchIsFamiliarBrand}
                      onCheckedChange={(val) => setValue("isFamiliarBrand", val, { shouldDirty: true })}
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background min-w-0">
                    <div>
                      <p className="text-xs font-semibold">السعر مطابق</p>
                      <p className="text-xs text-muted-foreground">يظهر للزبون أن الأسعار مطابقة للواقع</p>
                    </div>
                    <Switch
                      checked={watchPriceMatches}
                      onCheckedChange={(val) => setValue("priceMatches", val, { shouldDirty: true })}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="pt-3 border-t flex-row items-center justify-between sm:justify-between gap-2 w-full">
                {!restaurantToEdit && !pendingVendor ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentStep(1)}
                    className="gap-1.5 text-xs"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>رجوع لبيانات التاجر</span>
                  </Button>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={handleClose} className="text-xs">
                    إلغاء
                  </Button>
                )}

                <div className="flex items-center gap-2">
                  {!restaurantToEdit && (
                    <Button type="button" variant="ghost" size="sm" onClick={handleClose} className="text-xs">
                      إلغاء
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSubmitting || isUploading}
                    className="gap-1.5 font-medium text-xs"
                  >
                    {(isSubmitting || isUploading) && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{restaurantToEdit ? "حفظ التعديلات" : "إضافة المطعم وربطه بالتاجر"}</span>
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Success Dialog: Shows Vendor Credentials to the Admin for Easy Sharing */}
      {createdVendorInfo && (
        <Dialog
          open={Boolean(createdVendorInfo)}
          onOpenChange={(open) => {
            if (!open) {
              setCreatedVendorInfo(null);
              onClose();
            }
          }}
        >
          <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6 box-border text-start">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-success/10 text-success-strong flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-bold text-foreground">
                    تم إنشاء حساب التاجر وإضافة المطعم بنجاح!
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    تم إنشاء المستخدم ورتبة (vendor) وربط المتجر به.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="p-3.5 rounded-lg border border-success/30 bg-success/5 space-y-2.5 my-2 w-full min-w-0 box-border">
              <div className="flex items-center justify-between border-b pb-2 text-xs">
                <span className="text-muted-foreground">اسم المطعم:</span>
                <span className="font-bold text-foreground truncate">{createdVendorInfo.restaurantName}</span>
              </div>

              <div className="flex items-center justify-between border-b pb-2 text-xs">
                <span className="text-muted-foreground">صاحب المطعم:</span>
                <span className="font-semibold text-foreground truncate">{createdVendorInfo.vendorName}</span>
              </div>

              {createdVendorInfo.password && (
              <>
              <div className="flex items-center justify-between border-b pb-2 text-xs font-mono">
                <span className="text-muted-foreground font-sans">اسم المستخدم:</span>
                <span className="font-bold text-primary px-2 py-0.5 rounded bg-muted">
                  {createdVendorInfo.username}
                </span>
              </div>

              <div className="flex items-center justify-between border-b pb-2 text-xs font-mono">
                <span className="text-muted-foreground font-sans">كلمة المرور:</span>
                <span className="font-bold text-foreground px-2 py-0.5 rounded bg-muted">
                  {createdVendorInfo.password}
                </span>
              </div>
              </>
              )}

              <div className="flex items-center justify-between border-b pb-2 text-xs font-mono" dir="ltr">
                <span className="font-bold text-foreground">{createdVendorInfo.phone}</span>
                <span className="text-muted-foreground font-sans" dir="rtl">رقم الهاتف:</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">الرتبة:</span>
                <Badge variant="success">
                  {createdVendorInfo.role}
                </Badge>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyCredentials}
                className="gap-1.5 text-xs"
              >
                {copiedCredentials ? <Check className="w-4 h-4 text-success-strong" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCredentials ? "تم النسخ بنجاح!" : "نسخ بيانات الدخول"}</span>
              </Button>

              <Button
                type="button"
                size="sm"
                className="bg-primary text-primary-foreground font-medium text-xs"
                onClick={() => {
                  setCreatedVendorInfo(null);
                  onClose();
                }}
              >
                إغلاق والعودة للمطاعم
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};
