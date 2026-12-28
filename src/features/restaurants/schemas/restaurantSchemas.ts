import { z } from "zod";

export const restaurantFormSchema = z.object({
  // Vendor Account Fields (Used when creating a new restaurant/vendor user)
  vendorFullName: z.string().optional(),
  vendorUsername: z.string().optional(),
  vendorPassword: z.string().optional(),
  vendorPhone: z.string().optional(),
  vendorEmail: z.string().optional(),

  // Restaurant Information
  restaurantName: z
    .string()
    .min(2, "اسم المطعم يجب أن يتكون من حرفين على الأقل")
    .max(100, "اسم المطعم لا يمكن أن يتجاوز 100 حرف"),
  restaurantDescription: z.string().optional(),
  categoryId: z.string().min(1, "يرجى اختيار تصنيف المطعم"),
  address: z
    .string()
    .min(3, "العنوان التفصيلي مطلوب ولا يقل عن 3 أحرف"),
  latitude: z
    .number()
    .min(31.5, "خط العرض يجب أن يقع ضمن النطاق الجغرافي لسوريا")
    .max(37.5, "خط العرض يجب أن يقع ضمن النطاق الجغرافي لسوريا"),
  longitude: z
    .number()
    .min(35.0, "خط الطول يجب أن يقع ضمن النطاق الجغرافي لسوريا")
    .max(42.5, "خط الطول يجب أن يقع ضمن النطاق الجغرافي لسوريا"),
  phone: z
    .string()
    .regex(
      /^\+963[0-9]{8,10}$/,
      "يرجى إدخال رقم هاتف سوري صالح يبدأ بـ +963 متبوعاً بـ 8 إلى 10 أرقام"
    ),
  preparationTimeMinutes: z
    .number()
    .int("وقت التجهيز يجب أن يكون رقماً صحيحاً")
    .min(5, "الحد الأدنى لوقت التجهيز 5 دقائق")
    .max(180, "الحد الأقصى لوقت التجهيز 180 دقيقة"),
  minimumOrder: z
    .number()
    .min(0, "الحد الأدنى للطلب لا يمكن أن يكون سالباً"),
  commissionRate: z
    .number()
    .min(0, "نسبة العمولة لا يمكن أن تقل عن 0%")
    .max(50, "نسبة العمولة لا يمكن أن تتجاوز 50%"),
  logoUrl: z.string().optional(),
  isOpen: z.boolean(),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  isFamiliarBrand: z.boolean(),
  priceMatches: z.boolean(),
  pickupEnabled: z.boolean(),
});

// An existing restaurant may have no category; editing it must not force one.
export const restaurantEditSchema = restaurantFormSchema.extend({ categoryId: z.string() });

export type RestaurantFormData = z.infer<typeof restaurantFormSchema>;

export const operatingHourSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "توقيت غير صالح"),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "توقيت غير صالح"),
  isClosed: z.boolean(),
});

export const menuItemFormSchema = z.object({
  name: z
    .string()
    .min(2, "اسم الصنف يجب أن لا يقل عن حرفين")
    .max(100, "اسم الصنف لا يمكن أن يتجاوز 100 حرف"),
  description: z.string().optional(),
  price: z.number().positive("سعر الصنف يجب أن يكون أكبر من صفر"),
  menuCategoryId: z.string().optional(),
  imageUrl: z.string().optional(),
  isAvailable: z.boolean(),
});

export type MenuItemFormData = z.infer<typeof menuItemFormSchema>;
