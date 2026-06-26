import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Loader2, FileVideo, ImageIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  title: z.string().trim().min(2, "Title too short").max(120, "Max 120 chars"),
  description: z.string().trim().max(1000, "Max 1000 chars").optional(),
});

const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200MB
const MAX_THUMB_BYTES = 5 * 1024 * 1024;

interface Props {
  onUploaded?: () => void;
  trigger?: React.ReactNode;
}

const CreatorUploadDialog = ({ onUploaded, trigger }: Props) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const videoRef = useRef<HTMLInputElement>(null);
  const thumbRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setTitle(""); setDescription(""); setVideoFile(null); setThumbFile(null); setProgress(0);
    if (videoRef.current) videoRef.current.value = "";
    if (thumbRef.current) thumbRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (!user) { toast.error("Sign in to upload"); return; }
    if (!videoFile) { toast.error("Choose a video file"); return; }
    if (videoFile.size > MAX_VIDEO_BYTES) { toast.error("Video exceeds 200 MB"); return; }
    if (thumbFile && thumbFile.size > MAX_THUMB_BYTES) { toast.error("Thumbnail exceeds 5 MB"); return; }
    const parsed = schema.safeParse({ title, description });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    setUploading(true);
    setProgress(10);
    try {
      const safeExt = (videoFile.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
      const videoPath = `${user.id}/${Date.now()}.${safeExt || "mp4"}`;
      const up = await supabase.storage.from("creator-videos").upload(videoPath, videoFile, {
        contentType: videoFile.type || "video/mp4",
        upsert: false,
      });
      if (up.error) throw up.error;
      setProgress(60);

      let thumbPath: string | null = null;
      if (thumbFile) {
        const tExt = (thumbFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        thumbPath = `${user.id}/${Date.now()}_thumb.${tExt || "jpg"}`;
        const tUp = await supabase.storage.from("video-thumbnails").upload(thumbPath, thumbFile, {
          contentType: thumbFile.type || "image/jpeg",
          upsert: false,
        });
        if (tUp.error) throw tUp.error;
      }
      setProgress(85);

      const ins = await (supabase as any).from("creator_videos").insert({
        creator_id: user.id,
        title: parsed.data.title,
        description: parsed.data.description || null,
        storage_path: videoPath,
        thumbnail_path: thumbPath,
        is_published: true,
      });
      if (ins.error) throw ins.error;
      setProgress(100);

      toast.success("Upload live — earnings tracking on!");
      reset();
      setOpen(false);
      onUploaded?.();
    } catch (e: any) {
      toast.error(e.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!uploading) { setOpen(o); if (!o) reset(); } }}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black font-bold">
            <Upload className="h-4 w-4 mr-2" /> Upload video
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Upload a new video</DialogTitle>
          <DialogDescription>MP4/WebM up to 200 MB. Earnings credit per verified view.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="cv-title">Title</Label>
            <Input id="cv-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Family reunion 2026" disabled={uploading} />
          </div>
          <div>
            <Label htmlFor="cv-desc">Description (optional)</Label>
            <Textarea id="cv-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} placeholder="Tell viewers what this is about…" disabled={uploading} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => videoRef.current?.click()}
              disabled={uploading}
              className="rounded-lg border border-dashed border-border p-4 text-left hover:border-primary transition-colors"
            >
              <FileVideo className="h-5 w-5 text-primary mb-2" />
              <p className="text-xs font-medium truncate">{videoFile ? videoFile.name : "Choose video"}</p>
              <p className="text-[10px] text-muted-foreground">{videoFile ? `${(videoFile.size / 1024 / 1024).toFixed(1)} MB` : "MP4/WebM · ≤200 MB"}</p>
              <input ref={videoRef} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden"
                onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)} />
            </button>
            <button
              type="button"
              onClick={() => thumbRef.current?.click()}
              disabled={uploading}
              className="rounded-lg border border-dashed border-border p-4 text-left hover:border-primary transition-colors"
            >
              <ImageIcon className="h-5 w-5 text-primary mb-2" />
              <p className="text-xs font-medium truncate">{thumbFile ? thumbFile.name : "Thumbnail (optional)"}</p>
              <p className="text-[10px] text-muted-foreground">{thumbFile ? `${(thumbFile.size / 1024).toFixed(0)} KB` : "JPG/PNG · ≤5 MB"}</p>
              <input ref={thumbRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)} />
            </button>
          </div>

          {uploading && (
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-gradient-to-r from-amber-400 to-yellow-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => { if (!uploading) { reset(); setOpen(false); } }} disabled={uploading}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={uploading || !videoFile || !title.trim()}>
            {uploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Uploading…</> : <><Upload className="h-4 w-4 mr-2" /> Publish</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreatorUploadDialog;
