import type {
  Category,
  Restaurant,
  MenuCategory,
  MenuItem,
  Coupon,
  UserProfile,
  ClientRecord,
} from "../../types";

// Comprehensive platform food categories (التصنيفات العامة للمنصة)
export const INITIAL_CATEGORIES: Category[] = [
  {
    id: "cat-grills",
    categoryName: "مشاوي ومأكولات شرقية",
    categoryDescription: "كباب حلبي، شقف، طلياني ومشاوي على الفحم",
    imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 12,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-shawarma",
    categoryName: "شاورما وسندويشات",
    categoryDescription: "شاورما دجاج ولحم سوري، صاج وسندويشات سريعة",
    imageUrl: "https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 18,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-burger",
    categoryName: "برجر ووجبات سريعة",
    categoryDescription: "برجر لحم ودجاج، كريسبي، بطاطا مقلية وصوصات",
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 14,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-pizza",
    categoryName: "بيتزا وفطائر ومعجنات",
    categoryDescription: "بيتزا إيطالية، صفايح، فطائر شامية ومناقيش",
    imageUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 9,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-seafood",
    categoryName: "مأكولات بحرية وأسماك",
    categoryDescription: "أسماك الفرات المشوية، مقالي وطواجن بحرية طازجة",
    imageUrl: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 6,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-sweets",
    categoryName: "حلويات ومثلجات وعصائر",
    categoryDescription: "بقلاوة، حلاوة الجبن، بوزة عربية وعصائر طبيعية",
    imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 11,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-cafe",
    categoryName: "كافيه ومشروبات ساخنة وباردة",
    categoryDescription: "قهوة مختصة، شاي سوري ومشروبات منعشة",
    imageUrl: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 8,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-breakfast",
    categoryName: "فطور ومقبلات شعبية",
    categoryDescription: "فول، فلافل، فتة حمص، تبولة ومتبل",
    imageUrl: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&auto=format&fit=crop&q=80",
    restaurantCount: 10,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];
export const INITIAL_RESTAURANTS: Restaurant[] = [];
export const INITIAL_MENU_CATEGORIES: MenuCategory[] = [];
export const INITIAL_MENU_ITEMS: MenuItem[] = [];
export const INITIAL_COUPONS: Coupon[] = [];
export const INITIAL_USERS: UserProfile[] = [];
export const INITIAL_CLIENTS: ClientRecord[] = [];
