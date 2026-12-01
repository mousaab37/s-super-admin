import React, { useState, useRef, useEffect } from "react";
import { Upload, Image as ImageIcon, X, Check, AlertCircle } from "lucide-react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { validateImageSize, MAX_IMAGE_SIZE_MB } from "../../lib/storage/imageUpload";
import { toast } from "sonner";
import { cn } from "../../lib/utils";
import { Badge } from "../../components/ui/badge";

interface ImageUploadFieldProps {
  label?: string;
  description?: string;
  currentImageUrl?: string | null;
  currentImageLabel?: string;
  onImageSelected: (file: File, previewUrl: string) => void;
  onImageRemoved?: () => void;
  maxSizeMb?: number;
  className?: string;
  required?: boolean;
  accept?: string;
}

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  label = "الصورة",
  description = "الحد الأقصى المسموح به: 2 ميغابايت (JPG, PNG, WebP, SVG)",
  currentImageUrl,
  currentImageLabel = "الصورة الحالية",
  onImageSelected,
  onImageRemoved,
  maxSizeMb = MAX_IMAGE_SIZE_MB,
  className,
  required = false,
  accept = "image/jpeg,image/png,image/webp,image/jpg,image/svg+xml,.svg",
}) => {
  const [preview, setPreview] = useState<string>(currentImageUrl || "");
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [formattedFileSize, setFormattedFileSize] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentImageUrl && !selectedFileName) {
      setPreview(currentImageUrl);
    } else if (!currentImageUrl && !selectedFileName) {
      setPreview("");
    }
  }, [currentImageUrl, selectedFileName]);

  const processFile = (file: File) => {
    const isSvg = file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");
    const isImage = file.type.startsWith("image/") || isSvg;
    if (!isImage) {
      toast.error("يرجى اختيار ملف صورة أو أيقونة صالحة (JPG, PNG, WebP, SVG).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Strict 2MB check
    const validation = validateImageSize(file);
    if (!validation.valid) {
      toast.error(validation.error!);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setSelectedFileName(file.name);
    setFormattedFileSize(validation.formattedSize);
    onImageSelected(file, objectUrl);
    toast.success(`تم اختيار ${isSvg ? "ملف SVG" : "الصورة"} (${validation.formattedSize}) بنجاح`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const isSvg = file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");
      const isImage = file.type.startsWith("image/") || isSvg;
      if (!isImage) {
        toast.error("يرجى اختيار ملف صورة أو أيقونة صالحة (JPG, PNG, WebP, SVG).");
        return;
      }
      processFile(file);
    }
  };

  const handleRemove = () => {
    setPreview("");
    setSelectedFileName("");
    setFormattedFileSize("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (onImageRemoved) onImageRemoved();
  };

  const handleTriggerClick = () => {
    fileInputRef.current?.click();
  };

  const isCurrentOrNewSvg =
    selectedFileName?.toLowerCase().endsWith(".svg") ||
    preview?.toLowerCase().includes(".svg") ||
    preview?.startsWith("data:image/svg");

  return (
    <div className={cn("space-y-1.5 w-full", className)}>
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold flex items-center gap-1">
          <span>{label}</span>
          {required && <span className="text-destructive">*</span>}
        </Label>
        <span className="text-xs text-muted-foreground font-mono">
          أقل من {maxSizeMb}MB
        </span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
      />

      {preview ? (
        <div className="relative flex flex-col sm:flex-row items-center gap-3 p-3 rounded-lg border border-border bg-card">
          {/* Thumbnail preview */}
          <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-border bg-muted/60 shrink-0 flex items-center justify-center">
            <img
              src={preview}
              alt="معاينة الصورة"
              className={cn(
                "w-full h-full",
                isCurrentOrNewSvg ? "object-contain p-2" : "object-cover"
              )}
              onError={() => {
                toast.error("تعذر تحميل معاينة الصورة.");
                setPreview("");
              }}
            />
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0 text-start space-y-1 w-full">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-foreground truncate max-w-[200px]">
                {selectedFileName || currentImageLabel || "الصورة الحالية"}
              </span>
              {isCurrentOrNewSvg && (
                <Badge variant="warning">SVG فيكتور</Badge>
              )}
              {selectedFileName && (
                <Badge variant="success" className="gap-0.5">
                  <Check className="w-2.5 h-2.5" />
                  جاهزة للرفع
                </Badge>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              {formattedFileSize ? (
                <span>الحجم: <strong className="font-mono text-foreground">{formattedFileSize}</strong> (أقل من {maxSizeMb}MB ✓)</span>
              ) : (
                <span>صورة صالحة ومعتمدة</span>
              )}
            </p>

            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTriggerClick}
                className="h-7 text-xs px-2.5 gap-1.5"
              >
                <Upload className="w-3 h-3" />
                <span>تغيير الصورة</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                className="h-7 text-xs px-2 text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
              >
                <X className="w-3 h-3" />
                <span>إزالة</span>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onClick={handleTriggerClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "cursor-pointer flex flex-col items-center justify-center p-4 border-2 border-dashed rounded-lg transition-all duration-150 text-center",
            isDragging
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/60 hover:bg-muted/40 bg-card"
          )}
        >
          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2">
            <Upload className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-foreground">
            انقر لاختيار صورة من جهازك أو اسحبها هنا
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {description}
          </p>
          <Badge variant="warning" className="mt-2 gap-1">
            <AlertCircle className="w-3 h-3" />
            <span>شرط إلزامي: الحجم أقل من {maxSizeMb} ميغابايت</span>
          </Badge>
        </div>
      )}
    </div>
  );
};
