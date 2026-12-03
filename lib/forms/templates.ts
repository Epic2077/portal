import type { FormTemplate } from "@/lib/forms/types";

/** Attachments are uploaded straight to Supabase Storage with signed URLs. */
export const FORM_ATTACHMENT_BUCKET = "form-attachments";
export const MAX_FORM_FILES = 5;
export const MAX_FORM_FILE_BYTES = 5 * 1024 * 1024;
export const FORM_ATTACHMENT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "application/zip",
] as const;

/** Seeded into every organization's composer; custom rows may add more. */
export const BUILTIN_FORM_TEMPLATES: FormTemplate[] = [
  {
    id: null,
    slug: "general-request",
    title: "درخواست عمومی",
    description:
      "برای درخواست‌هایی که در قالب‌های دیگر جا نمی‌شوند؛ توضیح کامل موضوع را بنویسید.",
    builtin: true,
    isActive: true,
    sortOrder: 10,
    fields: [
      {
        key: "details",
        label: "شرح درخواست",
        type: "textarea",
        required: true,
        placeholder: "درخواست خود را کامل و روشن توضیح دهید…",
        maxLength: 4000,
      },
      {
        key: "urgency",
        label: "اولویت",
        type: "select",
        required: true,
        options: ["عادی", "فوری"],
      },
      {
        key: "needed_by",
        label: "مهلت مورد نیاز",
        type: "date",
        help: "اگر درخواست زمان‌بندی مشخصی دارد انتخاب کنید.",
      },
      {
        key: "notes",
        label: "توضیحات تکمیلی",
        type: "textarea",
        maxLength: 2000,
      },
    ],
  },
  {
    id: null,
    slug: "leave-request",
    title: "درخواست مرخصی",
    description:
      "درخواست مرخصی روزانه یا ساعتی همراه با بازه و دلیل، برای تأیید مدیر تیم.",
    builtin: true,
    isActive: true,
    sortOrder: 20,
    fields: [
      {
        key: "leave_type",
        label: "نوع مرخصی",
        type: "select",
        required: true,
        options: ["استحقاقی", "روزانه", "ساعتی", "بدون حقوق"],
      },
      { key: "start_date", label: "از تاریخ", type: "date", required: true },
      { key: "end_date", label: "تا تاریخ", type: "date" },
      {
        key: "reason",
        label: "دلیل مرخصی",
        type: "textarea",
        required: true,
        maxLength: 2000,
      },
      {
        key: "substitute",
        label: "جانشین در زمان مرخصی",
        type: "text",
        placeholder: "نام همکار (اختیاری)",
        maxLength: 120,
      },
    ],
  },
  {
    id: null,
    slug: "purchase-request",
    title: "درخواست خرید",
    description:
      "درخواست خرید کالا یا خدمات با مقدار و برآورد هزینه، برای بررسی مدیر مربوطه.",
    builtin: true,
    isActive: true,
    sortOrder: 30,
    fields: [
      {
        key: "item",
        label: "کالا یا خدمت",
        type: "text",
        required: true,
        placeholder: "مثلاً لپ‌تاپ، لوازم اداری، اشتراک نرم‌افزار…",
        maxLength: 200,
      },
      {
        key: "quantity",
        label: "تعداد",
        type: "number",
        required: true,
      },
      {
        key: "estimated_price",
        label: "برآورد هزینه (تومان)",
        type: "number",
      },
      {
        key: "vendor",
        label: "فروشنده پیشنهادی",
        type: "text",
        maxLength: 200,
      },
      {
        key: "reason",
        label: "دلیل و توضیحات",
        type: "textarea",
        required: true,
        maxLength: 3000,
      },
    ],
  },
  {
    id: null,
    slug: "mission-request",
    title: "درخواست مأموریت",
    description:
      "ثبت مأموریت اداری یا کاری با مقصد، بازه زمانی، وسیله سفر و برآورد هزینه.",
    builtin: true,
    isActive: true,
    sortOrder: 40,
    fields: [
      {
        key: "destination",
        label: "مقصد مأموریت",
        type: "text",
        required: true,
        placeholder: "شهر یا محل مأموریت",
        maxLength: 200,
      },
      {
        key: "mission_type",
        label: "نوع مأموریت",
        type: "select",
        required: true,
        options: [
          "مأموریت اداری",
          "مأموریت آموزشی",
          "مأموریت پروژه‌ای",
          "مأموریت فروش",
          "سایر",
        ],
      },
      { key: "start_date", label: "از تاریخ", type: "date", required: true },
      { key: "end_date", label: "تا تاریخ", type: "date", required: true },
      {
        key: "transport",
        label: "وسیله سفر",
        type: "select",
        required: true,
        options: ["هوایی", "زمینی", "شخصی", "سازمانی"],
      },
      {
        key: "estimated_cost",
        label: "برآورد هزینه سفر (تومان)",
        type: "number",
      },
      {
        key: "purpose",
        label: "هدف و شرح مأموریت",
        type: "textarea",
        required: true,
        placeholder: "هدف سفر، برنامه کاری و نتیجه مورد انتظار را بنویسید…",
        maxLength: 4000,
      },
      {
        key: "companions",
        label: "همراهان",
        type: "text",
        placeholder: "نام همکاران همراه (اختیاری)",
        maxLength: 200,
      },
      {
        key: "notes",
        label: "توضیحات تکمیلی",
        type: "textarea",
        maxLength: 2000,
      },
    ],
  },
];
